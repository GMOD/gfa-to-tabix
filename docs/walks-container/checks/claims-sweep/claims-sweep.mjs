// claims-sweep.mjs: on seeded windows, every string the plugin's two fold
// routes and the website print is read again from a wider and shifted window
// and from the same window read deeper. A claim about a site must come out the
// same, or the narrower read must say nothing; a claim about the drawn window
// is tallied apart. Every string, as a template, must be in templates.tsv.
// Exits 1 when a claim depends on what the read did not read and no row of
// expected-red.tsv says why its text is still true, or a string is unlisted.
//
// A read that left walks hollow is read again with those walks in full, same
// window and context: a claim must come out the same there too.
//
// usage: node claims-sweep.mjs <stack dir> <seed> <windows> <out.jsonl>
// env:
//   WALKS      walk file path or url (default: the hosted GRCh38 format 8 file)
//   ROUTES     runs,cut,website (default all three)
//   KINDS      uniform,vcf,pieces,edges (default all four, in turn)
//   SV         raw.sv.tsv: raw-VCF records whose length changes by 1 kb or more
//   EDGES      windows-all.tsv: segmental duplication and centromere edges
//   TEMPLATES  known templates (default templates.tsv beside this script)
//   DEEP       context of the deeper read (default 10000)
//   PLANT      new-string: print one string no host prints. size-word: each
//              size on a website figure says that it is of another kind, a bare
//              one that it is added. size-number: each with a word is a tenth
//              larger. count: each count of haplotypes on a label is one
//              fewer
//   WINDOWS    jsonl whose window rows (id, wide, belowBp, lit) are read in
//              their order in place of sampled ones
//   NODE_LIMIT the most nodes a website fold prints, above which the
//              window is refused (default 60, the stress layout's cost)
//   UNABRIDGED none: the first read of each window reads no abridged walk in
//              full, so every one is hollow
//   ZOOM       off: no zoom reads (zoom.mjs)
//   JB2HUBS    a jb2hubs website checkout with node_modules: adds the forms
//              and graph routes (hubs.mjs)
//   HUBS_DATASET the page's dataset by its id, with JB2HUBS (default hprc);
//              WALKS is its walk file
//   LISTS      a folder of hosted lists of moved copies, each by its file's
//              name, to go by in place of those at the dataset's movedCopiesUrl
//   BOUNDS     on: each page truth claim's bounds as a row of its own
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { claimOf, expectation, readExpected, readExpectedLost, templateOf } from './expected.mjs'
import { knownBeside, walkFiles } from './labels.mjs'
import { printers } from './printed.mjs'
import { numbered, pageTemplate, readTemplates, statusOf, templater } from './template.mjs'
import { Refused, hubs } from './hubs.mjs'
import { inversionChecker } from './inversions.mjs'
import { hostReads } from './reads.mjs'
import { COMPLEX, complexOf, familyOfPart, limitTruth, pageTruth, syntenyHref } from './hubsTruth.mjs'
import { jumpsIn, sizeChecker, skipChecker } from './sizes.mjs'
import { compareZoom, foldScope, zoomWindows, zoomable } from './zoom.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const [stack, seedArg, countArg, outFile] = process.argv.slice(2)
const env = process.env
const routes = (env.ROUTES ?? (env.JB2HUBS ? 'runs,cut,website,forms,graph' : 'runs,cut,website')).split(',')
const zoom = env.ZOOM !== 'off'
const kinds = (env.KINDS ?? 'uniform,vcf,pieces,edges').split(',')
const deepContext = Number(env.DEEP ?? 10000)
const plant = env.PLANT ?? ''
const url = env.WALKS ?? 'https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38.gapmarks.GRCh38.walks.gz'

const gt = await import(`${stack}/node_modules/@gmod/gfa-tabix/esm/index.js`)
const bc = p => import(`${stack}/node_modules/@jbrowse/bandage-core/dist/${p}.js`)
const { foldThreadRuns, threadRunsInput } = await bc('threadFoldRuns')
const { foldRuns } = await import(`${stack}/node_modules/@jbrowse/graph-fold/esm/index.js`)
const { formatBpSpan, groupDigits } = await bc('graphLabels')
const hoverOf = await bc('foldedHover')
const { foldedCut } = await bc('foldedCut')
const { autoFoldBp } = await bc('graphTransform')
const WEBSITE_PX = 900
const autoBelow = (route, w) => autoFoldBp({ nodes: [] }, { data: { region: `w:${w.start}-${w.end}` }, ...(route === 'website' ? { width: WEBSITE_PX } : {}) })
// a folded node that stands for alleles of several lengths heads its hover with
// their range: each printed head held to the lengths of the fold's own alleles,
// of a fold that joins what bandage-core's does (its JOINS)
const printedLengths = (runs, belowBp, graph) => {
  const ready = threadRunsInput(runs)
  const raw = ready.input && foldRuns(ready.input, { threshold: belowBp, cluster: true, ...JOINS, referenceRevisits: 0 })
  return (raw?.folded ? raw.branches : []).flatMap(branch => {
    const node = graph.nodes.find(n => n.name === branch.nodes[0])
    const sizes = (branch.alleles ?? []).map(a => a.insertedBp)
    const least = sizes.reduce((a, b) => Math.min(a, b), Infinity)
    const most = sizes.reduce((a, b) => Math.max(a, b), -Infinity)
    const want = least < most ? formatBpSpan(least, most) : `${groupDigits(branch.insertedBp)} bp`
    const head = node && hoverOf.foldedNodeTitle(graph, node).split(', ')[0]
    return node && branch.insertedBp > 0 && head !== want ? [{ node: node.name, head, want }] : []
  })
}
const { haplotypeName, JOINS } = await bc('threadFold')
const print = await printers(stack)
const H = env.JB2HUBS ? await hubs(env.JB2HUBS, url) : undefined

// Each closed site's departures in the walk rows: a haplotype leaves the
// reference at `leaves` and rejoins it at `rejoins`, in reference bp, with its
// own bp between, from consecutive stretches of one walk of the read taken
// both along the reference or both against it
const departuresOf = runs => {
  const input = threadRunsInput(runs).input
  const sites = new Map()
  const s = input?.stretches
  for (const [t, track] of (input?.tracks ?? []).entries()) {
    for (let k = input.offsets[t]; k + 1 < input.offsets[t + 1]; k++) {
      const own = s.offBefore[k + 1]
      if (own > 0 && s.against[k] === s.against[k + 1]) {
        const key = s.against[k] ? `${s.starts[k + 1] + s.bp[k + 1]}-${s.starts[k]}` : `${s.starts[k] + s.bp[k]}-${s.starts[k + 1]}`
        const held = sites.get(key) ?? new Map()
        const name = haplotypeName(track.haplotype)
        held.set(name, [...(held.get(name) ?? []), own])
        sites.set(key, held)
      }
    }
  }
  return sites
}
// A collapsed site's hover lists each length its haplotypes have, with how
// many: each printed "L bp: n haplotypes" held to the haplotypes whose walk
// rows leave and rejoin the reference at the site's bases with L bp of their
// own between, and "and N more lengths" to the lengths there within the
// node's own span, since alleles at the same bases whose lengths differ by
// the fold's threshold or more are other nodes
const siteLengthsWrong = (runs, graph) => {
  const sites = departuresOf(runs)
  return graph.nodes.flatMap(node => {
    const held = node.alleleLengths && node.site && !node.continuesPastRead ? sites.get(`${node.site.leaves}-${node.site.rejoins}`) : undefined
    const having = new Map()
    const least = node.lengthSpan?.least ?? node.length
    const most = node.lengthSpan?.most ?? node.length
    for (const lengths of held?.values() ?? []) for (const length of new Set(lengths)) if (length >= least && length <= most) having.set(length, (having.get(length) ?? 0) + 1)
    const number = text => Number(text.replaceAll(',', ''))
    const printed = node.alleleLengths && node.site && !node.continuesPastRead ? hoverOf.foldedNodeLines(graph, node).flatMap(line => {
      const m = /^([\d,]+) bp: ([\d,]+) haplotypes?$/.exec(line)
      const more = /^and ([\d,]+) more lengths?$/.exec(line)
      return m ? [{ line, said: number(m[2]), rows: having.get(number(m[1])) ?? 0 }] : more ? [{ line, said: number(more[1]), rows: having.size - 8 }] : []
    }) : []
    return printed.filter(p => p.said !== p.rows).map(p => ({ node: node.name, site: node.site, ...p }))
  })
}
// The count of haplotypes on a folded reference node: held to the read's own walk
// rows before the fold, as the haplotypes with a step on a reference node
// inside its stretch, where some of the cut's have none; nodes off the
// reference a fold put in it are another haplotype's own sequence, which the
// node's count leaves out. A hollow walk keeps its steps on
// the reference (the reader hollows only runs off it), so this holds on an
// abridged cut too.
const countsWrong = (folded, unfolded, texts) => {
  const byName = new Map(unfolded.nodes.map(n => [n.name, n]))
  const haplotypeOf = haplotypeName
  const stepping = new Map()
  const all = new Set()
  for (const path of unfolded.paths ?? []) {
    if (path.nodeIds.length > 0) all.add(haplotypeOf(path.name))
    for (const id of path.nodeIds) stepping.set(id, (stepping.get(id) ?? new Set()).add(haplotypeOf(path.name)))
  }
  // and those that jump over all of the reference read, which the fold draws on a line of their own
  const read = unfolded.nodes.filter(n => n.stable?.rank === 0).map(n => [n.stable.start, n.stable.start + n.length])
  const [first, last] = [read.reduce((a, [b]) => Math.min(a, b), Infinity), read.reduce((a, [, b]) => Math.max(a, b), -Infinity)]
  for (const { name, low, high, own } of jumpsIn(unfolded.departures)) if (low <= first && high >= last && own < WEBSITE_BELOW_BP) all.add(haplotypeOf(name))
  const byId = new Map(folded.nodes.map(n => [n.id, n]))
  let checked = 0
  const wrong = []
  for (const [id, said] of texts) {
    const node = byId.get(id)
    const inside = m => m?.stable?.rank === 0 && m.stable.start >= node.stable.start && m.stable.start + m.length <= node.stable.start + node.length
    const members = node && !node.placeholder && node.stable?.rank === 0 ? (node.members ?? []).map(name => byName.get(name)).filter(inside).map(m => m.id) : []
    if (members.length > 0) {
      checked++
      const walkers = new Set(members.flatMap(m => [...(stepping.get(m) ?? [])]))
      const want = walkers.size > 0 && walkers.size < all.size ? `${groupDigits(walkers.size)} hap.` : undefined
      if (want !== said) wrong.push({ node: node.name, said, rows: want ?? 'none', walkers: walkers.size, of: all.size })
    }
  }
  return { checked, wrong }
}
// A hollow node's hover gives its walk's bp there: held to the read that
// reads the walk in full, as the bp of that walk's steps between the two
// steps either side of the hollow node, the step before found at the walk
// coordinate it has in the narrow read, since a walk through a repeat steps
// the same node at many places. A hollow node with no such steps there is
// wrong: its walk's bp before it differ from the full read's
const walkStarts = (path, byId) => {
  let at = path.start
  return path.nodeIds.map(id => {
    const start = at
    at += byId.get(id)?.length ?? Number.NaN
    return start
  })
}
const hollowWrong = (narrow, full) => {
  const byId = new Map(full.nodes.map(n => [n.id, n]))
  const narrowById = new Map(narrow.nodes.map(n => [n.id, n]))
  const wrong = []
  let checked = 0
  for (const path of narrow.paths ?? []) {
    const ids = path.nodeIds
    const starts = walkStarts(path, narrowById)
    const haplotype = path.name.split('#').slice(0, 2).join('#')
    const fullPaths = (full.paths ?? []).filter(p => p.name.startsWith(`${haplotype}#`)).map(p => ({ p, at: walkStarts(p, byId) }))
    for (let i = 1; i + 1 < ids.length; i++) {
      const node = narrowById.get(ids[i])
      if (node?.placeholder) {
        const [a, b] = [ids[i - 1], ids[i + 1]]
        const between = fullPaths.flatMap(({ p, at }) => {
          const ai = p.nodeIds.findIndex((id, k) => id === a && at[k] === starts[i - 1])
          const bi = ai >= 0 ? p.nodeIds.indexOf(b, ai + 1) : -1
          return bi > ai ? [p.nodeIds.slice(ai + 1, bi).reduce((sum, id) => sum + (byId.get(id)?.length ?? Number.NaN), 0)] : []
        })
        checked++
        if (!between.includes(node.length)) wrong.push({ walk: path.name, node: node.name, said: node.length, rows: between.length > 0 ? between.slice(0, 3) : 'unplaced' })
      }
    }
  }
  return { checked, wrong }
}

let seed = Number(seedArg) >>> 0
const rand = () => {
  seed = (seed + 0x6d2b79f5) >>> 0
  let t = seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = xs => xs[Math.floor(rand() * xs.length)]

const file = /^https?:/.test(url) ? new gt.WalkFile({ walksUrl: url }) : new gt.WalkFile({ walksPath: url })
const checkInversions = routes.includes('website') ? await inversionChecker(stack, file, gt) : undefined
const checkSizes = sizeChecker(file, gt)
const checkSkips = skipChecker(file, gt, (await bc('graphLabels')).labelledHaplotypes)
const reads = await hostReads(stack, file, gt)
// what the plugin hands a fold beside the walks: the list made for this file, where there is one, and the reference's N
const beside = routes.some(r => r === 'runs' || r === 'cut') ? await knownBeside(file, walkFiles().find(f => basename(f.url) === basename(url))?.list) : undefined
const header = await file.getHeader()
const sequences = []
for (const name of await file.getReferenceSequences()) {
  const length = await file.getSequenceLength(name)
  if (length > 1e7) sequences.push({ name, length })
}
const byContig = new Map(sequences.map(s => [s.name.split('#').at(-1), s]))
const total = sequences.reduce((sum, s) => sum + s.length, 0)
const samples = [...new Set(header.haplotypes.map(h => h.split('#')[0]))]
const template = templater(samples, header.references)
const known = readTemplates(readFileSync(env.TEMPLATES ?? join(here, 'templates.tsv'), 'utf8'))
const misheld = [...known].filter(([, k]) => statusOf(k.holds).startsWith('unknown'))
if (misheld.length > 0) throw new Error(`templates.tsv names checks the sweep has not: ${misheld.map(([t, k]) => `${t}: ${k.holds}`).join('; ')}`)

const tsv = path =>
  path
    ? readFileSync(path, 'utf8')
        .split('\n')
        .filter(line => line && !line.startsWith('#'))
        .map(line => line.split('\t'))
    : []
const svs = tsv(env.SV).flatMap(([chrom, pos, , , reflen]) => (byContig.has(chrom) ? [{ chrom, pos: Number(pos) - 1, reflen: Number(reflen) }] : []))
const edges = tsv(env.EDGES).flatMap(([, kind, chrom, start, end]) =>
  (kind === 'segdup' || kind === 'centromere') && byContig.has(chrom) ? [{ kind, chrom, at: Math.round((Number(start) + Number(end)) / 2) }] : [],
)

writeFileSync(outFile, '')
const put = row => appendFileSync(outFile, JSON.stringify(row) + '\n')

const widths = [20000, 50000, 100000]
const clampWindow = (sequence, start, end) => {
  const s = Math.max(0, Math.min(start, sequence.length - 1000))
  return { refName: sequence.name, start: s, end: Math.max(s + 1000, Math.min(end, sequence.length)) }
}
const uniform = () => {
  let at = rand() * total
  const sequence = sequences.find(s => (at -= s.length) < 0) ?? sequences.at(-1)
  const width = pick(widths)
  const start = Math.floor(rand() * (sequence.length - width))
  return clampWindow(sequence, start, start + width)
}
const edgeAt = (sequence, x) => {
  const width = pick(widths)
  return rand() < 0.5 ? clampWindow(sequence, x, x + width) : clampWindow(sequence, x - width, x)
}
const nearRecord = () => {
  const sv = pick(svs)
  const where = pick(['inside', 'before', 'after'])
  const x = where === 'inside' ? sv.pos + Math.floor(rand() * Math.max(1, sv.reflen)) : where === 'before' ? sv.pos - 1 - Math.floor(rand() * 200) : sv.pos + sv.reflen + Math.floor(rand() * 200)
  return { ...edgeAt(byContig.get(sv.chrom), x), record: `${sv.chrom}:${sv.pos + 1} ref ${sv.reflen} bp, edge ${where}` }
}
const nearEdge = () => {
  const e = pick(edges)
  return { ...edgeAt(byContig.get(e.chrom), e.at + Math.round((rand() - 0.5) * 4000)), record: `${e.kind} edge ${e.chrom}:${e.at}` }
}
const piecesOf = runs => {
  const count = new Map()
  for (const name of runs.walks.names) {
    const h = name.split('#').slice(0, 2).join('#')
    count.set(h, (count.get(h) ?? 0) + 1)
  }
  const several = [...count.values()].filter(n => n > 1).length
  const nowhere = ['before', 'after'].reduce((sum, side) => sum + runs.walks[side].kinds.filter(k => gt.END_KINDS[k] === 'nowhere').length, 0)
  return { several, nowhere }
}
const inPieces = async (tries = 1) => {
  const w = uniform()
  const runs = await reads.pluginRuns(w).then(r => r.runs, () => undefined)
  const p = runs && piecesOf(runs)
  return p && (p.several > 0 || p.nowhere > 0)
    ? { ...w, record: `${p.several} haplotypes in pieces, ${p.nowhere} nowhere ends, try ${tries}` }
    : tries < 12
      ? inPieces(tries + 1)
      : { ...w, record: 'no window in pieces found in 12 tries' }
}
const windowOf = async kind =>
  kind === 'vcf' && svs.length > 0 ? nearRecord() : kind === 'edges' && edges.length > 0 ? nearEdge() : kind === 'pieces' ? inPieces() : uniform()

const contigOf = refName => refName.split('#').at(-1)
const region = w => ({ assemblyName: 'GRCh38', refName: contigOf(w.refName), start: w.start, end: w.end })
const errorText = e => String(e?.message ?? e)

// a route reads a window and prints what its host prints, or why not
const foldRuns26 = (runs, belowBp) => foldThreadRuns(runs, belowBp, { name: 'w', ownRuns: gt.ownRuns(runs), ...beside(runs.refName).options })
const readRuns = async (w, belowBp, context, unabridged) => {
  const { runs, abridged } = await reads.pluginRuns(w, { context, ...unabridging(unabridged) })
  const fold = foldRuns26(runs, belowBp)
  return fold.folded ? { runs, abridged, fold, claims: print.plugin(fold.graph, fold.events, region(w), abridged), lengths: printedLengths(runs, belowBp, fold.graph) } : { abridged, refusal: fold.reason }
}
// a piece's own bp past its last reference step zeroed where the read's cut
// sets them: at the window's edge, at a beyond departure not read whole, and
// on a side the read trimmed. Bp the walk file states at a record's end, as at
// a gap the graph leaves out, stay: zeroed, they joined records core rightly
// keeps apart (chr1:103.61 Mb, HG01243#2's 2 bp beside an 11,094 bp gap)
const zeroCut = runs => {
  const trimmed = { before: runs.walks.trimmedBefore, after: runs.walks.trimmedAfter }
  const zero = side =>
    runs.walks[side].kinds.map((k, p) =>
      gt.END_KINDS[k] === 'beyond' ? runs.walks[side].missingBp[p] > 0 : gt.END_KINDS[k] === 'edge' || (trimmed[side]?.[p] ?? 0) > 0,
    )
  const lead = zero('before')
  const tail = zero('after')
  return { ...runs, walks: { ...runs.walks, leadBp: runs.walks.leadBp.map((bp, p) => (lead[p] ? 0 : bp)), tailBp: runs.walks.tailBp.map((bp, p) => (tail[p] ? 0 : bp)) } }
}
// the haplotypes a read left hollow, which the deeper and the full read read
// in full, named first in `unabridged` as a host's Load names one
const hollowOf = abridged => new Set(abridged ? gt.hollowWalks(abridged).map(walk => walk.haplotype) : [])
const unabridging = asked => (typeof asked === 'string' ? { unabridged: asked } : asked.size > 0 ? { unabridged: [...asked] } : {})
// the plugin's cut-fold fallback, folded by core's foldedCut as its
// loadActions deriveGraph folds it
const readCut = async (w, belowBp, context, unabridged) => {
  const { unfolded, abridged } = await reads.pluginCut(w, { context, ...unabridging(unabridged) })
  const cut = foldedCut(unfolded, belowBp, { region: { start: w.start, end: w.end }, ...beside(w.refName).options })
  return cut.foldRefusal === undefined && cut.threadEvents
    ? { abridged, unfolded, fold: cut, claims: print.plugin(cut.graph, cut.threadEvents, region(w), abridged) }
    : { abridged, unfolded, refusal: cut.foldRefusal ?? 'nothing to fold' }
}
const FOLDED_NODE_LIMIT = Number(env.NODE_LIMIT ?? 60)
// panbandage's cut and its fold step at 1 kb, which core's transformedGraph
// hands to foldedCut
const WEBSITE_BELOW_BP = 1000
const readWebsite = async (w, lit, context, unabridged, belowBp = WEBSITE_BELOW_BP) => {
  const { unfolded, abridged } = await reads.panbandageCut(w, { context, ...unabridging(unabridged) })
  const cut = foldedCut(unfolded, belowBp, { region: { start: w.start, end: w.end } })
  return cut.foldRefusal !== undefined || !cut.threadEvents
    ? { abridged, refusal: cut.foldRefusal ?? 'nothing to fold', unprinted: true }
    : cut.graph.nodes.length > FOLDED_NODE_LIMIT
      ? { abridged, refusal: `the window folds to ${cut.graph.nodes.length} nodes, over ${FOLDED_NODE_LIMIT}` }
      : { abridged, unfolded, fold: cut, claims: await print.website(cut.graph, { refName: w.refName, start: w.start, end: w.end }, lit, abridged, cut.threadEvents) }
}

const extentOf = claims =>
  claims.reduce((e, c) => (c.kind === 'ref' && c.span ? [Math.min(e?.[0] ?? Infinity, c.span[0]), Math.max(e?.[1] ?? -Infinity, c.span[1])] : e), null)
const overlap = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0])
const byElement = claims => {
  const els = new Map()
  for (const c of claims) {
    const e = els.get(c.el) ?? { kind: c.kind, span: c.span, parts: new Map() }
    e.parts.set(c.part, [...(e.parts.get(c.part) ?? []), c.text])
    els.set(c.el, e)
  }
  return els
}
// each claim of the narrow read held to the other read: the element it is
// printed on found by its place on the reference (a reference node the read's
// edge cut short by the node of the other read that overlaps it most), then
// its part compared
const OPEN = ', continues past the window'
const site = text => (text.endsWith(OPEN) ? text.slice(0, -OPEN.length) : text)
// a range open on the side the read stopped states only the other end, which
// a wider read's closed range of the same node holds
const openEnd = /^(.*), (to|from) ([\d,]+)( \(rank \d+\))$/
const holds = (narrow, there) => {
  const m = openEnd.exec(narrow)
  const closed = m && /^(.*):([\d,]+)-([\d,]+)( \(rank \d+\))$/.exec(there)
  const both = /^(.*), starts left of the view and ends right of it$/.exec(narrow)
  const edge = /^(.*), (up to|from) ([\d,]+); (starts left|ends right) of the view$/.exec(narrow)
  const whole = edge && /^.*?, (.*):([\d,]+)-([\d,]+)$/.exec(there)
  return both
    ? there.startsWith(`${both[1]},`) || there.includes(`, ${both[1]}:`)
    : m && closed
    ? closed[1] === m[1] && closed[4] === m[4] && (m[2] === 'to' ? closed[3] : closed[2]) === m[3]
    : edge && whole
      ? whole[1] === edge[1] && (edge[2] === 'up to' ? whole[3] : whole[2]) === edge[3]
      : site(narrow) === site(there)
}
// the haplotypes another read holds walking 1 bp or more of a stretch, the
// reference among them, by the names a hover gives them: what a reference node
// of the narrow read counts and names, held to the same stretch in the other
// read wherever the other read cuts the reference elsewhere
const walkersOf = runs => {
  const input = runs && threadRunsInput(runs).input
  const stretches = (input?.tracks ?? []).map((track, t) => ({
    haplotype: haplotypeName(track.haplotype),
    spans: Array.from({ length: input.offsets[t + 1] - input.offsets[t] }, (_, k) => [input.stretches.starts[input.offsets[t] + k], input.stretches.starts[input.offsets[t] + k] + input.stretches.bp[input.offsets[t] + k]]),
  }))
  return input && (span => new Set([haplotypeName(input.reference.track.haplotype), ...stretches.filter(s => s.spans.some(([a, b]) => Math.min(b, span[1]) > Math.max(a, span[0]))).map(s => s.haplotype)]))
}
const countOf = text => Number(/^([\d,]+) hap(?:lotypes?|\.)$/.exec(text)?.[1]?.replaceAll(',', '') ?? Number.NaN)
// the names a reference node's hover lists, or how many more, held to the
// haplotypes walking its stretch in the other read
const namesHeld = (text, walkers) => {
  const more = /^and ([\d,]+) more haplotypes?$/.exec(text)
  return more ? Number(more[1].replaceAll(',', '')) + 8 === walkers.size : text.split(', ').every(name => walkers.has(name))
}

// A deletion that runs past a read ends on a node of 0 bp there (graph-fold 5,
// bandage-core's threadFold.ts), and a read that holds both its ends draws it as
// a skip, on no node. So such a node, keyed by its two breakpoints, is held to the
// other read's deletion of the same two: what its hover says it skips, how many
// haplotypes it counts and whom it names, and the bases its link says they leave
// the reference at and come back on it. One the other read has neither such a
// deletion nor such a departure for (jumpsOf) stays without an element, a failure
const EXIT = /^(link:.*)?off:(\d+)-(\d+):0(?![\d|])/
const deletionsOf = fold => {
  const members = new Map(fold.graph.paths?.map(p => [p.name, p.members ?? [p.name]]))
  const closed = (fold.events ?? fold.threadEvents ?? []).filter(e => e.kind === 'deletion' && e.beyond === undefined)
  return new Map(
    closed.map(e => [
      `${e.refStart}-${e.refEnd}`,
      { haplotypes: e.haplotypes, names: new Set(e.paths.flatMap(name => members.get(name) ?? [name]).map(haplotypeName)) },
    ]),
  )
}
// A skip over all that a read draws is on such a node too, for the haplotypes
// the read holds no step of (bandage-core's regionEdge.ts). A deeper read that
// reaches a step of one draws no node for it and, both breakpoints outside it,
// no skip either: at chr14:106,045,000-106,067,000 HG01358#2 jumps 898 kb over
// the window with 17 bp of its own, and the same contig is on the reference
// again 1.8 kb past the window's end. The jump is the walk file's in every
// read, so such a node is held to the other read's departures: one that goes
// forward between exactly its two breakpoints with nothing missing and less of
// its own than the fold's threshold. Its haplotypes are among those that jump
// so between ends within the threshold of them, which a fold draws as one. Runs list
// the departures of a haplotype that has a walk in the read at its walks' ends and no
// other, so those of a fold of runs are read as the same read's cut states them
const jumpTable = async (claims, other, w, context) =>
  other.unfolded?.departures ??
  (claims.some(c => EXIT.test(c.el))
    ? (await file.getGraphForRange(w.refName, w.start, w.end, { ...gt.CUT_PRESETS.browser, context, contained: true, haplotypes: [...new Set(claims.filter(c => EXIT.test(c.el) && c.part === 'names').flatMap(c => c.text.split(', ')).filter(name => name.includes('#')))] })).tables.departures
    : other.runs?.departing)
const jumpsOf = (table, belowBp) => (start, end) => {
  const takers = new Set()
  let stated = false
  for (const { name, low, high, own } of jumpsIn(table)) {
    if ((own === 0 || own < belowBp) && Math.abs(low - start) < Math.max(belowBp, 1) && Math.abs(high - end) < Math.max(belowBp, 1)) {
      takers.add(haplotypeName(name))
      stated ||= low === start && high === end
    }
  }
  return stated ? takers : undefined
}
const amongHeld = (text, takers) => {
  const more = /^and ([\d,]+) more haplotypes?$/.exec(text)
  return more ? Number(more[1].replaceAll(',', '')) + 8 <= takers.size : text.split(', ').every(name => takers.has(name))
}
const exitHeld = (c, deletions, jumps) => {
  const [, link, start, end] = EXIT.exec(c.el) ?? []
  const deletion = deletions?.get(`${start}-${end}`)
  const takers = deletion || link !== undefined || start === undefined ? undefined : jumps?.(Number(start), Number(end))
  const said = (deletion || takers) && {
    title: () => c.text.startsWith(`skips ${formatBpSpan(end - start, end - start)} of `) && c.text.endsWith(`:${groupDigits(Number(start) + 1)}-${groupDigits(Number(end))}, past the region's edge`),
    depth: () => (deletion ? countOf(c.text) === deletion.haplotypes : countOf(c.text) >= 1 && countOf(c.text) <= takers.size),
    haplotypes: () => (deletion ? countOf(c.text) === deletion.haplotypes : countOf(c.text) >= 1 && countOf(c.text) <= takers.size),
    names: () => (deletion ? deletion.names.size === deletion.haplotypes && namesHeld(c.text, deletion.names) : amongHeld(c.text, takers)),
    ends: () => {
      if (!deletion) return false
      const [from, to] = c.text.split(' → ').map(side => side.replace(/^.*:/, ''))
      const [leaves, rejoins] = [groupDigits(Number(start)), groupDigits(Number(end) + 1)]
      return link === 'link:' ? from === `${leaves}, outside the region` && to === rejoins : from === leaves && to === `${rejoins}, outside the region`
    },
  }[c.part]
  return said && (c.part === 'haplotypes' || (link === undefined) === (c.part !== 'ends')) ? (said() ? 'same' : 'differs') : undefined
}

// The key's "347 haplotypes break off near 2.65 Mb: 10.1–320 kb of each is left
// out", held to the walk file's runs of the window: the haplotypes with a
// fragment that ends at bp the graph lacks and goes on further along the
// reference, or departs past the window through `belowBp` or more of them, from a
// base `belowBp` or more inside the reference read, and the least and most bp.
// A gap in the assembly is another line's. A key that says it of none, or leaves it
// out where some do, differs
const BREAKS = /^([\d,]+) haplotypes? breaks? off (.+): (.+) of (?:it|each) is left out$/
const breaksHeld = (claims, runs, belowBp) => {
  const { walks, stretches } = runs
  const reference = walks.names.findIndex(name => haplotypeName(name) === haplotypeName(runs.refName))
  const spans = [...stretches.starts].flatMap((start, k) => (k >= walks.offsets[reference] && k < walks.offsets[reference + 1] ? [[start, start + stretches.bp[k]]] : []))
  const [from, to] = [Math.min(...spans.map(([s]) => s)), Math.max(...spans.map(([, e]) => e))]
  const broken = walks.names.flatMap((name, p) =>
    walks.offsets[p] === walks.offsets[p + 1]
      ? []
      : ['before', 'after'].flatMap(side => {
          const { kinds, missingBp, nBp, pos, reversed } = walks[side]
          const k = side === 'before' ? walks.offsets[p] : walks.offsets[p + 1] - 1
          const up = (side === 'after') === (stretches.against[k] === 0)
          const at = stretches.starts[k] + (up ? stretches.bp[k] : 0)
          const kind = gt.END_KINDS[kinds[p]]
          const skips = missingBp[p] > 0 && (kind === 'beyond' || kind === 'elsewhere') && reversed[p] === stretches.against[k] && (up ? pos[p] > at : pos[p] < at)
          const lacks = skips || (kind === 'beyond' && missingBp[p] >= belowBp)
          return lacks && !(nBp?.[p] > 0) && at - from >= belowBp && to - at >= belowBp ? [{ haplotype: haplotypeName(name), missingBp: missingBp[p], at }] : []
        }),
  )
  const text = claims.find(c => c.surface === 'plugin-key' && c.part === 'breaks')?.text
  const [, count, where, lacks] = BREAKS.exec(text ?? '') ?? []
  const missing = broken.map(b => b.missingBp)
  const places = [...(where ?? '').matchAll(/[\d.]+/g)].map(([n]) => Number(n) * (where.endsWith('Mb') ? 1e6 : 1e3))
  const same =
    broken.length === 0
      ? text === undefined
      : count !== undefined &&
        Number(count.replaceAll(',', '')) === new Set(broken.map(b => b.haplotype)).size &&
        lacks === formatBpSpan(Math.min(...missing), Math.max(...missing)) &&
        places.every(place => broken.some(b => Math.abs(b.at - place) <= (to - from) / 10))
  return { c: { surface: 'plugin-key', part: 'breaks', text: text ?? 'no haplotype said to break off', scope: 'site', kind: 'window', el: 'drawing', span: null }, verdict: same ? 'same' : 'differs', matched: 'self', atEdge: false, there: broken.slice(0, 3).map(b => `${b.haplotype} at ${b.at} lacks ${b.missingBp}`) }
}

const compare = (narrow, other, walkers, deletions, jumps) => {
  const els = byElement(other)
  const printed = new Map()
  for (const c of other) printed.set(`${c.surface}|${c.part}`, [...(printed.get(`${c.surface}|${c.part}`) ?? []), c.text])
  const extent = extentOf(narrow)
  const candidates = [...els.entries()].filter(([, e]) => e.span)
  const windowed = c => {
    const texts = printed.get(`${c.surface}|${c.part}`)
    return { c, verdict: !texts ? 'absentThere' : texts.includes(c.text) ? 'same' : 'differs', matched: 'surface', atEdge: false, there: texts ?? [] }
  }
  return narrow.map(c => (c.scope === 'window' ? windowed(c) : sited(c)))
  function sited(c) {
    const exact = els.get(c.el)
    const near = exact || !c.span || c.kind !== 'ref'
      ? undefined
      : candidates
          .filter(([, e]) => e.kind === c.kind && overlap(e.span, c.span) >= 0)
          .sort(([, a], [, b]) => overlap(b.span, c.span) - overlap(a.span, c.span))[0]?.[1]
    const target = exact ?? near
    const texts = target?.parts.get(c.part)
    const atEdge = !!(extent && c.span && (c.span[0] <= extent[0] || c.span[1] >= extent[1]))
    const overlapping = c.kind === 'ref' && c.span && !exact ? candidates.filter(([, e]) => e.kind === 'ref' && overlap(e.span, c.span) > 0).flatMap(([, e]) => e.parts.get(c.part) ?? []) : []
    const verdict =
      c.kind === 'ref' && !exact && walkers && c.span && c.part === 'depth'
        ? countOf(c.text) === walkers(c.span).size ? 'same' : 'differs'
        : c.kind === 'ref' && !exact && walkers && c.span && c.part === 'names'
          ? namesHeld(c.text, walkers(c.span)) ? 'same' : 'differs'
          : c.kind === 'ref' && !exact && c.part === 'span' && overlapping.some(t => holds(c.text, t))
            ? 'same'
            : !target ? (exitHeld(c, deletions, jumps) ?? 'noElement') : texts?.some(t => holds(c.text, t)) ? 'same' : texts ? 'differs' : 'absentThere'
    return { c, verdict, matched: exact ? 'el' : near ? 'overlap' : 'none', atEdge, there: texts ?? [] }
  }
}

const tally = { windows: 0, byKind: {}, routes: {}, templates: { seen: 0, unlisted: 0 }, printedLengths: { checked: 0, wrong: 0 }, siteLengths: { checked: 0, wrong: 0 }, hollowBp: { checked: 0, wrong: 0 }, counts: { checked: 0, wrong: 0 }, inversions: { checked: 0, wrong: 0 }, figureSizes: { checked: 0, wrong: 0 } }
// what a read says of the walks it left hollow, which a read of them in full
// cannot say: held instead to the walk read in full (hollowWrong) and to the
// same window read with no context (`bare`), since "across the region" says
// the bp lie in the window
const HOLLOW_PARTS = new Set(['placeholder', 'action', 'hollow-title', 'hollow-total', 'hollow-body', 'missed'])
const ofHollow = claims => claims.filter(c => c.part === 'hollow-title' || c.part === 'hollow-total')
const notHollow = claims => claims.filter(c => !HOLLOW_PARTS.has(c.part))
const checkHollow = (route, id, narrow, full) => {
  if (route === 'cut' && narrow?.unfolded && full?.unfolded) {
    const { checked, wrong } = hollowWrong(narrow.unfolded, full.unfolded)
    tally.hollowBp.checked += checked
    tally.hollowBp.wrong += wrong.length
    if (wrong.length > 0) put({ kind: 'hollow-bp', id, wrong: wrong.slice(0, 5) })
  }
}
const routeTally = route =>
  (tally.routes[route] ??= { read: 0, refused: 0, errors: 0, wideRefused: 0, deepRefused: 0, fullRefused: 0, hollowReads: 0, claims: 0, site: {}, window: {}, cut: {} })
const bump = (table, family, verdict) => {
  const t = (table[family] ??= {})
  t[verdict] = (t[verdict] ?? 0) + 1
}
const examples = new Map()
const unlisted = new Map()
// a page string whose template says a page check holds it, where that check
// gave no verdict on it: a check that stopped reading its text fails the
// sweep
const PAGE_FAMILY = { pageRows: 'pageRows', pageComplex: 'pageComplex', pageFloor: 'pageFloor', pageRuler: 'pageRuler', pageRegion: 'pageRegion', pageGenes: 'pageGenes', pageAbridged: 'pageAbridged', pageGraph: 'pageGraph', pageGroups: 'pageGroups' }
const unjudged = new Map()
const unverdicted = (id, strings, held) => {
  for (const s of strings) {
    const t = pageTemplate(s.place, s.text, template)
    const checks = numbered(t) ? (known.get(t)?.holds ?? '').split(':')[1]?.split(',') ?? [] : []
    for (const family of new Set(checks.flatMap(c => (PAGE_FAMILY[c] ? [PAGE_FAMILY[c]] : [])))) {
      if (!held.some(h => familyOfPart(h.c.part) === family && h.on.includes(s))) {
        const key = `${t}\t${family}`
        const u = unjudged.get(key) ?? { template: t, check: family, count: 0, example: { id, text: s.text } }
        u.count++
        unjudged.set(key, u)
      }
    }
  }
}
const seen = new Map()
const note = (key, row) => {
  const list = examples.get(key) ?? []
  if (list.length < 6) list.push(row)
  examples.set(key, list)
}
const listStrings = (route, id, claims) => {
  for (const c of claims) {
    const t = c.place ? pageTemplate(c.place, c.text, template) : template(c.text)
    seen.set(t, (seen.get(t) ?? 0) + 1)
    if (!known.has(t)) {
      const u = unlisted.get(t) ?? { count: 0, example: { route, id, surface: c.surface, part: c.part, text: c.text } }
      u.count++
      unlisted.set(t, u)
    }
  }
}
const familyOf = c => `${c.surface}:${c.part}:${template(c.text)}`
const covered = new Set()
const record = (route, id, read, against, results) => {
  const t = routeTally(route)
  for (const r of results) {
    covered.add(`${route}|${read}|${r.c.surface}:${r.c.part}`)
    const family = familyOf(r.c)
    const table = read === 'cut' ? t.cut : r.c.scope === 'window' ? t.window : t.site
    // a walk the bare read reads in full, or leaves hollow by another status,
    // has no bp there to hold the claim to
    const unheld = (read === 'bare' && r.verdict !== 'same' && r.verdict !== 'differs') || r.verdict === 'unmatched' || r.verdict === 'unheld'
    const verdict = r.verdict === 'same' ? 'same' : unheld ? 'unheld' : `${r.verdict}${r.atEdge ? '@edge' : ''}`
    bump(table, `${read}|${family}`, verdict)
    if (verdict !== 'same' && verdict !== 'unheld') note(`${route}|${read}|${family}|${verdict}`, { id, against, el: r.c.el ?? r.c.h, text: r.c.text, there: r.there.slice(0, 3), matched: r.matched })
  }
}

// A read that throws, or that a host refuses short of its own stated limit,
// loses its window's claims: red unless expected-lost.tsv names it
const expectedLost = readExpectedLost()
const lost = (route, id, read, reason) => {
  const listed = expectedLost.some(e => e.routes.includes(route) && e.window === id && (e.reads.includes(read) || e.reads.includes('any')) && reason.startsWith(e.reason))
  routeTally(route).lost = (routeTally(route).lost ?? 0) + 1
  put({ kind: 'lost', route, id, read, reason, listed })
  record(route, id, read, reason, [{ c: { surface: 'read', part: 'lost', text: 'a read lost', h: id }, verdict: listed ? 'same' : 'differs', there: [reason.slice(0, 200)] }])
}
const attempt = promise => promise.catch(e => ({ refusal: errorText(e), thrown: !(e instanceof gt.RegionTooLargeError) && !(e instanceof Refused), pageLimit: e instanceof Refused }))

// each size that a website figure writes with a word, held to the walks of its read
const figureSizes = async (id, w, claims, belowBp) => {
  const { checked, wrong } = await checkSizes(w, claims.filter(c => c.surface.startsWith('figure')).map(c => c.text), belowBp)
  tally.figureSizes.checked += checked
  tally.figureSizes.wrong += wrong.length
  if (wrong.length > 0) put({ kind: 'figure-size', id, window: `${w.start}-${w.end}`, wrong: wrong.slice(0, 5) })
}

// what PLANT makes of a read's claims
const figured = to => claims => claims.map(c => (c.surface.startsWith('figure') ? { ...c, text: to(c.text) } : c))
const otherWord = text =>
  /^adds \d/.test(text)
    ? text.replace('adds', 'skips')
    : / replaced by /.test(text)
      ? text.replace(/^.* replaced by/, 'skips')
      : /^skips \d/.test(text)
        ? text.replace('skips', 'adds')
        : /^[\d.]+(?: (?:bp|kb|Mb))?(?:–[\d.]+)? (?:bp|kb|Mb)$/.test(text)
          ? `adds ${text}`
          : text
const tenthMore = text => (/^(?:skips|adds) \d| replaced by /.test(text) ? text.replace(/[\d.]+/g, n => String(Number((1.1 * Number(n)).toFixed(1)))) : text)
const PLANTS = {
  'new-string': claims => [...claims, { ...claims[0], part: 'planted', text: 'this haplotype is planted here' }],
  'size-word': figured(otherWord),
  'size-number': figured(tenthMore),
  count: claims => claims.map(c => (c.part === 'haplotypes' ? { ...c, text: c.text.replace(/^[\d,]+/, n => groupDigits(Number(n.replaceAll(',', '')) - 1)) } : c)),
}
const planted = claims => (PLANTS[plant] && claims.length > 0 ? PLANTS[plant](claims) : claims)

const readAt = (route, win, lit, belowBp) =>
  route === 'runs'
    ? readRuns(win, belowBp, gt.CUT_PRESETS.browser.context, new Set())
    : route === 'cut'
      ? readCut(win, belowBp, gt.CUT_PRESETS.browser.context, new Set())
      : readWebsite(win, lit, gt.CUT_PRESETS.browser.context, new Set(), belowBp)
const refusedZoom = (route, id, name, r) => {
  const t = routeTally(route)
  t[`${name}Refused`] = (t[`${name}Refused`] ?? 0) + 1
  put({ kind: `${name}-refused`, route, id, reason: r.refusal })
  if (r.thrown) lost(route, id, name, r.refusal)
}
const zoomReads = async (route, id, w, lit, a, belowBp, sequence) => {
  const scoped = (name, r, below) => record(route, id, 'fold', `${name}, folded under ${below} bp`, [foldScope(r.claims, below)])
  scoped('the window', a, belowBp)
  const at = async win => {
    const below = autoBelow(route, win)
    return { below, r: await attempt(readAt(route, win, lit, below)) }
  }
  const z0 = await at(w)
  if (z0.r.refusal) refusedZoom(route, id, 'zoom', z0.r)
  else {
    scoped('the window at its own threshold', z0.r, z0.below)
    for (const { name, win } of zoomWindows(w, z => clampWindow(sequence, z.start, z.end))) {
      const z = await at(win)
      if (z.r.refusal) refusedZoom(route, id, name, z.r)
      else {
        routeTally(route).zoomReads = (routeTally(route).zoomReads ?? 0) + 1
        listStrings(route, id, z.r.claims)
        if (route === 'website') await figureSizes(id, win, z.r.claims, z.below)
        scoped(name, z.r, z.below)
        const against = `${win.refName}:${win.start}-${win.end} under ${z.below} bp, the window under ${z0.below} bp`
        record(route, id, name, against, compareZoom(zoomable(z.r.claims, win, w), z0.r.claims, route === 'runs' ? walkersOf(z0.r.runs) : undefined))
        record(route, id, `${name}~`, against, compareZoom(zoomable(z0.r.claims, w, win), z.r.claims, route === 'runs' ? walkersOf(z.r.runs) : undefined))
      }
    }
  }
}
// each page truth check's bounds, [stated, least, most], so a check whose
// bounds are near-vacuous shows
const looseness = {}
const formsRead = new Map()
const formsOf = win => {
  const key = `${win.refName}:${win.start}-${win.end}`
  if (!formsRead.has(key)) formsRead.set(key, attempt(H.forms(win)))
  return formsRead.get(key)
}
const pageStrings = async (route, id, w, read) => {
  if (!read.refusal || read.pageLimit) {
    const shown = await attempt(H.page(w, read.walkForms))
    if (shown.refusal) lost(route, id, 'page', shown.refusal)
    else {
      routeTally(route).pages = (routeTally(route).pages ?? 0) + 1
      routeTally(route).drawn = (routeTally(route).drawn ?? 0) + (shown.drawn ? 1 : 0)
      listStrings(route, id, shown.strings.map(s => ({ ...s, surface: 'page', part: s.place })))
      if (!read.refusal) {
        const held = pageTruth(shown.strings, read, shown)
        const { complex, rowsRefused, graphRefused, why, present, aligned, refused, nodes, drawable, unreadWhole } = complexOf(read, shown)
        put({ kind: 'complex', id, window: `${w.refName}:${w.start}-${w.end}`, complex, rowsRefused, graphRefused, why, present, aligned, refused, nodes, drawable, notReadWhole: unreadWhole.size, drawnNotWhole: (shown.request?.haplotypes ?? []).filter(h => unreadWhole.has(h)).length, told: shown.strings.some(s => s.text === COMPLEX), graphShown: shown.strings.some(s => s.place === 'img@alt'), synteny: syntenyHref(shown.links) !== undefined, fold: shown.fold })
        for (const h of held) if (h.bounds) (looseness[h.c.part] ??= []).push(h.bounds)
        unverdicted(id, shown.strings, held)
        if (env.BOUNDS) for (const h of held) if (h.bounds) put({ kind: 'bounds', id, part: h.c.part, text: h.c.text, bounds: h.bounds, there: h.there })
        routeTally(route).claims += held.length
        record(route, id, 'page', `the page for ${w.refName}:${w.start}-${w.end}, read ${read.window.start}-${read.window.end}`, held)
      } else {
        const held = limitTruth(shown.strings, w)
        unverdicted(id, shown.strings, held)
        record(route, id, 'page', `the page for ${w.refName}:${w.start}-${w.end}, refused`, held)
      }
    }
  }
}
const hubRoute = async (route, id, w, sequence) => {
  const t = routeTally(route)
  const read = await formsOf(w)
  if (route === 'forms') await pageStrings(route, id, w, read)
  if (read.refusal) {
    t.refused++
    put({ kind: 'refused', route, id, reason: read.refusal, printed: false })
    if (read.thrown) lost(route, id, 'window', read.refusal)
    return
  }
  const base = read
  t.read++
  if (route === 'graph') {
    const g = await attempt(H.graph(w, base.haplotypes))
    if (g.refusal) {
      lost(route, id, 'graph', g.refusal)
      return
    }
    t.claims += g.claims.length
    record(route, id, 'fold', `folded under ${g.belowBp} bp`, [foldScope(g.claims, g.belowBp)])
  } else {
    for (const { name, win } of zoom ? zoomWindows(w, z => clampWindow(sequence, z.start, z.end)) : []) {
      const z = await formsOf(win)
      await pageStrings(route, id, win, z)
      t.zoomExpected = (t.zoomExpected ?? 0) + (win.end - win.start > H.maxBp ? 0 : 1)
      if (z.refusal) refusedZoom(route, id, name, z)
      else t.zoomReads = (t.zoomReads ?? 0) + 1
    }
  }
}

const listed = env.WINDOWS
  ? readFileSync(env.WINDOWS, 'utf8')
      .split('\n')
      .filter(line => line.startsWith('{"kind":"window"'))
      .map(line => JSON.parse(line))
  : undefined
const fromList = row => {
  const at = row.id.lastIndexOf(':')
  const [start, end] = row.id.slice(at + 1).split('-').map(Number)
  const [wideStart, wideEnd] = row.wide.split('-').map(Number)
  const refName = row.id.slice(0, at)
  return { w: { refName, start, end, record: row.record, asked: row.asked }, wide: { refName, start: wideStart, end: wideEnd }, belowBp: row.belowBp, lit: row.lit, kind: row.windowKind }
}
for (let i = 0; i < (listed ? Math.min(listed.length, Number(countArg)) : Number(countArg)); i++) {
  const given = listed && fromList(listed[i])
  const kind = given?.kind ?? kinds[i % kinds.length]
  const w = given?.w ?? (await windowOf(kind))
  const width = w.end - w.start
  const sequence = byContig.get(contigOf(w.refName))
  const wide = given?.wide ?? clampWindow(sequence, w.start - Math.round(width * (0.25 + 0.75 * rand())), w.end + Math.round(width * (0.25 + 0.75 * rand())))
  const belowBp = given?.belowBp ?? pick([50, 334, 1000])
  const lit = given?.lit ?? [pick(header.haplotypes)]
  const id = `${w.refName}:${w.start}-${w.end}`
  tally.windows++
  tally.byKind[kind] = (tally.byKind[kind] ?? 0) + 1
  put({ kind: 'window', i, windowKind: kind, id, wide: `${wide.start}-${wide.end}`, belowBp, lit, record: w.record ?? null })
  formsRead.clear()
  covered.clear()
  const windowStarted = Date.now()
  for (const route of routes) {
    const t = routeTally(route)
    const read = async (win, context, unabridged) =>
      route === 'runs' ? readRuns(win, belowBp, context, unabridged) : route === 'cut' ? readCut(win, belowBp, context, unabridged) : readWebsite(win, lit, context, unabridged)
    try {
      if (route === 'forms' || route === 'graph') {
        await hubRoute(route, id, w, sequence)
        continue
      }
      const started = Date.now()
      const a = await read(w, gt.CUT_PRESETS.browser.context, env.UNABRIDGED ?? new Set())
      t.read++
      if (a.refusal) {
        const hollow = hollowOf(a.abridged)
        if (route === 'cut' && hollow.size > 0) checkHollow(route, id, a, await attempt(read(w, gt.CUT_PRESETS.browser.context, hollow)))
        t.refused++
        listStrings(route, id, a.unprinted ? [] : [{ text: a.refusal, surface: 'refusal', part: 'refusal' }])
        put({ kind: 'refused', route, id, reason: a.refusal, printed: !a.unprinted })
      } else {
        const claims = planted(a.claims)
        t.claims += claims.length
        listStrings(route, id, claims)
        const hollow = hollowOf(a.abridged)
        const again = (win, context, unabridged) => attempt(read(win, context, unabridged))
        // a gate window has no wider read of its own: its zoomed reads are
        const b = wide.start === w.start && wide.end === w.end ? a : await again(wide, gt.CUT_PRESETS.browser.context, new Set())
        const d = await again(w, deepContext, hollow)
        const f = hollow.size > 0 ? await again(w, gt.CUT_PRESETS.browser.context, hollow) : undefined
        const bare = hollow.size > 0 ? await again(w, 0, new Set()) : undefined
        if (f) t.hollowReads++
        checkHollow(route, id, a, f)
        for (const [name, other, counter] of [['wide', b, 'wideRefused'], ['deep', d, 'deepRefused'], ...(f ? [['full', f, 'fullRefused'], ['bare', bare, 'bareRefused']] : [])]) {
          if (other.refusal) {
            t[counter] = (t[counter] ?? 0) + 1
            put({ kind: `${name}-refused`, route, id, reason: other.refusal })
            if (other.thrown) lost(route, id, name, other.refusal)
          } else {
            listStrings(route, id, other.claims)
            const held = name === 'bare' ? ofHollow(claims) : notHollow(claims)
            record(route, id, name, name === 'wide' ? `${wide.refName}:${wide.start}-${wide.end}` : name === 'deep' ? `context ${deepContext}, ${hollow.size} read in full` : name === 'full' ? `${hollow.size} read in full` : 'context 0', compare(held, other.claims, route === 'runs' ? walkersOf(other.runs) : undefined, deletionsOf(other.fold), jumpsOf(await jumpTable(held, other, name === 'wide' ? wide : w, name === 'deep' ? deepContext : name === 'bare' ? 0 : gt.CUT_PRESETS.browser.context), belowBp)))
          }
        }
        if (route === 'runs' || route === 'cut') {
          const { runs } = route === 'runs' ? a : await attempt(readRuns(w, belowBp, gt.CUT_PRESETS.browser.context, new Set()))
          if (runs) record(route, id, 'breaks', "the walk file's runs", [breaksHeld(claims, runs, belowBp)])
        }
        if (route === 'runs') {
          const c = foldRuns26(zeroCut(a.runs), belowBp)
          if (c.folded) record(route, id, 'cut', 'own bp past the last reference step at every end but a whole beyond departure set to 0', compare(claims, print.plugin(c.graph, c.events, region(w), a.abridged)))
        }
        if (route === 'website') {
          const idOfEl = new Map([...print.elementsOf(a.fold.graph).els].map(([nodeId, e]) => [e.el, nodeId]))
          const texts = new Map(claims.filter(c => c.surface === 'label-node' && c.part === 'haplotypes').map(c => [idOfEl.get(c.el), c.text]))
          const onNodes = countsWrong(a.fold.graph, a.unfolded, texts)
          const onSkips = await checkSkips(w, a.fold.graph, WEBSITE_BELOW_BP, plant === 'count' ? 1 : 0)
          const wrong = [...onNodes.wrong, ...onSkips.wrong]
          tally.counts.checked += onNodes.checked + onSkips.checked
          tally.counts.wrong += wrong.length
          if (wrong.length > 0) put({ kind: 'count', id, hollow: hollow.size, wrong: wrong.slice(0, 5) })
          const inversions = await checkInversions(w, a.fold.graph, a.claims.filter(c => c.surface.startsWith('figure')).map(c => c.text))
          tally.inversions.checked += inversions.checked
          tally.inversions.wrong += inversions.wrong.length
          if (inversions.wrong.length > 0) put({ kind: 'inversion', id, wrong: inversions.wrong.slice(0, 5) })
          await figureSizes(id, w, claims, WEBSITE_BELOW_BP)
        }
        if (route === 'runs') {
          const wrong = siteLengthsWrong(a.runs, a.fold.graph)
          tally.siteLengths.checked += a.fold.graph.nodes.filter(n => n.alleleLengths && n.site && !n.continuesPastRead).length
          tally.siteLengths.wrong += wrong.length
          if (wrong.length > 0) put({ kind: 'site-length', id, wrong: wrong.slice(0, 5) })
          tally.printedLengths.checked++
          tally.printedLengths.wrong += a.lengths.length
          if (a.lengths.length > 0) put({ kind: 'printed-length', id, wrong: a.lengths.slice(0, 5) })
        }
        if (zoom) await zoomReads(route, id, w, lit, a, belowBp, sequence)
        put({ kind: 'read', route, id, claims: claims.length, ms: Date.now() - started, rss: Math.round(process.memoryUsage().rss / 1e6) })
      }
    } catch (e) {
      const tooLarge = e instanceof gt.RegionTooLargeError
      t[tooLarge ? 'refused' : 'errors']++
      put({ kind: tooLarge ? 'refused' : 'error', route, id, reason: errorText(e).slice(0, 300), printed: false })
      if (!tooLarge) lost(route, id, 'window', errorText(e))
    }
  }
  put({ kind: 'covered', id, ms: Date.now() - windowStarted, families: [...covered] })
}

const failing = (table, edge) =>
  Object.entries(table).flatMap(([family, verdicts]) =>
    Object.entries(verdicts).flatMap(([v, n]) => (v !== 'same' && v !== 'unheld' && (edge || !v.endsWith('@edge')) ? [{ family, verdict: v, n }] : [])),
  )
tally.templates.seen = seen.size
tally.templates.unlisted = unlisted.size
for (const [route, t] of Object.entries(tally.routes)) {
  put({ kind: 'route', route, ...Object.fromEntries(Object.entries(t).filter(([, v]) => typeof v === 'number')) })
  for (const [scope, table] of [['site', t.site], ['window', t.window], ['cut', t.cut]]) {
    for (const [family, verdicts] of Object.entries(table)) put({ kind: 'family', route, scope, family, verdicts })
  }
}
for (const [key, rows] of examples) put({ kind: 'examples', key, rows })
for (const [t, u] of unlisted) put({ kind: 'unlisted', template: t, ...u })
for (const u of unjudged.values()) put({ kind: 'unjudged', ...u })
writeFileSync(`${outFile}.templates`, [...seen.entries()].sort().map(([t, n]) => `${t}\t${n}`).join('\n') + '\n')
const expected = readExpected()
const unexpected = (route, table) =>
  failing(table, true).filter(({ family, verdict }) => !expectation(expected, { route, read: family.split('|')[0], claim: claimOf(family), template: templateOf(family) }, !verdict.endsWith('@edge')))
const siteFailures = Object.entries(tally.routes).flatMap(([route, t]) => unexpected(route, t.site))
const cutFailures = Object.entries(tally.routes).flatMap(([route, t]) => unexpected(route, t.cut))
const summary = {
  ...tally,
  routes: Object.fromEntries(Object.entries(tally.routes).map(([r, t]) => [r, { read: t.read, refused: t.refused, errors: t.errors, lost: t.lost ?? 0, pages: t.pages ?? 0, drawn: t.drawn ?? 0, zoomReads: t.zoomReads ?? 0, zoomExpected: t.zoomExpected ?? 0, wideRefused: t.wideRefused, deepRefused: t.deepRefused, fullRefused: t.fullRefused, hollowReads: t.hollowReads, claims: t.claims, siteFailing: failing(t.site, true).reduce((s, f) => s + f.n, 0), cutFailing: failing(t.cut, true).reduce((s, f) => s + f.n, 0), windowDiffering: failing(t.window, true).reduce((s, f) => s + f.n, 0) }])),
}
const median = xs => xs.toSorted((a, b) => a - b)[Math.floor((xs.length - 1) / 2)]
const loose = Object.entries(looseness)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([part, bounds]) => {
    const spread = bounds.map(([n, lo, hi]) => (hi - lo) / Math.max(Math.abs(n), 1))
    return { part, claims: bounds.length, exact: bounds.filter(([, lo, hi]) => lo === hi).length, median: Number(median(spread).toFixed(3)), max: Number(spread.reduce((a, b) => Math.max(a, b), 0).toFixed(3)) }
  })
put({ kind: 'looseness', parts: loose })
put({ kind: 'tally', ...summary })
console.log(JSON.stringify(summary, null, 1))
const asked = listed ? Math.min(listed.length, Number(countArg)) : Number(countArg)
const short = Object.entries(tally.routes).flatMap(([route, t]) => {
  const windows = t.read + t.refused + t.errors
  return windows < asked || (t.zoomExpected ?? 0) > (t.zoomReads ?? 0) + (t.lost ?? 0) ? [`${route}: ${windows} of ${asked} windows, ${t.zoomReads ?? 0} of ${t.zoomExpected ?? 0} zoom reads`] : []
})
const checked = Object.values(tally.routes).some(t => t.claims > 0)
const byStatus = templates =>
  templates.filter(numbered).reduce((n, t) => {
    const status = statusOf(known.get(t)?.holds ?? '')
    return { ...n, [status]: (n[status] ?? 0) + 1 }
  }, {})
const holding = { seen: byStatus([...seen.keys()].filter(t => known.has(t))), listed: byStatus([...known.keys()]) }
// a number jb2hubs' page shows that nothing holds: every page template seen
// with a number is held to the walk file, or to the page's own reads where
// templates.tsv says why that is enough
const heldByNothing = [...seen.keys()].filter(t => t.startsWith('[') && numbered(t) && known.has(t) && !['truth-checked', 'consistency-only'].includes(statusOf(known.get(t).holds)))
put({ kind: 'holds', ...holding, heldByNothing })
const failed = short.length + siteFailures.length + cutFailures.length + unlisted.size + heldByNothing.length + unjudged.size + tally.printedLengths.wrong + tally.siteLengths.wrong + tally.hollowBp.wrong + tally.counts.wrong + tally.inversions.wrong + tally.figureSizes.wrong > 0
const holdsLine = counts => ['truth-checked', 'consistency-only', 'none', 'unassessed'].map(s => `${counts[s] ?? 0} ${s}`).join(', ')
for (const l of loose) console.log(`looseness ${l.part}: ${l.claims} claims, ${l.exact} exact, (most - least) / stated median ${l.median}, max ${l.max}`)
console.log(`number-bearing templates seen: ${holdsLine(holding.seen)}; listed: ${holdsLine(holding.listed)}`)
for (const line of short) console.log(`short: ${line}`)
for (const t of heldByNothing) console.log(`held by nothing: ${t}`)
for (const u of unjudged.values()) console.log(`no verdict from ${u.check}: ${u.template} (${u.count}, e.g. ${u.example.id}: ${u.example.text})`)
console.log(failed ? `FAIL: ${short.length} routes short of their reads, ${siteFailures.reduce((s, f) => s + f.n, 0)} site claims no row of expected-red.tsv covers differ in a wider, deeper, full or bare read, ${cutFailures.reduce((s, f) => s + f.n, 0)} claims state the read's own cut, ${unlisted.size} templates unlisted, ${heldByNothing.length} page templates with a number held by nothing, ${unjudged.size} page templates seen with no verdict from a check that holds them, ${tally.printedLengths.wrong} printed lengths not their alleles' range, ${tally.siteLengths.wrong} site lengths not their walk rows', ${tally.hollowBp.wrong} hollow lengths not their walk's steps, ${tally.counts.wrong} counts of haplotypes not their walks', ${tally.inversions.wrong} inversion counts no stretch bears out, ${tally.figureSizes.wrong} figure sizes no walk bears out` : checked ? 'PASS' : 'NOTHING CHECKED')
process.exit(failed ? 1 : checked ? 0 : 2)

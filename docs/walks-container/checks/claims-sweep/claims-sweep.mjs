// claims-sweep.mjs: on seeded windows, every string the plugin's two fold
// routes and the website print is read again from a wider and shifted window
// and from the same window read deeper. A claim about a site must come out the
// same, or the narrower read must say nothing; a claim about the drawn window
// is tallied apart. Every string, as a template, must be in templates.tsv.
// Exits 1 when a claim depends on what the read did not read and no row of
// expected-red.tsv says why its text is still true, or a string is unlisted.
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
//   PLANT      new-string: print one string no host prints
//   WINDOWS    jsonl whose window rows (id, wide, belowBp, lit) are read in
//              their order in place of sampled ones
//   HOVER      new: the hover of plugin claims (no event lines, a folded
//              reference node at the read's edge without length or held count)
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { claimOf, expectation, readExpected } from './expected.mjs'
import { printers } from './printed.mjs'
import { readTemplates, templater } from './template.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const [stack, seedArg, countArg, outFile] = process.argv.slice(2)
const env = process.env
const routes = (env.ROUTES ?? 'runs,cut,website').split(',')
const kinds = (env.KINDS ?? 'uniform,vcf,pieces,edges').split(',')
const deepContext = Number(env.DEEP ?? 10000)
const plant = env.PLANT ?? ''
const url = env.WALKS ?? 'https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz'

const gt = await import(`${stack}/node_modules/@gmod/gfa-tabix/esm/index.js`)
const bc = p => import(`${stack}/node_modules/@jbrowse/bandage-core/dist/${p}.js`)
const { foldThreadRuns, threadRunsInput } = await bc('threadFoldRuns')
const { foldRuns } = await import(`${stack}/node_modules/@jbrowse/graph-fold/esm/index.js`)
const { formatBpSpan, groupDigits } = await bc('graphLabels')
const hoverOf = env.HOVER === 'new' ? await bc('foldedHover') : undefined
// a folded node that stands for alleles of several lengths heads its hover with
// their range: each printed head held to the lengths of the fold's own alleles
const printedLengths = (runs, belowBp, graph) => {
  const ready = threadRunsInput(runs)
  const raw = ready.input && foldRuns(ready.input, { threshold: belowBp, cluster: true, referenceRevisits: 0 })
  return (raw?.folded ? raw.branches : []).flatMap(branch => {
    const node = graph.nodes.find(n => n.name === branch.nodes[0])
    const sizes = (branch.alleles ?? []).map(a => a.insertedBp)
    const least = sizes.reduce((a, b) => Math.min(a, b), Infinity)
    const most = sizes.reduce((a, b) => Math.max(a, b), -Infinity)
    const want = least < most ? formatBpSpan(least, most) : `${groupDigits(branch.insertedBp)} bp`
    const head = node && hoverOf?.foldedNodeTitle(graph, node).split(', ')[0]
    return node && branch.insertedBp > 0 && head !== want ? [{ node: node.name, head, want }] : []
  })
}
const { foldThreads, haplotypeName } = await bc('threadFold')
const { loadGraph } = await bc('pipeline')
const print = await printers(stack)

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
const header = await file.getHeader()
const sequences = []
for (const name of await file.getReferenceSequences()) {
  const length = await file.getSequenceLength(name)
  if (length > 1e7) sequences.push({ name, length })
}
const byContig = new Map(sequences.map(s => [s.name.split('#').at(-1), s]))
const total = sequences.reduce((sum, s) => sum + s.length, 0)
const samples = [...new Set(header.haplotypes.map(h => h.split('#')[0]))]
const template = templater(samples)
const known = readTemplates(readFileSync(env.TEMPLATES ?? join(here, 'templates.tsv'), 'utf8'))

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
const runsOptions = context => ({
  context,
  contained: true,
  byteBudget: gt.WALK_BUDGETS.byteBudget,
  departureByteBudget: gt.CUT_PRESETS.browser.departureByteBudget,
})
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
  const runs = await file.getRunsForRange(w.refName, w.start, w.end, runsOptions(gt.CUT_PRESETS.browser.context)).catch(() => undefined)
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
const readRuns = async (w, belowBp, context) => {
  const runs = await file.getRunsForRange(w.refName, w.start, w.end, runsOptions(context))
  const fold = foldThreadRuns(runs, belowBp, { name: 'w' })
  return fold.folded ? { runs, fold, claims: print.plugin(fold.graph, fold.events, region(w), true, undefined), lengths: hoverOf ? printedLengths(runs, belowBp, fold.graph) : [] } : { refusal: fold.reason }
}
const zeroCut = runs => {
  const zero = side => runs.walks[side].kinds.map((k, p) => gt.END_KINDS[k] !== 'beyond' || runs.walks[side].missingBp[p] > 0)
  const lead = zero('before')
  const tail = zero('after')
  return { ...runs, walks: { ...runs.walks, leadBp: runs.walks.leadBp.map((bp, p) => (lead[p] ? 0 : bp)), tailBp: runs.walks.tailBp.map((bp, p) => (tail[p] ? 0 : bp)) } }
}
const abridgedOf = tables => new Set(gt.abridgedWalks(tables).map(a => a.name))
const expanding = names => (names.size > 0 ? { expand: name => names.has(name) || names.has(name.split('#').slice(0, 2).join('#')) } : {})
const readCut = async (w, belowBp, context, expand) => {
  const { graph, kept, fragments, departures } = await file.getCutForRange(w.refName, w.start, w.end, {
    ...gt.CUT_PRESETS.browser,
    context,
    stepBudget: gt.WALK_BUDGETS.stepBudget,
    byteBudget: gt.WALK_BUDGETS.byteBudget,
    links: 'walked',
    keep: gt.walksKept(undefined, w.refName),
    ...expanding(expand),
  })
  const tables = graph.tables(kept, fragments, departures)
  const unfolded = loadGraph(tables, 'w')
  const fold = foldThreads(unfolded, belowBp)
  return fold.folded ? { tables, fold, claims: print.plugin(fold.graph, fold.events, region(w), false, unfolded) } : { tables, refusal: fold.reason }
}
const FOLDED_NODE_LIMIT = 60
const readWebsite = async (w, lit, context, expand) => {
  const { tables } = await file.getGraphForRange(w.refName, w.start, w.end, {
    context,
    byteBudget: gt.WALK_BUDGETS.byteBudget,
    nodeLimit: 30_000,
    placeholderLimit: 500_000,
    contained: true,
    ...expanding(expand),
  })
  const fold = foldThreads(loadGraph(tables, `${w.refName}:${w.start}-${w.end}`), 1000)
  return !fold.folded
    ? { tables, refusal: fold.reason, unprinted: true }
    : fold.graph.nodes.length > FOLDED_NODE_LIMIT
      ? { tables, refusal: `the window folds to ${fold.graph.nodes.length} nodes, over ${FOLDED_NODE_LIMIT}` }
      : { tables, fold, claims: await print.website(fold.graph, { refName: w.refName, start: w.start, end: w.end }, lit) }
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
const countOf = text => Number(/^([\d,]+) haplotypes?$/.exec(text)?.[1]?.replaceAll(',', '') ?? Number.NaN)
// the names a reference node's hover lists, or how many more, held to the
// haplotypes walking its stretch in the other read
const namesHeld = (text, walkers) => {
  const more = /^and ([\d,]+) more haplotypes?$/.exec(text)
  return more ? Number(more[1].replaceAll(',', '')) + 8 === walkers.size : text.split(', ').every(name => walkers.has(name))
}

const compare = (narrow, other, walkers) => {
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
            : !target ? 'noElement' : texts?.some(t => holds(c.text, t)) ? 'same' : texts ? 'differs' : 'absentThere'
    return { c, verdict, matched: exact ? 'el' : near ? 'overlap' : 'none', atEdge, there: texts ?? [] }
  }
}

const tally = { windows: 0, byKind: {}, routes: {}, templates: { seen: 0, unlisted: 0 }, printedLengths: { checked: 0, wrong: 0 } }
const routeTally = route =>
  (tally.routes[route] ??= { read: 0, refused: 0, errors: 0, wideRefused: 0, deepRefused: 0, claims: 0, site: {}, window: {}, cut: {} })
const bump = (table, family, verdict) => {
  const t = (table[family] ??= {})
  t[verdict] = (t[verdict] ?? 0) + 1
}
const examples = new Map()
const unlisted = new Map()
const seen = new Map()
const note = (key, row) => {
  const list = examples.get(key) ?? []
  if (list.length < 6) list.push(row)
  examples.set(key, list)
}
const listStrings = (route, id, claims) => {
  for (const c of claims) {
    const t = template(c.text)
    seen.set(t, (seen.get(t) ?? 0) + 1)
    if (!known.has(t)) {
      const u = unlisted.get(t) ?? { count: 0, example: { route, id, surface: c.surface, part: c.part, text: c.text } }
      u.count++
      unlisted.set(t, u)
    }
  }
}
const familyOf = c => `${c.surface}:${c.part}:${template(c.text)}`
const record = (route, id, read, against, results) => {
  const t = routeTally(route)
  for (const r of results) {
    const family = familyOf(r.c)
    const table = read === 'cut' ? t.cut : r.c.scope === 'window' ? t.window : t.site
    const verdict = r.verdict === 'same' ? 'same' : `${r.verdict}${r.atEdge ? '@edge' : ''}`
    bump(table, `${read}|${family}`, verdict)
    if (r.verdict !== 'same') note(`${route}|${read}|${family}|${verdict}`, { id, against, el: r.c.el, text: r.c.text, there: r.there.slice(0, 3), matched: r.matched })
  }
}

const planted = claims => (plant === 'new-string' && claims.length > 0 ? [...claims, { ...claims[0], part: 'planted', text: 'this haplotype is planted here' }] : claims)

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
  return { w: { refName, start, end, record: row.record }, wide: { refName, start: wideStart, end: wideEnd }, belowBp: row.belowBp, lit: row.lit, kind: row.windowKind }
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
  for (const route of routes) {
    const t = routeTally(route)
    const read = async (win, context, expand) =>
      route === 'runs' ? readRuns(win, belowBp, context) : route === 'cut' ? readCut(win, belowBp, context, expand) : readWebsite(win, lit, context, expand)
    try {
      const started = Date.now()
      const a = await read(w, gt.CUT_PRESETS.browser.context, new Set())
      t.read++
      if (a.refusal) {
        t.refused++
        listStrings(route, id, a.unprinted ? [] : [{ text: a.refusal, surface: 'refusal', part: 'refusal' }])
        put({ kind: 'refused', route, id, reason: a.refusal, printed: !a.unprinted })
      } else {
        const claims = planted(a.claims)
        t.claims += claims.length
        listStrings(route, id, claims)
        const expand = a.tables ? abridgedOf(a.tables) : new Set()
        const [b, d] = [await read(wide, gt.CUT_PRESETS.browser.context, new Set()).catch(e => ({ refusal: errorText(e) })), await read(w, deepContext, expand).catch(e => ({ refusal: errorText(e) }))]
        for (const [name, other, counter] of [['wide', b, 'wideRefused'], ['deep', d, 'deepRefused']]) {
          if (other.refusal) {
            t[counter]++
            put({ kind: `${name}-refused`, route, id, reason: other.refusal })
          } else {
            listStrings(route, id, other.claims)
            record(route, id, name, name === 'wide' ? `${wide.refName}:${wide.start}-${wide.end}` : `context ${deepContext}, ${expand.size} expanded`, compare(claims, other.claims, route === 'runs' && env.HOVER === 'new' ? walkersOf(other.runs) : undefined))
          }
        }
        if (route === 'runs') {
          const c = foldThreadRuns(zeroCut(a.runs), belowBp, { name: 'w' })
          if (c.folded) record(route, id, 'cut', 'own bp past the last reference step at every end but a whole beyond departure set to 0', compare(claims, print.plugin(c.graph, c.events, region(w), true, undefined)))
        }
        if (route === 'runs' && hoverOf) {
          tally.printedLengths.checked++
          tally.printedLengths.wrong += a.lengths.length
          if (a.lengths.length > 0) put({ kind: 'printed-length', id, wrong: a.lengths.slice(0, 5) })
        }
        put({ kind: 'read', route, id, claims: claims.length, ms: Date.now() - started, rss: Math.round(process.memoryUsage().rss / 1e6) })
      }
    } catch (e) {
      const tooLarge = e instanceof gt.RegionTooLargeError
      t[tooLarge ? 'refused' : 'errors']++
      put({ kind: tooLarge ? 'refused' : 'error', route, id, reason: errorText(e).slice(0, 300), printed: false })
    }
  }
}

const failing = (table, edge) =>
  Object.entries(table).flatMap(([family, verdicts]) =>
    Object.entries(verdicts).flatMap(([v, n]) => (v !== 'same' && (edge || !v.endsWith('@edge')) ? [{ family, verdict: v, n }] : [])),
  )
tally.templates.seen = seen.size
tally.templates.unlisted = unlisted.size
for (const [route, t] of Object.entries(tally.routes)) {
  put({ kind: 'route', route, read: t.read, refused: t.refused, errors: t.errors, wideRefused: t.wideRefused, deepRefused: t.deepRefused, claims: t.claims })
  for (const [scope, table] of [['site', t.site], ['window', t.window], ['cut', t.cut]]) {
    for (const [family, verdicts] of Object.entries(table)) put({ kind: 'family', route, scope, family, verdicts })
  }
}
for (const [key, rows] of examples) put({ kind: 'examples', key, rows })
for (const [t, u] of unlisted) put({ kind: 'unlisted', template: t, ...u })
writeFileSync(`${outFile}.templates`, [...seen.entries()].sort().map(([t, n]) => `${t}\t${n}`).join('\n') + '\n')
const expected = readExpected()
const unexpected = (route, table) =>
  failing(table, true).filter(({ family, verdict }) => !expectation(expected, { route, read: family.split('|')[0], claim: claimOf(family) }, !verdict.endsWith('@edge')))
const siteFailures = Object.entries(tally.routes).flatMap(([route, t]) => unexpected(route, t.site))
const cutFailures = Object.entries(tally.routes).flatMap(([route, t]) => unexpected(route, t.cut))
const summary = {
  ...tally,
  routes: Object.fromEntries(Object.entries(tally.routes).map(([r, t]) => [r, { read: t.read, refused: t.refused, errors: t.errors, wideRefused: t.wideRefused, deepRefused: t.deepRefused, claims: t.claims, siteFailing: failing(t.site, true).reduce((s, f) => s + f.n, 0), cutFailing: failing(t.cut, true).reduce((s, f) => s + f.n, 0), windowDiffering: failing(t.window, true).reduce((s, f) => s + f.n, 0) }])),
}
put({ kind: 'tally', ...summary })
console.log(JSON.stringify(summary, null, 1))
const checked = Object.values(tally.routes).some(t => t.claims > 0)
const failed = siteFailures.length + cutFailures.length + unlisted.size + tally.printedLengths.wrong > 0
console.log(failed ? `FAIL: ${siteFailures.reduce((s, f) => s + f.n, 0)} site claims no row of expected-red.tsv covers differ in a wider or deeper read, ${cutFailures.reduce((s, f) => s + f.n, 0)} claims state the read's own cut, ${unlisted.size} templates unlisted, ${tally.printedLengths.wrong} printed lengths not their alleles' range` : checked ? 'PASS' : 'NOTHING CHECKED')
process.exit(failed ? 1 : checked ? 0 : 2)

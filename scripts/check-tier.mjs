#!/usr/bin/env node
// Cuts a coarse tier the way the graph track does, through the published
// reader and core, and fails when a cut draws something false:
//
// - outside: a node off the reference whose component meets the window's
//   reference sequence only before the cut, or only after it
// - detached: a drawn piece, its nodes joined by the drawn links, that holds
//   no node of the window's reference inside the cut: an allele drawn apart
//   from the reference, or reference nodes past the cut joined to nothing
//   that is in it
// - split: two drawn reference nodes that abut on the sequence, anywhere in
//   the drawing, with no drawn link between them, where the source graph's
//   reference runs on from one to the other
//
// Where a component meets the reference is read from the whole tier file,
// row by row, by this script: each link from a node off the reference to a
// reference node meets it at that node's end the link leaves or enters. The
// source graph gives the reference sequences, their lengths and their
// runs: an rGFA's SR:i:0 segments, merged where they abut, or the W and P
// lines of the reference sample, each a run of its own. The windows are
// fixed by the source: tiles of 2, 5 and 20 Mb over every reference sequence of 2 Mb or more, and whole-sequence cuts of the
// longest and the shortest of those and of each one --whole names. Each
// window's kept nodes, the bytes of the rows the reader took and the cut's
// time go to --out, and a whole-sequence cut's to stdout too.
//
// Each window [s, e) is cut as jbrowse-plugin-graphgenomeviewer 13.20.0
// does at 1388 px: the snapped wide cut (host.ts snappedCut, HOLD_TIMES 2),
// @gmod/gfa-tabix's getGraphForRange with hops 1, bandage-core's loadGraph,
// then foldedCut below FOLD_PX px of the snapped level, with columnPick's
// pick of the largest site in each column.
//
// Usage: check-tier.mjs <tier.graph.bed.gz> <source.gfa[.gz]> [--reference NAME]
//          [--sizes 2000000,5000000,20000000] [--whole chr7,chr8] [--out windows.jsonl]
// Run it through check-tier.sh, which installs the published packages.
// Exits 1 when any window has a fault, 2 on a usage or input error.
import { spawn } from 'node:child_process'
import { createReadStream, createWriteStream, existsSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { createGunzip } from 'node:zlib'
import { TabixIndexedFile } from '@gmod/tabix'
import { GfaTabixFile } from '@gmod/gfa-tabix'
import { loadGraph } from '@jbrowse/bandage-core/pipeline'
import { columnPick, foldedCut, FOLD_PX } from '@jbrowse/bandage-core/foldedCut'

const WIDTH = 1388

function usage(message) {
  console.error(`check-tier: ${message}`)
  console.error('usage: check-tier.mjs <tier.graph.bed.gz> <source.gfa[.gz]> [--reference NAME] [--sizes a,b,c] [--whole a,b] [--out windows.jsonl]')
  process.exit(2)
}

const args = process.argv.slice(2)
const option = name => {
  const i = args.indexOf(name)
  if (i < 0) return undefined
  const [, value] = args.splice(i, 2)
  if (value === undefined) usage(`${name} needs a value`)
  return value
}
const reference = option('--reference')
const sizes = (option('--sizes') ?? '2000000,5000000,20000000').split(',').map(Number)
const outPath = option('--out')
const wholeNames = (option('--whole') ?? '').split(',').filter(Boolean)
if (args.length !== 2) usage('give a tier and its source graph')
const [tierPath, sourcePath] = args
for (const path of [tierPath, sourcePath]) if (!existsSync(path)) usage(`no file ${path}`)

async function* lines(path) {
  let input = createReadStream(path)
  const head = await new Promise((resolve, reject) => {
    const probe = createReadStream(path, { start: 0, end: 1 })
    const parts = []
    probe.on('data', d => parts.push(d)).on('end', () => resolve(Buffer.concat(parts))).on('error', reject)
  })
  if (head[0] === 0x1f && head[1] === 0x8b) input = input.pipe(createGunzip())
  yield* createInterface({ input, crlfDelay: Infinity })
}

// The source's reference: for each sequence, its runs [start, end), from
// which its length and its breaks follow. awk cuts the lines down to the
// columns needed before Node sees them: with --reference, the reference's W
// lines, or failing those its P lines and the lengths of their segments; with
// none, the SR:i:0 segments' tags.
async function awkLines(path, program, each) {
  const child = spawn('sh', ['-c', 'gzip -dcf -- "$1" | awk -F "\\t" -v OFS="\\t" "$2"', 'sh', path, program], {
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  for await (const line of createInterface({ input: child.stdout, crlfDelay: Infinity })) each(line.split('\t'))
  const code = await new Promise(resolve => child.on('close', resolve))
  if (code !== 0) usage(`reading ${path} failed (exit ${code})`)
}

const TAGS = `ln = length($3); sn = ""; so = ""; sr = ""
  for (i = 4; i <= NF; i++) {
    if ($i ~ /^LN:i:/) ln = substr($i, 6)
    else if ($i ~ /^SN:Z:/) sn = substr($i, 6)
    else if ($i ~ /^SO:i:/) so = substr($i, 6)
    else if ($i ~ /^SR:i:/) sr = substr($i, 6)
  }`

async function sourceReference(path) {
  const stretches = new Map()
  const add = (name, start, end) => {
    if (!stretches.has(name)) stretches.set(name, [])
    stretches.get(name).push([start, end])
  }
  if (reference === undefined) {
    await awkLines(path, `$1 == "S" { ${TAGS}; if (sr == "0" && sn != "") print sn, so, ln }`, c =>
      add(c[0], +c[1], +c[1] + +c[2]),
    )
    if (!stretches.size) usage(`${path} has no SR:i:0 segments; name the reference with --reference`)
  } else {
    const named = name => name === reference || name.startsWith(`${reference}#`)
    await awkLines(path, '$1 == "W" { print $2 "#" $3 "#" $4, $5, $6 }', c => {
      if (named(c[0])) add(c[0], +c[1], +c[2])
    })
    if (!stretches.size) {
      const paths = []
      const needed = new Set()
      await awkLines(path, '$1 == "P" { print $2, $3 }', c => {
        if (!named(c[0])) return
        paths.push(c)
        for (const step of c[1].split(',')) needed.add(step.slice(0, -1))
      })
      const lengths = new Map()
      await awkLines(path, `$1 == "S" { ${TAGS}; print $2, ln }`, c => {
        if (needed.has(c[0])) lengths.set(c[0], +c[1])
      })
      for (const [name, steps] of paths) {
        const range = /^(.*):(\d+)-(\d+)$/.exec(name)
        const start = range ? +range[2] : 0
        let bp = 0
        for (const step of steps.split(',')) bp += lengths.get(step.slice(0, -1)) ?? 0
        add(range ? range[1] : name, start, start + bp)
      }
    }
    if (!stretches.size) usage(`no W or P line of ${path} names ${reference}`)
  }
  // An rGFA's reference segments abut along a run; two W or P lines that
  // abut are two runs, since nothing in the graph joins them.
  const joins = reference === undefined ? (s, end) => s <= end : (s, end) => s < end
  const merged = new Map()
  for (const [name, list] of stretches) {
    list.sort((a, b) => a[0] - b[0])
    const out = []
    for (const [s, e] of list) {
      if (out.length && joins(s, out.at(-1)[1])) out.at(-1)[1] = Math.max(out.at(-1)[1], e)
      else out.push([s, e])
    }
    merged.set(name, out)
  }
  return merged
}

// The whole tier, parsed by column: each node's own coordinate and rank, each
// link once, and the points where each component off the reference meets a
// reference node.
async function readTier(path) {
  const nodes = new Map()
  const links = new Map()
  let anchored = false
  for await (const line of lines(path)) {
    if (!line) continue
    if (line[0] === '#') {
      anchored ||= line.includes('layout:Z:anchored')
      continue
    }
    const c = line.split('\t')
    if (c[3] === 'N') {
      if (!nodes.has(c[4])) {
        nodes.set(
          c[4],
          anchored
            ? { rank: +c[5], ref: c[6], start: +c[7], end: +c[8] }
            : { rank: +c[5], ref: c[0], start: +c[1], end: +c[2] },
        )
      }
    } else if (c[3] === 'L') {
      const key = `${c[4]} ${c[5]}`
      if (!links.has(key)) {
        links.set(key, { a: c[4].slice(0, -1), as: c[4].at(-1), b: c[5].slice(0, -1), bs: c[5].at(-1) })
      }
    }
  }
  const parent = new Map()
  const find = x => {
    let r = x
    while (parent.get(r) !== r) r = parent.get(r)
    while (parent.get(x) !== r) {
      const up = parent.get(x)
      parent.set(x, r)
      x = up
    }
    return r
  }
  for (const [id, n] of nodes) if (n.rank > 0) parent.set(id, id)
  const pairs = [...links.values()].filter(l => nodes.has(l.a) && nodes.has(l.b))
  for (const l of pairs) {
    if (nodes.get(l.a).rank > 0 && nodes.get(l.b).rank > 0) parent.set(find(l.a), find(l.b))
  }
  const points = new Map()
  const meet = (allele, ref, at) => {
    const root = find(allele)
    if (!points.has(root)) points.set(root, [])
    points.get(root).push([ref, at])
  }
  for (const l of pairs) {
    const [A, B] = [nodes.get(l.a), nodes.get(l.b)]
    // a link leaves its source from the end its strand says, and enters its
    // target at the start, or the end when reversed
    if (A.rank > 0 && B.rank === 0) meet(l.a, B.ref, l.bs === '+' ? B.start : B.end)
    if (B.rank > 0 && A.rank === 0) meet(l.b, A.ref, l.as === '+' ? A.end : A.start)
  }
  return { nodes, pointsOf: id => (nodes.get(id)?.rank > 0 ? (points.get(find(id)) ?? []) : []) }
}

// the bytes of the rows the reader took for the cut in hand
const read = { bytes: 0 }
function openTabix(path) {
  const csi = existsSync(`${path}.csi`)
  const file = new TabixIndexedFile(csi ? { path, csiPath: `${path}.csi` } : { path, tbiPath: `${path}.tbi` })
  return {
    getLines: async (ref, s, e, o = {}) => {
      const lines = await file.getLines(ref, s, e, {
        ...o,
        lineCallback: (line, offset) => {
          read.bytes += line.length + 1
          o.lineCallback?.(line, offset)
        },
      })
      return lines
    },
    getHeaderLines: async () => (await file.getHeader()).split('\n').filter(Boolean),
    getReferenceSequenceNames: o => file.getReferenceSequenceNames(o),
  }
}

const snapLevel = span => 2 ** (Math.ceil(Math.log2(span) * 2 - 1e-9) / 2)
function cutOf(s, e, length) {
  const level = snapLevel(e - s) * 2
  const centre = Math.round((s + e) / level) * (level / 2)
  return {
    start: Math.max(0, Math.round(centre - 0.75 * level)),
    end: Math.min(length, Math.round(centre + 0.75 * level)),
  }
}

// A node's span on its own sequence, before the cut clipped it.
const span = n => {
  const start = n.unclipped?.start ?? n.stable?.start
  return { start, end: start + (n.unclipped?.length ?? n.length) }
}

function judge(graph, ref, tier, runs, cut) {
  const onRef = n => n.stable?.rank === 0 && n.stable.refName === ref
  const ids = new Set(graph.nodes.map(n => n.id))
  const parent = new Map(graph.nodes.map(n => [n.id, n.id]))
  const find = x => {
    while (parent.get(x) !== x) x = parent.get(x)
    return x
  }
  for (const edge of graph.edges) {
    if (ids.has(edge.from) && ids.has(edge.to)) parent.set(find(edge.from), find(edge.to))
  }
  const faults = { outside: [], detached: [], split: [] }
  for (const n of graph.nodes) {
    if (onRef(n) || tier.nodes.get(n.name)?.rank === 0) continue
    const at = tier.pointsOf(n.name).filter(p => p[0] === ref).map(p => p[1])
    if (at.length && (at.every(p => p < cut.start) || at.every(p => p > cut.end))) {
      faults.outside.push([n.name, n.length, at.reduce((x, p) => Math.min(x, p)), at.reduce((x, p) => Math.max(x, p))])
    }
  }
  const backbone = graph.nodes.filter(onRef)
  // the drawn pieces, each with its nodes and its reference nodes
  const pieces = new Map()
  for (const n of graph.nodes) {
    const root = find(n.id)
    if (!pieces.has(root)) pieces.set(root, { names: [], ref: [], inCut: false })
    const piece = pieces.get(root)
    piece.names.push(n.name)
    if (onRef(n)) {
      const { start, end } = span(n)
      piece.ref.push([start, end])
      piece.inCut ||= start < cut.end && end > cut.start
    }
  }
  for (const { names, ref: at, inCut } of pieces.values()) {
    if (inCut) continue
    const extent = at.length
      ? at.reduce((x, p) => [Math.min(x[0], p[0]), Math.max(x[1], p[1])], [Infinity, -Infinity])
      : null
    faults.detached.push([names.length, at.length, extent, names.slice(0, 5)])
  }
  // abutting reference nodes with no drawn link between them, wherever they
  // are drawn, save across the end of one of the source's runs
  const linked = new Set()
  const refIds = new Set(backbone.map(n => n.id))
  for (const edge of graph.edges) {
    if (refIds.has(edge.from) && refIds.has(edge.to)) linked.add(`${edge.from} ${edge.to}`).add(`${edge.to} ${edge.from}`)
  }
  const runEnds = new Set(runs.map(r => r[1]))
  const byStart = new Map()
  for (const n of backbone) {
    const at = span(n).start
    if (!byStart.has(at)) byStart.set(at, [])
    byStart.get(at).push(n)
  }
  for (const a of backbone) {
    const at = span(a).end
    if (runEnds.has(at)) continue
    for (const b of byStart.get(at) ?? []) {
      if (b !== a && !linked.has(`${a.id} ${b.id}`)) faults.split.push([a.name, b.name, at])
    }
  }
  const drawn = { refNodes: backbone.length, pieces: pieces.size }
  return { faults, drawn }
}

const [source, tier] = await Promise.all([sourceReference(sourcePath), readTier(tierPath)])
const tabix = openTabix(tierPath)
const tierSequences = new Set((await tabix.getReferenceSequenceNames()) ?? [])
const tierEnd = new Map()
for (const n of tier.nodes.values()) {
  if (n.rank === 0) tierEnd.set(n.ref, Math.max(tierEnd.get(n.ref) ?? 0, n.end))
}
let mismatch = 0
for (const [name, end] of tierEnd) {
  const stretches = source.get(name)
  if (!stretches || end > stretches.at(-1)[1]) {
    console.error(`check-tier: the tier's reference ${name} runs to ${end}, past the source's ${stretches ? stretches.at(-1)[1] : 'nothing'}`)
    mismatch++
  }
}
if (mismatch) process.exit(2)

// The windows: tiles of each size over every reference sequence of 2 Mb or
// more, then whole-sequence cuts of the longest and the shortest of those and
// of each sequence --whole names, as a view of the whole chromosome cuts it.
const sequences = [...source]
  .filter(([ref, stretches]) => stretches.at(-1)[1] >= 2e6 && tierSequences.has(ref))
  .sort((a, b) => (a[0] < b[0] ? -1 : 1))
const windows = []
for (const [ref, stretches] of sequences) {
  const length = stretches.at(-1)[1]
  for (const size of sizes) {
    for (let s = 0; s + size <= length; s += size) windows.push({ ref, s, e: s + size })
  }
}
const bySize = [...sequences].sort((a, b) => b[1].at(-1)[1] - a[1].at(-1)[1] || (a[0] < b[0] ? -1 : 1))
const whole = new Set([bySize[0]?.[0], bySize.at(-1)?.[0]].filter(Boolean))
for (const name of wholeNames) {
  const found = sequences.find(([ref]) => ref === name || ref.endsWith(`#${name}`))
  if (!found) usage(`--whole ${name} names no reference sequence of 2 Mb or more in the tier`)
  whole.add(found[0])
}
for (const ref of whole) windows.push({ ref, s: 0, e: source.get(ref).at(-1)[1], whole: true })

const out = outPath ? createWriteStream(outPath) : null
const totals = { windows: 0, faulty: 0, outside: 0, detached: 0, split: 0 }
const shown = { outside: 0, detached: 0, split: 0 }
for (const { ref, s, e, whole: isWhole } of windows) {
  const stretches = source.get(ref)
  const length = stretches.at(-1)[1]
  const size = e - s
  const cut = cutOf(s, e, length)
  const below = Math.round((FOLD_PX * (size / WIDTH) * snapLevel(size)) / size)
  read.bytes = 0
  const started = performance.now()
  const text = await new GfaTabixFile({ graph: tabix }).getGraphForRange(ref, cut.start, cut.end, { hops: 1 })
  const graph = foldedCut(loadGraph(text, 'w', {}), below, { region: cut, pick: columnPick(below) }).graph
  const ms = Math.round(performance.now() - started)
  const { faults, drawn } = judge(graph, ref, tier, stretches, cut)
  totals.windows++
  const counts = Object.fromEntries(Object.entries(faults).map(([k, v]) => [k, v.length]))
  if (counts.outside + counts.detached + counts.split) totals.faulty++
  for (const kind of Object.keys(shown)) {
    totals[kind] += counts[kind]
    if (counts[kind] && (shown[kind] < 3 || isWhole)) {
      shown[kind]++
      console.log(`${kind}\t${ref}:${s + 1}-${e}\t${JSON.stringify(faults[kind].slice(0, 3))}`)
    }
  }
  if (isWhole) {
    console.log(
      `whole\t${ref}\t${length} bp\t${graph.nodes.length} nodes\t${read.bytes} bytes\t${ms} ms\t` +
        `${drawn.pieces} pieces\t${counts.outside} outside, ${counts.detached} detached, ${counts.split} splits`,
    )
  }
  const row = { ref, s, e, whole: !!isWhole, cut: [cut.start, cut.end], below, nodes: graph.nodes.length, ...drawn, bytes: read.bytes, ms }
  out?.write(`${JSON.stringify({ ...row, ...faults })}\n`)
}
if (out) await new Promise((resolve, reject) => out.on('error', reject).end(resolve))
console.log(
  `${totals.faulty} of ${totals.windows} windows fail: ${totals.outside} outside alleles, ` +
    `${totals.detached} pieces with no reference in the cut, ${totals.split} unjoined abutting reference nodes`,
)
process.exit(totals.faulty ? 1 : 0)

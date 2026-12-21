// EVENTS_FILE=<events file> node genomewide.mjs <out dir>: every whole-chromosome view and every 10 Mb view of GRCh38's primary
// chromosomes on the hosted HPRC fold10000 tier, cut and folded as the plugin's LinearGraphDisplay cuts a coarse
// tier (snapped cut at twice the view, FOLD_PX of the view), with core2's withWalkEvents drawing the events
// file's marks at a 1388 px track. Writes <out>/{whole,10mb}.tsv (one line per view: view, cut, marks, nodes,
// links) and <out>/{whole,10mb}-rows.tsv (the drawn rows, as markcheck.py reads them)
import fs from 'node:fs'
import zlib from 'node:zlib'
const CORE = '/home/cdiesh/claude-scratch/events-marks/core3/dist'
const GT = '/home/cdiesh/claude-scratch/chr15-fragments/gt/node_modules/@gmod'
const TIER = '/home/cdiesh/claude-scratch/chr15-fragments/data/hprc-v2.1-mc-grch38.fold10000.graph.bed.gz'
const EVENTS = process.env.EVENTS_FILE ?? '/home/cdiesh/work/events-reader-1218/hosted/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz.events.gz'
const WIDTH = 1388
const FOLD_PX = 10
const { loadGraph } = await import(`${CORE}/pipeline.js`)
const { foldedCut } = await import(`${CORE}/foldedCut.js`)
const { withWalkEvents, walkEventBoundBp } = await import(`${CORE}/walkEvents.js`)
const { GfaTabixFile } = await import(`${GT}/gfa-tabix/esm/index.js`)
const { TabixIndexedFile } = await import(`${GT}/tabix/esm/index.js`)
const out = process.argv[2]
fs.mkdirSync(out, { recursive: true })
const tier = new GfaTabixFile({ graph: new TabixIndexedFile({ path: TIER, tbiPath: `${TIER}.tbi` }) })

const lengths = new Map()
const perSeq = new Map()
const text = zlib.gunzipSync(fs.readFileSync(EVENTS)).toString('utf8')
for (const line of text.split('\n')) {
  if (!line) continue
  const f = line.split('\t')
  if (f[0] === '#unit') { lengths.set(f[1], Number(f[3])); continue }
  if (line[0] === '#') continue
  const seq = perSeq.get(f[0]) ?? { cover: [], events: [] }
  perSeq.set(f[0], seq)
  if (f[3] === 'cover') {
    seq.cover.push({ start: Number(f[1]), end: Number(f[2]), haps: f[4] === '.' ? [] : f[4].split(',').map(Number) })
  } else if (f[3] === 'event') {
    const haps = [], times = []
    for (const h of f[10].split(',')) { const [i, k] = h.split('*'); haps.push(Number(i)); times.push(Number(k ?? 1)) }
    seq.events.push({ leavePos: Number(f[4]), leaveStrand: f[5], rejoinPos: Number(f[6]), rejoinStrand: f[7], ownBp: Number(f[8]), missingBp: Number(f[9]), haps, times })
  }
}
const snapLevel = span => 2 ** (Math.ceil(Math.log2(span) * 2 - 1e-9) / 2)
function snappedCut(start, end, len) {
  const level = snapLevel(end - start) * 2
  const centre = Math.round((start + end) / level) * (level / 2)
  return { start: Math.max(0, Math.round(centre - 0.75 * level)), end: Math.min(len, Math.round(centre + 0.75 * level)) }
}
const CHROMS = [...Array.from({ length: 22 }, (_, i) => `chr${i + 1}`), 'chrX', 'chrY']
const hapsText = row => row.haps.map((h, i) => ((row.times?.[i] ?? 1) > 1 ? `${h}*${row.times[i]}` : `${h}`)).join(',')

async function view(kind, chrom, start, end) {
  const seq = `GRCh38#0#${chrom}`
  const len = lengths.get(seq)
  const bpPerPx = (end - start) / WIDTH
  const cut = snappedCut(start, end, len)
  const fold = Math.round(FOLD_PX * ((bpPerPx * snapLevel(end - start)) / (end - start)))
  const gfa = await tier.getGraphForRange(seq, cut.start, cut.end, { hops: 1 })
  const region = { refName: chrom, start: cut.start, end: cut.end }
  const graph = foldedCut(loadGraph(gfa, `${chrom}:${cut.start}-${cut.end}`), fold, { region }).graph
  const all = perSeq.get(seq) ?? { cover: [], events: [] }
  const events = {
    refName: seq,
    events: all.events.filter(e => e.leavePos >= cut.start && e.rejoinPos <= cut.end),
    cover: all.cover.filter(c => c.start < cut.end && c.end > cut.start),
    holes: [],
  }
  const marked = withWalkEvents(graph, events, { boundBp: walkEventBoundBp(bpPerPx), snapBp: bpPerPx, start: cut.start, end: cut.end })
  const marks = new Map()
  for (const n of marked.nodes) if (n.walkEvent) marks.set(`${n.walkEvent.leavePos}-${n.walkEvent.rejoinPos}-node`, n.walkEvent)
  for (const e of marked.edges) if (e.walkEvent) marks.set(`${e.walkEvent.leavePos}-${e.walkEvent.rejoinPos}-${e.walkEvent.kind}`, e.walkEvent)
  const loc = `${chrom}:${start + 1}-${end}`
  const rows = [...marks.values()].flatMap(m => m.rows.map(r => [loc, seq, r.leavePos, r.leaveStrand, r.rejoinPos, r.rejoinStrand, r.ownBp, r.missingBp, hapsText(r)].join('\t')))
  const inView = [...marks.values()].filter(m => m.rejoinPos >= start && m.leavePos <= end).length
  return { line: [loc, `${cut.start}-${cut.end}`, fold, walkEventBoundBp(bpPerPx), marks.size, inView, graph.nodes.length, [...marks.values()].map(m => `${m.leavePos}-${m.rejoinPos}:${m.kind}:${m.haplotypes}`).join(' ')].join('\t'), rows }
}

for (const kind of ['whole', '10mb']) {
  const lines = ['#view\tcut\tfoldBp\tboundBp\tmarks\tmarksInView\tnodes\tmarks(leave-rejoin:kind:haplotypes)']
  const rows = []
  for (const chrom of CHROMS) {
    const len = lengths.get(`GRCh38#0#${chrom}`)
    const windows = kind === 'whole' ? [[0, len]] : Array.from({ length: Math.ceil(len / 1e7) }, (_, k) => [Math.min(k * 1e7, len - 1e7), Math.min((k + 1) * 1e7, len)])
    for (const [s, e] of windows) {
      const r = await view(kind, chrom, s, e)
      lines.push(r.line)
      rows.push(...r.rows)
    }
    console.error(kind, chrom, 'done')
  }
  fs.writeFileSync(`${out}/${kind}.tsv`, lines.join('\n') + '\n')
  fs.writeFileSync(`${out}/${kind}-rows.tsv`, [...new Set(rows)].join('\n') + (rows.length ? '\n' : ''))
}

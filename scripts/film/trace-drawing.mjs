// What the released reader and drawing libraries make of RHD, as the shapes the film moves.
//
//   node trace-drawing.mjs <out.json>
import { writeFileSync } from 'node:fs'

import { WalkFile } from '@gmod/gfa-tabix'
import { foldedCut, laidOutGraph, loadGraph } from '@jbrowse/bandage-core'

import { DELETION, PEOPLE, WALKS, WIDE, WINDOW } from './locus.mjs'

const FOLD_BP = 500
const file = new WalkFile({ walksUrl: WALKS })
const { chrom, start, end } = WINDOW
const haplotype = name => name.split('#').slice(0, 2).join('#')
const xy = p => (Array.isArray(p) ? p : [p.x, p.y])
const round = v => Math.round(v * 10) / 10

const [every, wide, six] = await Promise.all([
  file.getCutForRange(chrom, start, end),
  file.getCutForRange(chrom, WIDE.start, WIDE.end),
  file.getGraphForRange(chrom, start, end, { haplotypes: PEOPLE }),
])
const tables = every.tables()

// a cut as Bandage's engine lays it out: each piece's ends there, its length, and where it lies on the ruler
async function placed(cut) {
  const loose = await laidOutGraph(cut.tables(), 'cut', { layout: { mode: 'force', engine: 'fmmm' } })
  const at = loose.layout.nodePositions
  const pointsOf = id => (at instanceof Map ? at.get(id) : at[id])
  const onRef = new Map()
  const reference = cut.fragments.find(f => f.name.startsWith('GRCh38#0#'))
  reference.ids.forEach((id, i) => onRef.set(String(id), reference.refStarts[i]))
  // a piece off the reference is placed at the stretch its detour spans, as the index files it
  const spanOf = new Map()
  for (const f of cut.fragments) {
    let last
    let own = []
    const steps = f.ids.length
    for (let i = 0; i < steps; i++) {
      const id = String(f.ids[i])
      if (onRef.has(id)) {
        if (last !== undefined) {
          for (const o of own) if (!spanOf.has(o)) spanOf.set(o, [last, onRef.get(id)])
        }
        last = onRef.get(id)
        own = []
      } else {
        own.push(id)
      }
    }
  }
  return loose.graph.nodes.flatMap(n => {
    const p = pointsOf(n.id)
    if (!p?.length) return []
    const name = String(n.name ?? n.id).replace(/[+-]$/, '')
    const a = xy(p[0])
    const b = xy(p.at(-1))
    const ref = onRef.get(name)
    const span = spanOf.get(name)
    if (ref === undefined && !span) return []
    return [
      [
        round(a[0]),
        round(a[1]),
        round(b[0]),
        round(b[1]),
        n.length,
        ref ?? -1,
        ...(ref === undefined ? span : []),
      ],
    ]
  })
}

// every place anyone differs: where they leave, where they rejoin, their own bp, how many do
const sites = new Map()
const perHaplotype = new Map()
for (const d of every.departures) {
  const [a, b] = [Math.min(d.leavePos, d.rejoinPos), Math.max(d.leavePos, d.rejoinPos)]
  const key = `${a} ${b} ${d.ownBp}`
  if (!sites.has(key)) sites.set(key, new Set())
  sites.get(key).add(haplotype(d.name))
  if (!perHaplotype.has(haplotype(d.name))) perHaplotype.set(haplotype(d.name), [])
  perHaplotype.get(haplotype(d.name)).push([a, b, d.ownBp])
}
const siteRows = [...sites]
  .map(([key, set]) => [...key.split(' ').map(Number), set.size])
  .sort((a, b) => a[0] - b[0])
const size = ([a, b, own]) => Math.max(b - a, own)

const rows = [...new Set(every.fragments.map(f => haplotype(f.name)))]
  .filter(h => h !== 'GRCh38#0')
  .map(name => {
    const covers = every.fragments
      .filter(f => haplotype(f.name) === name)
      .map(f => {
        const on = f.refStarts.filter(p => !Number.isNaN(p))
        return [Math.min(...on), Math.max(...on)]
      })
    const own = perHaplotype.get(name) ?? []
    return {
      name,
      covers,
      lacks: own.some(([a, b]) => a === DELETION.start && b === DELETION.end),
      marks: own.filter(d => size(d) < 10_000).map(d => d[0]),
    }
  })

// the pieces the viewer draws for the three people once it has folded, in its two layouts
const spec = engine => ({
  width: 1600,
  height: 640,
  layout: { mode: 'force', engine },
  transform: [{ type: 'fold', threshold: FOLD_BP }],
})
const [straight, bent] = [
  await laidOutGraph(six.tables, 'cut', spec('stress')),
  await laidOutGraph(six.tables, 'cut', spec('fmmm')),
]
const shape = ({ graph, layout }) => ({
  nodes: graph.nodes.map(n => {
    const p =
      layout.nodePositions instanceof Map ? layout.nodePositions.get(n.id) : layout.nodePositions[n.id]
    return { id: n.id, bp: n.length, start: n.stable?.start, points: p.map(q => xy(q).map(round)) }
  }),
  routes: layout.deletionRoutes instanceof Map ? [...layout.deletionRoutes] : layout.deletionRoutes,
})
const parsed = loadGraph(tables, 'cut')
const counts = Object.fromEntries(
  [50, FOLD_BP].map(bp => [bp, foldedCut(parsed, bp, { region: { start, end } }).graph.nodes.length]),
)
// what the viewer keeps of all the haplotypes at that fold, as it lists it. The wider cut holds both ends of
// the inversion that the window's edge crosses, so the changes are its, those that reach into the window
const kept = foldedCut(loadGraph(wide.tables(), 'cut'), FOLD_BP, {
  region: { start: WIDE.start, end: WIDE.end },
})
const bpOf = new Map(kept.graph.nodes.map(n => [String(n.id), n.length]))
const events = kept.threadEvents
  .filter(e => e.refStart < end && e.refEnd > start)
  .map(e => ({
    kind: e.kind,
    start: e.refStart,
    end: e.refEnd,
    own: e.nodeIds.reduce((sum, id) => sum + (bpOf.get(String(id)) ?? 0), 0),
    haplotypes: e.haplotypes,
  }))
const small = siteRows.filter(s => size(s) <= 2).length
const result = {
  pieceCount: parsed.nodes.length,
  counts,
  foldBp: FOLD_BP,
  events,
  shareOfSitesUpTo2bp: small / siteRows.length,
  pieces: await placed(wide),
  sites: siteRows,
  rows,
  straight: shape(straight),
  bent: shape(bent),
}
writeFileSync(process.argv[2], JSON.stringify(result))
console.log(events)
console.log({
  pieceCount: result.pieceCount,
  counts,
  pieces: result.pieces.length,
  sites: siteRows.length,
  small,
  rows: rows.length,
  lacks: rows.filter(r => r.lacks).length,
})
console.log(
  'routes',
  JSON.stringify(result.straight.routes).slice(0, 500),
  JSON.stringify(result.bent.routes).slice(0, 500),
)
console.log(
  PEOPLE.map(p =>
    rows
      .filter(r => r.name === p || r.name.startsWith(`${p}#`))
      .map(r => `${r.name} lacks=${r.lacks} covers=${JSON.stringify(r.covers)} marks=${r.marks.length}`),
  )
    .flat()
    .join('\n'),
)

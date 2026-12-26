// What the second film shows besides the copies: a gap, a break, and which way chromosomes run through two inversions.
//
//   node trace-claims.mjs <out.json>
import { writeFileSync } from 'node:fs'

import { WalkFile } from '@gmod/gfa-tabix'

import { BREAK, GAP, TURNS, WALKS } from './locus.mjs'

const human = new WalkFile({ walksUrl: WALKS })
const mouse = new WalkFile({ walksUrl: BREAK.walks })
const haplotype = name => name.split('#').slice(0, 2).join('#')
const pick = d => ({ name: d.name, leave: d.leavePos, rejoin: d.rejoinPos, own: d.ownBp, missing: d.missingBp, n: d.nBp ?? 0 })
const jump = (cut, { start, end, name }) =>
  cut.departures.map(pick).find(d => d.name.startsWith(name) && Math.min(d.leave, d.rejoin) === start && Math.max(d.leave, d.rejoin) === end)

const [gapCut, breakCut, globin, ...turnCuts] = await Promise.all([
  human.getCutForRange(GAP.chrom, GAP.start - 50_000, GAP.start + 50_000, { haplotypes: [GAP.name] }),
  mouse.getCutForRange(BREAK.chrom, BREAK.start - 50_000, BREAK.start + 50_000),
  human.getCutForRange('chr11', 5_240_000, 5_264_000),
  ...TURNS.map(t => human.getCutForRange(t.chrom, t.from, t.to)),
])
// each chromosome's direction before, inside and after: the share of its bases there that run against the reference
const turns = TURNS.map((t, i) => {
  const cut = turnCuts[i]
  const zones = [[t.from, t.start], [t.start, t.end], [t.end, t.to]]
  const by = new Map()
  for (const f of cut.fragments) {
    const h = haplotype(f.name)
    if (h === 'GRCh38#0') continue
    const v = by.get(h) ?? by.set(h, zones.map(() => [0, 0])).get(h)
    f.ids.forEach((id, k) => {
      const p = f.refStarts[k]
      const z = zones.findIndex(([a, b]) => p >= a && p < b)
      if (z >= 0) v[z][f.against[k] ? 1 : 0] += cut.graph.nodes.get(id)?.length ?? 1
    })
  }
  return { ...t, chromosomes: [...by].map(([name, v]) => ({ name, back: v.map(([f, b]) => (f + b ? +(b / (f + b)).toFixed(3) : null)) })) }
})
// where each chromosome that jumps a globin copy sets down its own
const [a, b] = [5_249_062, 5_253_982]
const near = new Map()
for (const d of globin.departures) (near.get(d.name) ?? near.set(d.name, []).get(d.name)).push(pick(d))
const beside = [...near.values()].flatMap(ds => {
  if (!ds.some(d => d.leave === a && d.rejoin === b)) return []
  const own = ds.find(d => d.own > 3000 && d.leave >= b && d.leave < b + 2000)
  return [own ? { name: own.name, after: own.leave - b, own: own.own } : { name: ds[0].name }]
})
const result = { gap: { ...GAP, ...jump(gapCut, GAP) }, break: { ...BREAK, ...jump(breakCut, BREAK) }, turns, beside }
writeFileSync(process.argv[2], JSON.stringify(result))
const tally = v => v.reduce((t, x) => ({ ...t, [x]: (t[x] ?? 0) + 1 }), {})
console.log(result.gap, result.break)
for (const t of turns) console.log(t.name, t.chromosomes.length, 'before/inside/after backwards:', [0, 1, 2].map(z => t.chromosomes.filter(c => c.back[z] > 0.5).length), 'mixed inside', t.chromosomes.filter(c => c.back[1] > 0.1 && c.back[1] < 0.9).length)
console.log('beside', beside.length, tally(beside.map(x => (x.own ? `${x.after} on` : 'nothing'))), tally(beside.map(x => x.own ?? 0)))

// node real.mjs region ... ; T=1000, APART 50. H, NS, T by env
import { CUT_PRESETS, WalkFile, walksKept } from '/home/cdiesh/src/gmod/ggtubemap/node_modules/@gmod/gfa-tabix/esm/index.js'
import { RemoteFile } from '/home/cdiesh/src/gmod/tabix-js/node_modules/generic-filehandle2/esm/index.js'
import { foldGraph } from '../gf/src/index.ts'
import { foldGraph as foldPatched } from '../gf2/src/index.ts'
import { seeded } from '../gf/test/random.ts'
import { firstDifference } from '../gf/test/helpers.ts'
import { simplify, frameOf, read } from './rule.mjs'
import { rough } from './rough.mjs'
import { shown } from './compare.mjs'
const H = (process.env.H ?? 'CHM13#0,HG002#1,HG002#2,HG00097#1,HG00097#2,HG00099#1,HG00099#2,HG00126#1').split(','), T = +(process.env.T ?? 1000)
const U = 'https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz', r = new WalkFile({ walksFilehandle: new RemoteFile(U), idxFilehandle: new RemoteFile(U + '.idx') })
export async function cut(ref, s, e) { const anchor = await r.getSequenceName('GRCh38', ref), c = await r.getCutForRange(anchor, s, e, { ...CUT_PRESETS.figure, keep: walksKept(H, anchor), unabridged: 'auto', links: 'none' }), { nodes, walks } = c.graph.tables(c.kept, c.fragments, []), tracks = []
  for (let p = 0; p < walks.names.length; p++) { const q = []; for (let i = walks.offsets[p]; i < walks.offsets[p + 1]; i++) { const n = String(nodes.names[walks.steps[i]]); q.push(walks.reversed[i] ? '-' + n : n) } tracks.push({ name: walks.names[p], haplotype: walks.names[p].split('#', 2).join('#'), sequence: q, indexOfFirstBase: walks.starts[p] }) }
  tracks.sort((a, b) => (b.name === anchor) - (a.name === anchor))
  return { nodes: [...nodes.names].map((n, i) => ({ name: String(n), sequenceLength: nodes.lengths[i], ...(nodes.placeholders?.[i] === 1 ? { lengthOnly: true } : {}) })), tracks } }
const key = f => f.branches.map(b => `${b.kind}/${b.form} ${b.refStart}-${b.refEnd} +${b.insertedBp} -${b.deletedBp} x${b.haplotypes}`).sort()
const lack = (a, b) => { const n = new Map(); for (const x of b) n.set(x, (n.get(x) ?? 0) + 1); return a.filter(x => { const c = n.get(x) ?? 0; n.set(x, c - 1); return c <= 0 }) }
const sum = { direct: 0, rule: [0, 0], rough: [0, 0], finished: [0, 0], folds: 0, whole: 0, patchedDiffer: 0, patchChanges: 0 }
for (const w of process.argv.slice(2)) { const [c, a, b] = w.replace(/,/g, '').split(/[:-]/); let t0 = Date.now()
  try {
    const g = await cut(c, +a, +b), tCut = Date.now() - t0; t0 = Date.now(); const s = simplify(g.nodes, g.tracks, { T }), tS = Date.now() - t0
    const F = s.F, R = seeded(7), sizes = []; let raw = 0
    g.tracks.slice(1).forEach(t => { const w = read(t.sequence, F); raw += w.runs.length; w.runs.forEach((r, k) => { sizes.push(F.bp(r.start, r.end)); raw += 2 * r.gaps.length; for (const x of r.gaps) sizes.push(x.ins, x.del); if (k) { const p = w.runs[k - 1].anchors.at(-1), q = r.anchors[0]; sizes.push(q.bp - p.bp - F.bp(p.from, p.to)) } }) })
    const big = [...new Set(sizes.filter(x => x >= T))], Ns = new Set([1000, 1001, 1200, 1500, 2000, 3000, 5000, 7500, 10000, 20000, 50000, 100000].map(n => n * T / 1000)); for (let k = 0; k < 10 && big.length; k++) Ns.add(R.pick(big) + R.below(2))
    const f1 = foldGraph(g.nodes, g.tracks, { threshold: T, referenceRevisits: 0 }), fin = f1.walks.slice(1).reduce((n, w) => n + f1.tracks[w.track].sequence.length, 0)
    const finished = [f1.nodes.map(n => ({ name: n.name, sequenceLength: n.sequenceLength, ...(n.lengthOnly ? { lengthOnly: true } : {}) })), g.tracks.map((t, i) => ({ ...t, sequence: f1.tracks[f1.walks[i].track].sequence }))], ro = [g.nodes, rough(g.nodes, g.tracks, T).tracks]
    const here = { direct: 0, rule: [0, 0], rough: [0, 0], finished: [0, 0], whole: 0, patched: 0 }
    for (const N of Ns) { const o = { threshold: N, referenceRevisits: 0, cluster: N % 2 === 1 }, d = foldGraph(g.nodes, g.tracks, o), kd = key(d); here.direct += kd.length; sum.folds++
      const x = foldGraph(s.nodes, s.tracks, o), df = firstDifference(shown(d), shown(x)); if (df) { here.whole++; if (here.whole < 3) console.log('  rule', w, N, df.slice(0, 300)) }
      const pd = foldPatched(g.nodes, g.tracks, o), px = foldPatched(s.nodes, s.tracks, o); if (firstDifference(shown(pd), shown(px))) here.patched++; if (firstDifference(shown(d), shown(pd))) sum.patchChanges++
      for (const [n, k] of [['rule', key(x)], ['rough', key(foldGraph(ro[0], ro[1], o))], ['finished', key(foldGraph(finished[0], finished[1], o))]]) { here[n][0] += lack(kd, k).length; here[n][1] += lack(k, kd).length } }
    sum.direct += here.direct; sum.whole += here.whole; sum.patchedDiffer += here.patched; for (const n of ['rule', 'rough', 'finished']) { sum[n][0] += here[n][0]; sum[n][1] += here[n][1] }
    const steps = g.tracks.slice(1).reduce((n, t) => n + t.sequence.length, 0)
    console.log([w, `walks ${g.tracks.length - 1}`, `steps ${steps}`, `pieces ${raw}`, `kept ${s.st.items}`, `cuts ${s.cuts}`, `merged ${s.mergedSteps}`, `fold@T ${fin}`, `gaps ${s.st.gaps}`, `keptGaps ${s.st.keptGaps}`, `pads ${s.st.pads}`, `clusters ${s.st.clusters} big ${s.st.big} near ${s.st.near} elsewhere ${s.st.elsewhere} unbal ${s.st.unbalanced}`, `runs ${s.st.runs}`, `ties ${s.st.tie ?? 0}`, `| folds ${Ns.size} branches ${here.direct} | unequal ${here.whole} patched ${here.patched} | miss/extra rule ${here.rule} rough ${here.rough} finished ${here.finished}`, `cut ${tCut}ms rule ${tS}ms`].join(' '))
  } catch (e) { console.log(w, 'ERR', e.stack.slice(0, 300)) } }
console.log('SUM', JSON.stringify(sum))

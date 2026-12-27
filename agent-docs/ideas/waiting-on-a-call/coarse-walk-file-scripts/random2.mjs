// node random.mjs <from> <to> <generator> <T,T,..> ; env APART, MODE
import { foldGraph } from '../gf2/src/index.ts'
import { crossingHaplotypes } from '../gf2/src/crossing.ts'
import { randomGraph, randomSiblings, randomEndsHolding, seeded } from '../gf2/test/random.ts'
import { firstDifference } from '../gf2/test/helpers.ts'
import { simplify, frameOf, read } from './rule.mjs'
import { shown } from './compare.mjs'
const [from, to, gen, Ts] = process.argv.slice(2), A = Number(process.env.APART ?? 50), MODE = process.env.MODE ?? 'full'
const opts = { full: {}, unbalanced: { balance: false }, nomargin: { margin: false }, nooverlap: { overlap: false } }[MODE]
// long walks of many small changes, with turns, steps back, copies and jumps
function dense(seed) {
  const R = seeded(seed * 31 + 7), n = 30 + R.below(120), nodes = Array.from({ length: n }, (_, i) => ({ name: `r${i}`, sequenceLength: 1 + R.below(R.chance(0.1) ? 200 : 12) })), ref = nodes.map((x, i) => (R.chance(0.05) ? '-' : '') + x.name)
  const flip = s => (s[0] === '-' ? s.slice(1) : '-' + s); let x = 0
  const own = () => { const name = `x${x++}`; nodes.push({ name, sequenceLength: 1 + R.below(R.chance(0.1) ? 150 : 10) }); return R.chance(0.2) ? '-' + name : name }
  const smallP = 0.05 + R.next() * 0.3
  const pass = (a, b, rev) => { const q = []; for (let i = a; i < b; i++) { if (i > a && i < b - 1 && R.chance(smallP)) { const k = R.next(); if (k < 0.4) { q.push(own()) } else if (k < 0.8) { i += R.below(3); continue } else { q.push(own()); continue } } q.push(ref[i]) } return rev ? q.reverse().map(flip) : q }
  const walk = () => { let q = [], i = R.chance(0.7) ? 0 : R.below(n); const stop = R.chance(0.7) ? n : i + R.below(n - i + 1); if (R.chance(0.2)) q.push(own())
    while (i < stop) { const len = 1 + R.below(R.chance(0.5) ? 60 : 12), e = Math.min(stop, i + len), k = R.next()
      if (k < 0.5) { q.push(...pass(i, e, false)); i = e } else if (k < 0.7) { q.push(...pass(i, e, true)); i = e } else if (k < 0.78) { i = e } else if (k < 0.86) { q.push(...pass(i, e, false)); i = Math.max(0, e - R.below(len + 5)); if (R.chance(0.3)) i = Math.max(i, 1) ; if (q.length > 1500) break } else if (k < 0.92) { const m = (i + e) >> 1; q.push(...pass(m, e, false), ...pass(i, m, false)); i = e } else { for (let c = R.below(4); c >= 0; c--) q.push(own()) } }
    if (R.chance(0.2)) q.push(own()); return R.chance(0.15) ? q.reverse().map(flip) : q }
  const base = Array.from({ length: 2 + R.below(3) }, walk), names = i => ({ name: `h${i}`, haplotype: `H${i >> 1}` })
  return { nodes, tracks: [{ name: 'ref', sequence: ref, indexOfFirstBase: 1000 }, ...base.map((sequence, i) => ({ ...names(i), sequence }))], options: { cluster: R.chance(0.5), inversions: R.chance(0.3) ? 'box' : 'walk' } }
}
const make = { graph: s => randomGraph(s, true), siblings: s => randomSiblings(s, 0.2), dense }[gen]
const S = { graphs: 0, folds: 0, differ: 0, differTie: 0, branchesDiffer: 0, crossing: 0, gaps: 0, dropped: 0, clusters: 0, pads: 0, kept: 0, refused: 0 }; let shownN = 0
for (let seed = +from; seed < +to; seed++) {
  const g = make(seed), R = seeded(seed + 99), reference = g.options.reference ?? 0
  const known = new Set(g.nodes.map(n => n.name)); if (g.tracks.some(t => t.sequence.some(s => !known.has(s.replace(/^-/, '')))) || new Set(g.tracks[reference].sequence).size < g.tracks[reference].sequence.length) { S.refused++; continue }
  if (gen !== 'dense' && seed % 4 === 0) g.nodes = g.nodes.map((n, i) => (n.name[0] === 'x' && i % 5 === 0 ? { ...n, lengthOnly: true, sequenceLength: Math.max(1, n.sequenceLength) } : n))
  const F = frameOf(g.nodes, g.tracks[reference].sequence)
  for (const T of Ts.split(',').map(Number)) {
    const s = simplify(g.nodes, g.tracks, { T, A, reference, ...opts }); S.graphs++; S.gaps += s.st.gaps ?? 0; S.kept += s.st.keptGaps ?? 0; S.dropped += s.st.dropped ?? 0; S.clusters += s.st.clusters ?? 0; S.pads += s.st.pads ?? 0
    if (!s.st.dropped) continue
    // every size the fold can compare with a threshold, and sums of a few of them
    const sizes = [T]; g.tracks.forEach((t, i) => { if (i === reference) return; const w = read(t.sequence, F); w.runs.forEach((r, k) => { sizes.push(F.bp(r.start, r.end)); for (const x of r.gaps) sizes.push(x.ins, x.del, x.ins + x.del); if (k) for (let j = Math.max(0, k - 3); j < k; j++) { const a = w.runs[j].anchors.at(-1), b = r.anchors[0]; sizes.push(b.bp - a.bp - F.bp(a.from, a.to), Math.abs(F.off[r.start] - F.off[w.runs[j].end]), Math.abs(F.off[r.end] - F.off[w.runs[j].start])) } }) })
    const Ns = new Set([T, T + 1]); for (let k = 0; k < 14; k++) { const v = R.pick(sizes) + (R.chance(0.3) ? R.pick(sizes) : 0) + R.below(3) - 1; if (v >= T) Ns.add(v) }
    const ends = seed % 3 === 0 ? randomEndsHolding(seed, g.nodes, g.tracks, reference) : undefined, snap = seed % 5 === 0 ? 20 : 0
    for (const N of Ns) { const o = { ...g.options, referenceRevisits: 0, threshold: N, snap, ...(ends ? { ends } : {}) }
      const a = foldGraph(g.nodes, g.tracks, o), b = foldGraph(s.nodes, s.tracks, o); S.folds++
      const d = firstDifference(shown(a), shown(b))
      const c = JSON.stringify(crossingHaplotypes(a, g.tracks)) !== JSON.stringify(crossingHaplotypes(b, s.tracks))
      if (d) { const tie = s.tie.some(Boolean); if (tie) S.differTie++; else { S.differ++; if (firstDifference(a.branches, b.branches)) S.branchesDiffer++; if (shownN++ < 4) console.log(`seed ${seed} T ${T} N ${N} ends ${!!ends}: ${d.slice(0, 400)}`) } } else if (c) { S.crossing++ } }
    if (process.env.WINDOWS) for (let w = 0; w < 6; w++) { // the same piece of the reference cut from both
      const ref = g.tracks[reference].sequence, n = ref.length; let x = R.below(n), y = x + 5 + R.below(n); y = Math.min(y, n)
      const inHull = b => s.items.some((_, i) => i !== reference && s.hulls[i].some(([p, q]) => b >= p && b <= q)); if (inHull(x) || inHull(y)) continue
      const cut = tracks => tracks.flatMap((t, i) => { if (i === reference) return [{ ...t, sequence: ref.slice(x, y) }]
        const out = []; let q = [], last = -1
        const close = () => { if (last >= 0) out.push({ ...t, name: `${t.name}.${out.length}`, sequence: q.slice(0, last + 1) }); q = []; last = -1 }
        for (const st of t.sequence) { const r = F.at.get(st.replace(/^-/, '')); if (r === undefined) { if (last >= 0) q.push(st) } else if (r >= x && r < y) { q.push(st); last = q.length - 1 } else close() } close(); return out })
      const p = cut(g.tracks), q = cut(s.tracks); if (p.length !== q.length) { S.windowPieces = (S.windowPieces ?? 0) + 1; continue }
      const strip = v => { const r = shown(v); for (const k of r.walks ?? []) delete k.originalBp; return r }
      const refAt = p.findIndex(t => t.name === g.tracks[reference].name)
      for (const N of Ns) { const o = { ...g.options, reference: refAt, threshold: N, referenceRevisits: 0 }; S.windowFolds = (S.windowFolds ?? 0) + 1
        const d = firstDifference(strip(foldGraph(g.nodes, p, o)), strip(foldGraph(s.nodes, q, o))); if (d) { S.windowDiffer = (S.windowDiffer ?? 0) + 1; if (shownN++ < 4) console.log(`window seed ${seed} T ${T} N ${N} ${x}-${y}: ${d.slice(0, 300)}`) } } }
  }
}
console.log(gen, 'APART', A, 'MODE', MODE, 'T', Ts, JSON.stringify(S))

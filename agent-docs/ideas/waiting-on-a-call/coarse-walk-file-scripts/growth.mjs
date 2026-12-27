// kept pieces, cuts and merged steps for the first 1, 2, 4, 8 and 12 haplotypes of one read
const all = process.env.H.split(','); const { cut } = await import('./real.mjs'); const { simplify } = await import('./rule.mjs'); const { foldGraph } = await import('../gf/src/index.ts')
const tot = {}
for (const w of process.env.W.trim().split(' ')) { const [c, a, b] = w.replace(/,/g, '').split(/[:-]/), g = await cut(c, +a, +b)
  for (const n of [1, 2, 4, 8, 12]) { const hs = new Set(all.slice(0, n)), tr = g.tracks.filter((t, i) => !i || hs.has(t.haplotype)), s = simplify(g.nodes, tr, { T: 1000 }), f = foldGraph(g.nodes, tr, { threshold: 1000, referenceRevisits: 0 })
    const steps = tr.slice(1).reduce((q, t) => q + t.sequence.length, 0), fin = f.walks.slice(1).reduce((q, w) => q + f.tracks[w.track].sequence.length, 0)
    const row = [steps, s.st.items ?? 0, s.cuts, s.mergedSteps, fin, s.st.pads ?? 0, s.st.keptGaps ?? 0]; tot[n] = (tot[n] ?? row.map(() => 0)).map((x, i) => x + row[i]); if (n === 12) console.log(w, 'walks', tr.length - 1, row.join(' ')) } }
console.log('haplotypes: steps, kept pieces, cuts, merged steps, fold@T steps, pads, kept gaps'); for (const [n, r] of Object.entries(tot)) console.log(n, r.join(' '))

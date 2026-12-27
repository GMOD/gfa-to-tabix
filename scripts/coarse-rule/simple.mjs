// The simple rule (SPEC.md). Same interface as rule.mjs. Options add back what rule.mjs has, one at a time, to measure it
import { read, frameOf } from './rule.mjs'
export { read, frameOf }
const lower = (xs, v) => { let lo = 0, hi = xs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] < v) lo = m + 1; else hi = m } return lo }
export function readWalk(seq, F) { if (!seq.anchors) return read(seq, F)
  // the runs of a walk given as stretches, as rule.mjs reads it
  const runs = []; for (const a of seq.anchors) { const run = runs.at(-1), l = run?.anchors.at(-1); if (l && run.rev === a.rev && (a.rev ? a.to <= l.from : a.from >= l.to)) run.anchors.push(a); else runs.push({ rev: a.rev, anchors: [a] }) }
  for (const run of runs) { const A = run.along = run.rev ? [...run.anchors].reverse() : run.anchors; run.start = A[0].from; run.end = A.at(-1).to
    run.gaps = []; for (let k = 1; k < A.length; k++) { const l = A[k - 1], r = A[k], [x, y] = run.rev ? [r, l] : [l, r]; run.gaps.push({ left: l.to, right: r.from, ins: y.bp - x.bp - F.bp(x.from, x.to), del: F.bp(l.to, r.from), matched: F.bp(l.from, l.to), at: [x.at + x.to - x.from, y.at], get steps() { return seq.slice(...this.at) }, lo: false }) } }
  return { anchors: seq.anchors, runs, bp: seq.bp } }
const OFF = { split: false, edges: false, strand: false, flank: false }
export function simplifyWalk(seq, F, { T, A = 50, pad, ...given }) { const O = { ...OFF, ...given }
  const W = readWalk(seq, F), { runs } = W, st = { dropped: 0, pads: 0, big: 0, near: 0, elsewhere: 0, unbalanced: 0, runs: runs.length, gaps: 0, keptGaps: 0, clusters: 0, maxOff: 0 }, hulls = []
  if (!runs.length) return { sequence: seq, st, items: [{ own: seq }], hulls }
  const marks = [...new Set(runs.flatMap(r => [r.start, r.end]))].sort((a, b) => a - b), markBp = marks.map(m => F.off[m])
  const near = (a, b) => { const k = lower(markBp, F.off[a] - A + 1); return k < markBp.length && markBp[k] < F.off[b] + A }
  const edges = O.edges ? runs.map(r => r.along.flatMap(a => [a.from, a.to])) : []
  const shared = (r, a, b) => b > a && runs.some((o, j) => { if (j === r || (O.strand && o.rev !== runs[r].rev) || o.start >= b || o.end <= a) return false
    if (!O.edges) return true; const e = edges[j], k = lower(e, a); return (k < e.length && e[k] <= b) || (k - 1) % 2 === 0 || o.gaps[(k - 2) / 2].del < T })
  const sum = (g, f) => g.reduce((s, x) => s + f(x), 0)
  const out = runs.map((run, r) => { let groups = []; run.gaps.forEach((g, k) => { if (k && g.matched < A) groups.at(-1).push(g); else groups.push([g]) })
    if (O.split) groups = groups.flatMap(gs => { if (sum(gs, g => g.ins) < T && sum(gs, g => g.del) < T) return [gs]; const parts = [], S = [0, 0], P = [0, 0]
      for (const g of gs) { let all = true; [g.ins, g.del].forEach((v, i) => { const left = S[i] - g.matched; if (left <= 0 || left <= P[i] - A) S[i] = P[i] = v; else { all = false; S[i] = left + v; P[i] = Math.max(P[i], S[i]) } }); if (all || !parts.length) parts.push([g]); else parts.at(-1).push(g) } if (parts.length > 1) for (const p of parts) p.part = true; return parts })
    st.gaps += run.gaps.length; st.clusters += groups.length
    const cl = groups.map(gs => { const a = gs[0].left, b = gs.at(-1).right, big = gs.some(g => g.lo) || sum(gs, g => g.ins) >= T || sum(gs, g => g.del) >= T, nm = !big && near(a, b), el = !big && !nm && shared(r, a, b); if (big) st.big++; else if (nm) st.near++; else if (el) st.elsewhere++
      return { gs, a, b, part: gs.part, net: sum(gs, g => g.ins - g.del), drop: !(big || nm || el) } })
    let open = [], net = 0
    const place = i => { const { a, b, part } = cl[i]; if (part) return undefined; if (net > 0) return { a, to: a, ins: net }; let e = a; while (e < b && F.bp(a, e) < -net) e++; const d = F.bp(a, e); return d >= -net && d < T ? { a, to: e, ins: d + net } : undefined }
    const settle = () => { while (net !== 0) { let t = open.length - 1, p; while (t >= 0 && !(p = place(open[t]))) t--
        if (p) { cl[open[t]].pad = p; break }
        let u = open.length - 1; while (Math.sign(cl[open[u]].net) !== Math.sign(net)) u--
        const k = open.splice(u, 1)[0]; cl[k].drop = false; net -= cl[k].net; st.unbalanced++ } open = []; net = 0 }
    let m = 0
    cl.forEach((c, i) => { let passed = false; while (m < marks.length && marks[m] <= c.a) { m++; passed = true } if (passed) settle(); if (c.drop) { if (Math.abs(net + c.net) >= T) settle(); net += c.net; open.push(i) } }); settle()
    const items = []; let cur = run.start; const cut = (a, own, to) => { items.push({ from: cur, to: a }); if (own.length) items.push({ own }); cur = to }
    for (const c of cl) if (!c.drop) for (const g of c.gs) { st.keptGaps++; cut(g.left, g.steps, g.right) } else { st.dropped++; hulls.push([c.a, c.b]); if (c.pad) { st.pads++; cut(c.pad.a, c.pad.ins ? [pad(c.pad.ins)] : [], c.pad.to) } }
    items.push({ from: cur, to: run.end }); return run.rev ? items.reverse() : items })
  const all = [], own = (a, b) => { if (b > a) all.push({ own: seq.slice(a, b) }) }, endOf = a => a.at + a.to - a.from; own(0, runs[0].anchors[0].at)
  runs.forEach((run, r) => { if (r) own(endOf(runs[r - 1].anchors.at(-1)), run.anchors[0].at); for (const x of out[r]) all.push(x.own ? x : { ...x, rev: run.rev }) }); own(endOf(runs.at(-1).anchors.at(-1)), seq.anchors ? seq.length : seq.length)
  if (seq.anchors) return { st, items: all, tie: false, hulls }
  const flip = s => (s[0] === '-' ? s.slice(1) : '-' + s), sequence = []
  for (const x of all) if (x.own) sequence.push(...x.own); else if (x.rev) for (let i = x.to - 1; i >= x.from; i--) sequence.push(flip(F.ref[i])); else for (let i = x.from; i < x.to; i++) sequence.push(F.ref[i])
  return { sequence, st, items: all, hulls } }
export function simplify(nodes, tracks, opt) { const reference = opt.reference ?? 0, F = frameOf(nodes, tracks[reference].sequence), pads = new Map(), pad = bp => { const name = `pad#${bp}`; pads.set(name, { name, sequenceLength: bp }); return name }
  const env = JSON.parse(process.env.SIMPLE ?? '{}'), res = tracks.map((t, i) => (i === reference ? undefined : simplifyWalk(t.sequence, F, { ...opt, ...env, pad }))), total = {}; for (const r of res) if (r) for (const [k, v] of Object.entries(r.st)) total[k] = (total[k] ?? 0) + Number(v)
  return { nodes: [...nodes, ...pads.values()], tracks: tracks.map((t, i) => (res[i] ? { ...t, sequence: res[i].sequence } : t)), st: total, tie: res.map(() => false), items: res.map(r => r?.items), hulls: res.map(r => r?.hulls ?? []), F } }

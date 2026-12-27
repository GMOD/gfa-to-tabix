// The balanced rule. See the report for the statement and the proof
const bare = s => (s[0] === '-' ? s.slice(1) : s)
const flip = s => (s[0] === '-' ? s.slice(1) : '-' + s)
const lowerBound = (xs, v) => { let lo = 0, hi = xs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] < v) lo = m + 1; else hi = m } return lo }

export function frameOf(nodes, ref) {
  const L = new Map(nodes.map(n => [n.name, n.sequenceLength ?? 0]))
  const lo = new Set(nodes.filter(n => n.lengthOnly).map(n => n.name))
  const at = new Map(ref.map((s, i) => [bare(s), i])), off = [0]
  for (const s of ref) off.push(off.at(-1) + L.get(bare(s)))
  return { L, lo, at, off, ref, bp: (a, b) => off[b] - off[a] }
}
// the walk as runs of stretches in reference order, each run with its gaps
function runsOf(anchors, seq, F) {
  const runs = []
  for (const a of anchors) { const run = runs.at(-1), l = run?.anchors.at(-1)
    if (l && run.rev === a.rev && (a.rev ? a.to - 1 < l.from : a.from > l.to - 1)) run.anchors.push(a); else runs.push({ rev: a.rev, anchors: [a] }) }
  for (const run of runs) { const A = run.rev ? [...run.anchors].reverse() : run.anchors
    run.along = A; run.start = A[0].from; run.end = A.at(-1).to
    run.gaps = A.slice(1).map((r, k) => { const l = A[k], [x, y] = run.rev ? [r, l] : [l, r], s0 = x.at + x.to - x.from
      const steps = seq.slice(s0, y.at)
      return { left: l.to, right: r.from, ins: y.bp - x.bp - F.bp(x.from, x.to), del: F.bp(l.to, r.from), matched: F.bp(l.from, l.to), steps, lo: steps.some(s => F.lo.has(bare(s))) } }) }
  return runs
}
const tieOf = (W, runs, F, st) => { if (runs[0].rev === runs.at(-1).rev) return false; const d = W.anchors.reduce((s, a) => s + F.bp(a.from, a.to) * (a.rev ? -1 : 1), 0); return Math.sign(d) !== Math.sign(d + st.readShift) || d === 0 }
// a walk given as stretches: `seq.slice(a, b)` is the own bp between two steps, as one name of its length
export function readAnchors(walk, F) { const { anchors, bp } = walk; return { anchors, runs: runsOf(anchors, walk, F), bp } }
export function read(seq, F) {
  const anchors = []; let bp = 0
  seq.forEach((s, i) => { const n = bare(s), r = F.at.get(n)
    if (r !== undefined) { const rev = (s[0] === '-') !== (F.ref[r][0] === '-'), l = anchors.at(-1)
      if (l && l.rev === rev && l.at + l.to - l.from === i && (rev ? r === l.from - 1 : r === l.to)) { if (rev) l.from = r; else l.to = r + 1 }
      else anchors.push({ from: r, to: r + 1, rev, at: i, bp }) }
    bp += F.L.get(n) })
  const runs = runsOf(anchors, seq, F)
  return { anchors, runs, bp }
}
// the most a joined change in these gaps can come to, as broken-changes.ts scores it
function most(gaps, pick, A) { let best = 0, score = 0, peak = 0
  for (const g of gaps) { const left = score - g.matched
    if (left <= 0 || left <= peak - A) { score = pick(g); peak = score } else { score = left + pick(g); peak = Math.max(peak, score) }
    best = Math.max(best, score) } return best }

// a cluster cut where both scores start again, so that no joined change of any threshold reaches across
function parts(gaps, A) { const out = [], S = [0, 0], P = [0, 0]
  for (const g of gaps) { const v = [g.ins, g.del]; let all = true
    for (const i of [0, 1]) { const left = S[i] - g.matched; if (left <= 0 || left <= P[i] - A) { S[i] = P[i] = v[i] } else { all = false; S[i] = left + v[i]; P[i] = Math.max(P[i], S[i]) } }
    if (all || !out.length) out.push([g]); else out.at(-1).push(g) } return out }

export function simplifyWalk(seq, F, { T, A = 50, balance = true, split = true, overlap = true, margin = true, q = T, pad }) {
  const W = seq.anchors ? readAnchors(seq, F) : read(seq, F), { runs } = W, st = { items: 0, clusters: 0, dropped: 0, pads: 0, big: 0, near: 0, elsewhere: 0, unbalanced: 0, readShift: 0, runs: runs.length, gaps: 0, keptGaps: 0 }
  if (!runs.length) return { sequence: seq, st, items: [{ own: seq }] }
  const marks = [...new Set(runs.flatMap(r => [r.start, r.end]))].sort((a, b) => a - b), markBp = marks.map(m => F.off[m])
  // the boundaries of each run's stretches, for "read elsewhere"
  const edges = runs.map(r => r.along.flatMap(a => [a.from, a.to]))
  const nearMark = (a, b) => { const k = lowerBound(markBp, F.off[a] - A + 1); return k < marks.length && markBp[k] - F.off[b] < A }
  const readElsewhere = (r, a, b) => runs.some((o, j) => { if (j === r || b < o.start || a > o.end) return false
    const e = edges[j], k = lowerBound(e, a); if (k < e.length && e[k] <= b) return true
    // strictly inside element k-1: even is a stretch, odd a gap
    return (k - 1) % 2 === 0 || o.gaps[(k - 2) / 2].del < T })
  const hulls = []
  const out = runs.map((run, r) => {
    const whole = []; run.gaps.forEach((g, k) => { if (k && g.matched < A) whole.at(-1).push(g); else whole.push([g]) })
    const cl = whole.flatMap(gaps => { const p = split && !nearMark(gaps[0].left, gaps.at(-1).right) ? parts(gaps, A) : [gaps]; return p.map(x => ({ gaps: x, part: p.length > 1, nm: !split ? undefined : p.length === 1 && margin && nearMark(gaps[0].left, gaps.at(-1).right) })) })
    st.gaps += run.gaps.length
    for (const c of cl) { st.clusters++; c.a = c.gaps[0].left; c.b = c.gaps.at(-1).right
      c.net = c.gaps.reduce((s, g) => s + g.ins - g.del, 0)
      const big = c.gaps.some(g => g.lo) || most(c.gaps, g => g.ins, A) >= T || most(c.gaps, g => g.del, A) >= T
      const nm = !big && (c.nm ?? (margin && nearMark(c.a, c.b))), re = overlap && !big && !nm && readElsewhere(r, c.a, c.b)
      if (big) st.big++; else if (nm) st.near++; else if (re) st.elsewhere++
      c.drop = !(big || nm || re) }
    // the position of the walk is made true again before each mark
    if (balance) {
      const room = (i, need) => { const c = cl[i] // whole nodes from c.a on that skip `need` or more, or undefined
        let e = c.a; while (e < c.b && F.bp(c.a, e) < need) e++
        if (F.bp(c.a, e) < need) { const next = cl[i + 1]?.a ?? run.end; while (e < next && F.bp(c.a, e) < need) e++
          if (F.bp(e, next) < A || nearMark(c.a, e) || readElsewhere(r, c.a, e)) return undefined }
        return F.bp(c.a, e) >= need && F.bp(c.a, e) < T ? e : undefined }
      const hullPlace = (i, net) => { if (net > 0) return net < T ? { a: cl[i].a, to: cl[i].a, ins: net } : undefined
        const to = room(i, -net); if (to !== undefined && to > cl[i].b && cl[i + 1]) cl[i + 1].taken = true
        return to === undefined ? undefined : { a: cl[i].a, to, ins: F.bp(cl[i].a, to) + net } }
      // in the stretch read before cluster i, A or more from all else
      const flankPlace = (i, net) => { const c = cl[i], from = i ? cl[i - 1].b : run.start; if (c.taken || Math.abs(net) >= T || F.bp(from, c.a) < 2 * A) return undefined
        let e = c.a; while (e > from && F.bp(e, c.a) < A) e--
        let p = e; while (p > from && F.bp(p, e) < -net) p--
        return F.bp(p, e) >= -net && F.bp(p, e) < T && F.bp(from, p) >= A && !nearMark(p, c.a) && !readElsewhere(r, p, e) ? { a: p, to: e, ins: F.bp(p, e) + net } : undefined }
      const place = (i, net) => (cl[i].part ? undefined : hullPlace(i, net)) ?? flankPlace(i, net)
      let i = 0
      while (i < cl.length) { // one stretch between marks
        const m = lowerBound(marks, cl[i].a + 1), stop = marks[m] ?? Infinity; let e = i; while (e < cl.length && cl[e].a < stop) e++
        let net = 0, open = []
        const settle = () => { // place the balance at a cluster dropped since the last pad, or keep clusters until it is 0
          while (net !== 0) { let done = false
            for (let t = open.length - 1; t >= 0 && t >= open.length - 400; t--) { const p = place(open[t], net); if (p) { cl[open[t]].pad = p; done = true; break } }
            if (done) break
            let t = open.length - 1; while (cl[open[t]].net === 0) t--
            // the last cluster that moves the balance the way it is off
            let u = t; while (u >= 0 && Math.sign(cl[open[u]].net) !== Math.sign(net)) u--
            const k = open.splice(u, 1)[0]; cl[k].drop = false; net -= cl[k].net; st.unbalanced++ }
          net = 0; open = [] }
        for (let k = i; k < e; k++) if (cl[k].drop) { if (Math.abs(net + cl[k].net) >= q) settle(); net += cl[k].net; open.push(k) }
        settle(); i = e }
    }
    const items = []; let cur = run.start
    const cut = (a, own, to) => { items.push({ from: cur, to: a }); if (own.length) items.push({ own }); cur = to }
    for (const c of cl) if (!c.drop) for (const g of c.gaps) { st.keptGaps++; cut(g.left, g.steps, g.right) }
      else { st.dropped++; hulls.push([Math.min(c.a, c.pad?.a ?? c.a), Math.max(c.b, c.pad?.to ?? 0)]); st.readShift += c.gaps.reduce((s, g) => s + g.del, 0) * (run.rev ? -1 : 1)
        if (c.pad) { st.pads++; st.readShift -= F.bp(c.pad.a, c.pad.to) * (run.rev ? -1 : 1); cut(c.pad.a, c.pad.ins ? [pad(c.pad.ins)] : [], c.pad.to) } }
    items.push({ from: cur, to: run.end })
    return run.rev ? items.reverse() : items })
  const all = []; const own = (a, b) => { if (b > a) all.push({ own: seq.slice(a, b) }) }
  const endOf = a => a.at + a.to - a.from
  own(0, runs[0].anchors[0].at)
  runs.forEach((run, r) => { if (r) own(endOf(runs[r - 1].anchors.at(-1)), run.anchors[0].at); for (const x of out[r]) all.push(x.own ? x : { ...x, rev: run.rev }) })
  own(endOf(runs.at(-1).anchors.at(-1)), seq.length)
  if (seq.anchors) return { st, items: all, tie: tieOf(W, runs, F, st) }
  const sequence = []
  for (const x of all) if (x.own) for (const s of x.own) sequence.push(s)
    else if (x.rev) for (let i = x.to - 1; i >= x.from; i--) sequence.push(flip(F.ref[i])); else for (let i = x.from; i < x.to; i++) sequence.push(F.ref[i])
  st.items = all.length
  // near a tie of the bp read each way, where the first and last runs oppose
  if (runs[0].rev !== runs.at(-1).rev) { const d = W.anchors.reduce((s, a) => s + F.bp(a.from, a.to) * (a.rev ? -1 : 1), 0); st.tie = Math.sign(d) !== Math.sign(d + st.readShift) || d === 0 }
  return { sequence, st, items: all, marks, hulls }
}
export function simplify(nodes, tracks, opt) {
  const reference = opt.reference ?? 0, F = frameOf(nodes, tracks[reference].sequence), pads = new Map()
  const pad = bp => { const name = `pad#${bp}`; pads.set(name, { name, sequenceLength: bp }); return name }
  const res = tracks.map((t, i) => (i === reference ? undefined : simplifyWalk(t.sequence, F, { ...opt, pad })))
  const total = {}; for (const r of res) if (r) for (const [k, v] of Object.entries(r.st)) total[k] = (total[k] ?? 0) + Number(v)
  // steps on nodes merged between every place some walk leaves, turns or starts
  const cuts = new Set(); for (const r of res) if (r) for (const x of r.items) if (!x.own) { cuts.add(x.from); cuts.add(x.to) }
  const C = [...cuts].sort((a, b) => a - b); let merged = 0, own = 0
  for (const r of res) if (r) for (const x of r.items) if (x.own) own++; else merged += lowerBound(C, x.to) - lowerBound(C, x.from)
  return { nodes: [...nodes, ...pads.values()], tracks: tracks.map((t, i) => (res[i] ? { ...t, sequence: res[i].sequence } : t)), st: total, tie: res.map(r => r?.st.tie === true), cuts: C.length, mergedSteps: merged + own, items: res.map(r => r?.items), hulls: res.map(r => r?.hulls ?? []), F }
}

// runs of a window -> walks as anchors on the reference's nodes, the rule on each, and foldRuns input of either
import { simplifyWalk } from './rule.mjs'
export function referenceOf(runs, anchor) { const { reference: R, walks } = runs, n = R.names.length, off = new Float64Array(n + 1)
  for (let i = 0; i < n; i++) off[i] = R.starts[i]; off[n] = R.starts[n - 1] + R.lengths[n - 1]
  let gaps = 0; for (let i = 0; i < n; i++) if (off[i] + R.lengths[i] !== off[i + 1]) gaps++
  const index = new Map(); for (let i = 0; i <= n; i++) index.set(off[i], i)
  return { names: [...R.names].map(String), lengths: R.lengths, off, index, gaps, bp: (a, b) => off[b] - off[a], lo: new Set(), at: new Map(), ref: { length: n } } }
export function walksOf(runs, anchor, F) { const { walks: w, stretches: s } = runs, out = []; let unread = 0
  for (let p = 0; p < w.names.length; p++) { if (w.names[p] === anchor) continue
    const anchors = [], own = []; let at = w.leadBp[p] > 0 ? 1 : 0, bp = w.leadBp[p]
    if (w.leadBp[p] > 0) own.push([0, w.leadBp[p]])
    for (let k = w.offsets[p]; k < w.offsets[p + 1]; k++) { if (s.offBefore[k] > 0) { own.push([at, s.offBefore[k]]); at++; bp += s.offBefore[k]; if (!s.loaded[k]) unread++ }
      const from = F.index.get(s.starts[k]), to = F.index.get(s.starts[k] + s.bp[k]); if (from === undefined || to === undefined) throw new Error('stretch off the nodes')
      anchors.push({ from, to, rev: s.against[k] === 1, at, bp }); at += to - from; bp += s.bp[k] }
    const last = at; if (w.tailBp[p] > 0) { own.push([at, w.tailBp[p]]); at++; bp += w.tailBp[p] }
    const place = new Map(own); out.push({ name: w.names[p], start: w.starts[p], end: w.ends[p], anchors, bp, length: at, slice: (a, b) => (b > a ? [place.get(a)] : []), last }) }
  return { walks: out, unread } }
// rule items -> stretches [from, to, rev, offBefore], own bp being numbers
export function simplified(walk, F, T) { if (!walk.anchors.length) return { stretches: [], lead: walk.bp, tail: 0, st: {}, tie: false }
  // the control: every change under T goes, whatever is beside it
  if (process.env.NAIVE) { const f = fineInput(walk, F), out = []; for (const x of f.stretches) { const l = out.at(-1), del = l && (x[2] ? l[0] - x[1] : x[0] - l[1]); if (l && l[2] === x[2] && del >= 0 && F.bp(...(x[2] ? [x[1], l[0]] : [l[1], x[0]])) < T && x[3] < T) { if (x[2]) l[0] = x[0]; else l[1] = x[1] } else out.push([...x]) } return { ...f, stretches: out, st: {}, tie: false } }
  const { items, st, tie } = simplifyWalk(walk, F, { T, pad: bp => bp }); const stretches = []; let own = 0, lead = 0
  for (const x of items) if (x.own) own += x.own.reduce((a, b) => a + b, 0); else if (x.to > x.from) { const l = stretches.at(-1)
      if (l && own === 0 && l[2] === !!x.rev && (x.rev ? x.to === l[0] : x.from === l[1])) { if (x.rev) l[0] = x.from; else l[1] = x.to }
      else { if (!stretches.length) lead = own; stretches.push([x.from, x.to, !!x.rev, stretches.length ? own : 0]) } own = 0 }
  return { stretches, lead, tail: own, st, tie } }
export const whole = walk => { const st = walk.anchors.map((a, k) => { const p = walk.anchors[k - 1]; return [a.from, a.to, a.rev, k ? a.bp - p.bp : 0] })
  return { stretches: st, anchors: walk.anchors } }
export function fineInput(walk, F) { const A = walk.anchors, stretches = A.map((a, k) => [a.from, a.to, a.rev, k ? a.bp - A[k - 1].bp - F.bp(A[k - 1].from, A[k - 1].to) : 0]); if (!A.length) return { stretches: [], lead: walk.bp, tail: 0 }
  const l = A.at(-1); return { stretches, lead: A[0].bp, tail: walk.bp - l.bp - F.bp(l.from, l.to) } }
export function input(walks, parts, F, anchor) { const nodes = F.nodes ??= F.names.map((name, i) => ({ name, sequenceLength: F.lengths[i] })), offsets = [0], c = { starts: [], bp: [], against: [], offBefore: [] }
  for (const p of parts) { for (const [a, b, rev, own] of p.stretches) { c.starts.push(F.off[a]); c.bp.push(F.bp(a, b)); c.against.push(rev ? 1 : 0); c.offBefore.push(own) } offsets.push(c.starts.length) }
  return { reference: { track: { name: anchor, haplotype: anchor.split('#', 2).join('#') }, nodes, starts: F.off.subarray(0, nodes.length) }, tracks: walks.map(w => ({ name: w.name, haplotype: w.name.split('#', 2).join('#'), indexOfFirstBase: w.start })), offsets, stretches: c, leadBp: parts.map(p => p.lead), tailBp: parts.map(p => p.tail) } }

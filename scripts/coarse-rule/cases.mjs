// node cases.mjs <hand-worked cases.json> <random walks> <seed> > tests/data/coarse-rule.tsv
// Walks with what simple.mjs makes of each, for src/simplify.rs to give back: the cases
// worked by hand, then made-up walks weighted to what real ones seldom do
import { readFileSync } from 'node:fs'
import { simplifyWalk } from './simple.mjs'

const [, , hand, count, seed] = process.argv
let state = Number(seed) >>> 0
const below = n => {
  state = (state + 0x6d2b79f5) >>> 0
  let t = Math.imul(state ^ (state >>> 15), 1 | state)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) % n
}
const pick = list => list[below(list.length)]

export function simplified(nodes, walk) {
  const off = [0]
  for (const length of nodes) off.push(off.at(-1) + length)
  const F = { off, bp: (a, b) => off[b] - off[a] }
  const own = new Map()
  let at = 0
  let bp = 0
  const step = length => {
    if (length > 0) {
      own.set(at++, length)
      bp += length
    }
  }
  step(walk.lead)
  const anchors = walk.stretches.map(([from, to, rev, before], k) => {
    if (k > 0) step(before)
    const anchor = { from, to, rev, at, bp }
    at += to - from
    bp += F.bp(from, to)
    return anchor
  })
  if (anchors.length === 0) return walk
  step(walk.tail)
  const seq = { anchors, bp, length: at, slice: (a, b) => (b > a ? [own.get(a)] : []) }
  const out = { lead: 0, stretches: [], tail: 0 }
  let before = 0
  for (const x of simplifyWalk(seq, F, { T: 1000, strand: true, pad: length => length }).items) {
    if (x.own) {
      before += x.own.reduce((a, b) => a + b, 0)
    } else if (x.to > x.from) {
      const rev = Boolean(x.rev)
      const last = out.stretches.at(-1)
      if (last && before === 0 && last[2] === rev && (rev ? x.to === last[0] : x.from === last[1])) {
        if (rev) last[0] = x.from
        else last[1] = x.to
      } else {
        if (!last) out.lead = before
        out.stretches.push([x.from, x.to, rev, last ? before : 0])
      }
      before = 0
    }
  }
  out.tail = before
  return out
}

const LONG = [1, 2, 5, 20, 45, 49, 50, 51, 90, 200, 400, 700, 999, 1000, 1001, 2500, 9000]
const OWN = [0, 0, 0, 1, 3, 40, 90, 300, 499, 500, 501, 700, 950, 999, 1000, 1001, 4000]

function made() {
  const nodes = Array.from({ length: 4 + below(60) }, () => pick(below(3) ? LONG.slice(0, 11) : LONG))
  const n = nodes.length
  const stretches = []
  let at = below(3)
  let rev = false
  let first = true
  const steps = 1 + below(40)
  for (let k = 0; k < steps; k++) {
    // now and then turn, or go to a place read before
    if (below(12) === 0) rev = !rev
    if (below(12) === 0) at = below(n + 1)
    const long = 1 + below(4)
    const skip = below(3) ? below(3) : 0
    const [from, to] = rev ? [at - skip - long, at - skip] : [at + skip, at + skip + long]
    if (from < 0 || to > n) {
      rev = !rev
      continue
    }
    const last = stretches.at(-1)
    const joins = last && last[2] === rev && (rev ? to === last[0] : from === last[1])
    const own = first ? 0 : pick(OWN)
    stretches.push([from, to, rev, joins && own === 0 ? 1 : own])
    first = false
    at = rev ? from : to
  }
  return { nodes, walk: { lead: pick(OWN), stretches, tail: pick(OWN) } }
}

const text = w => [w.lead, w.stretches.map(([f, t, r, o]) => `${f}${r ? '<' : '>'}${t}:${o}`).join(' ') || '.', w.tail].join(';')
const row = (name, nodes, walk, out) => console.log([name, nodes.join(','), text(walk), text(out)].join('\t'))
if (hand) {
  for (const { name, nodes, walk, expected } of JSON.parse(readFileSync(hand, 'utf8'))) {
    if (text(simplified(nodes, walk)) !== text(expected)) throw new Error(`simple.mjs differs on: ${name}`)
    row(name, nodes, walk, expected)
  }
  for (let k = 0; k < Number(count); k++) {
    const { nodes, walk } = made()
    row(`random ${k}`, nodes, walk, simplified(nodes, walk))
  }
}

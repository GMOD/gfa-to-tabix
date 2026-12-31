// sizes.mjs: a size that a figure writes with the word for it, `skips 45.5 kb`, `adds 7.8–30 kb` or `3.2 kb replaced by
// 1.1 kb`, its share after it or not, held to the walk file. Some haplotypes' walks must leave the reference and come
// back on it so, and the least and the most that they do be the label's:
//   skips      as much reference left out, and less than the fold's threshold of their own there
//   adds       as much of their own, and less reference than the threshold left out for it
//   replaced   as much reference left out, and as much of their own
// The text of a figure doesn't say where its label stands, so a label passes where the walks do as much elsewhere in the
// read. What a hover says of a place is held there by labels.mjs. A bare length, bandage-core's label up to 42, says
// nothing of what its number is, and isn't held here. claims-sweep.mjs holds each website figure to this
import { fits, lengths, walksOf } from './labels.mjs'

const SIZE = '([\\d,.]+)(?: (bp|kb|Mb))?(?:–([\\d,.]+))?(?: (bp|kb|Mb))?'
const LABEL = new RegExp(`^(?:(skips|adds)|${SIZE} replaced by) ${SIZE}(?: · [<>]?[\\d,.]+%)?$`)
// the key's lines on skips give no size
const WORDED = /^skips \d|^adds\b| replaced by /
const sizeOf = ([from, unit, to, toUnit]) => from && lengths([from, unit ?? toUnit, to, toUnit ?? unit])

// The departures of a read that go forward and miss nothing, each with the two bases of the reference it leaves out
// between and its own bp there: those of a haplotype that the read holds no step of too, which has no walk in it
export const jumpsIn = table =>
  Array.from({ length: table?.names.length ?? 0 }, (_, k) => {
    const [leaves, rejoins, against] = [table.leavePos[k], table.rejoinPos[k], table.leaveReversed[k]]
    const forward = against === table.rejoinReversed[k] && (against ? rejoins < leaves : rejoins > leaves)
    return forward && table.missingBp[k] === 0 ? [{ name: table.names[k], low: Math.min(leaves, rejoins), high: Math.max(leaves, rejoins), own: table.ownBp[k] }] : []
  }).flat()

export function readSize(text) {
  const m = LABEL.exec(text)
  return m ? { out: m[1] === 'skips' ? sizeOf(m.slice(6, 10)) : sizeOf(m.slice(2, 6)), own: m[1] === 'skips' ? undefined : sizeOf(m.slice(6, 10)) } : undefined
}

const inside = (bp, [least, most]) => bp >= least.bp - least.within && bp <= most.bp + most.within
const extremes = xs => [xs.reduce((a, b) => Math.min(a, b), Infinity), xs.reduce((a, b) => Math.max(a, b), -Infinity)]

// Whether the steps off the reference that are within a label's sizes are, from the least to the most, the label's
export function borne({ out, own }, steps, belowBp) {
  const made = steps.filter(s => (out ? inside(s.out, out) : s.out < belowBp) && (own ? inside(s.own, own) : s.own < belowBp))
  return made.length > 0 && (!out || fits(out, ...extremes(made.map(s => s.out)))) && (!own || fits(own, ...extremes(made.map(s => s.own))))
}

export const sizeChecker = (file, gt) => async (w, texts, belowBp) => {
  const worded = [...new Set(texts)].filter(t => WORDED.test(t))
  if (worded.length === 0) return { checked: 0, wrong: [] }
  const runs = await file.getRunsForRange(w.refName, w.start, w.end, { context: gt.CUT_PRESETS.browser.context, contained: true })
  const steps = [...[...walksOf(runs, gt.END_KINDS).values()].flatMap(h => h.steps), ...jumpsIn(runs.departing)].map(s => ({ out: s.high - s.low, own: s.own }))
  return {
    checked: worded.length,
    wrong: worded.flatMap(text => {
      const said = readSize(text)
      return said && borne(said, steps, belowBp) ? [] : [{ text, why: said ? `no walk does under ${belowBp} bp` : 'no size that this check reads' }]
    }),
  }
}

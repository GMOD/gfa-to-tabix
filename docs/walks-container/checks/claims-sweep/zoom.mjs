// zoom.mjs: a claim about an object wholly inside every read of one place
// must not change with how far the user zoomed. Each window is read again at
// half its width and at twice it, both centred on it, and shifted a quarter of
// its width each way, each at the fold threshold the host would use at that
// width. A
// claim of one read is held to the other wherever its object lies wholly
// inside both windows; claims about the drawn window, a hollow walk or an
// object at a read's edge are left to the wider, deeper and bare reads.
//
// The same object across reads:
//   reference node  the same reference span, exactly
//   node off it     the same breakpoints, length and set of allele lengths
//   link            the same two ends (a reference end by its base)
//   jb2hubs change  the same haplotype, kind and reference span
// A reference node's haplotype count and names on the runs route are held to
// the haplotypes walking 1 bp or more of its span in the other read, whether
// or not the other read cuts the reference there too.

const ZOOM_READS = [
  { name: 'half', win: (w, width) => around(w, width / 2) },
  { name: 'double', win: (w, width) => around(w, width * 2) },
  { name: 'shifted-left', win: (w, width) => shifted(w, -Math.round(width / 4)) },
  { name: 'shifted-right', win: (w, width) => shifted(w, Math.round(width / 4)) },
]

const shifted = (w, by) => ({ refName: w.refName, start: w.start + by, end: w.end + by })

const around = (w, width) => {
  const middle = Math.round((w.start + w.end) / 2)
  return { refName: w.refName, start: middle - Math.round(width / 2), end: middle + Math.round(width / 2) }
}

export const zoomWindows = (w, clamp) => ZOOM_READS.map(z => ({ name: z.name, win: clamp(z.win(w, w.end - w.start)) }))

export const inside = (span, a, b) => !!span && span[0] > Math.max(a.start, b.start) && span[1] < Math.min(a.end, b.end)

// what a read held to another reads as: its claims on objects inside both
const HOLLOW_PARTS = new Set(['placeholder', 'action', 'hollow-title', 'hollow-total', 'hollow-body', 'missed'])
export const zoomable = (claims, a, b) => claims.filter(c => c.scope === 'site' && !HOLLOW_PARTS.has(c.part) && c.kind !== 'ph' && inside(c.span, a, b))

const countOf = text => Number(/^([\d,]+) haplotypes?$/.exec(text)?.[1]?.replaceAll(',', '') ?? Number.NaN)
const namesHeld = (text, walkers) => {
  const more = /^and ([\d,]+) more haplotypes?$/.exec(text)
  return more ? Number(more[1].replaceAll(',', '')) + 8 === walkers.size : text.split(', ').every(name => walkers.has(name))
}

// A node of a haplotype's own is titled "in place of" the reference its haplotypes lack, and "between" two bases
// where one of them does not lack what lies there: it has it elsewhere, in an amount the fold's threshold draws, or
// the read holds one side of the skip. So which is said goes with the fold and the read, and the bases do not
const digits = n => n.toLocaleString('en-US')
const number = text => Number(text.replaceAll(',', ''))
export const lies = text => text.replace(/, between (.+:)([\d,]+) and ([\d,]+)$/, (said, where, a, b) => (number(b) - number(a) > 1 ? `, in place of ${where}${digits(number(a) + 1)}-${digits(number(b) - 1)}` : said))

// a label the layout may leave out for room says nothing by its absence
const mayBeLeftOut = c => c.surface.startsWith('label-') || c.surface.startsWith('figure-')

export function compareZoom(narrow, other, walkers) {
  const byIdent = new Map()
  for (const c of other) {
    const e = byIdent.get(c.ident) ?? new Map()
    e.set(c.part, [...(e.get(c.part) ?? []), c.text])
    byIdent.set(c.ident, e)
  }
  return narrow.map(c => {
    const target = byIdent.get(c.ident)
    const texts = target?.get(c.part)
    const counted = c.kind === 'ref' && walkers && (c.part === 'depth' || c.part === 'names')
    const verdict = counted
      ? (c.part === 'depth' ? countOf(c.text) === walkers(c.span).size : namesHeld(c.text, walkers(c.span)))
        ? 'same'
        : 'differs'
      : !target
        ? 'unmatched'
        : texts?.some(text => lies(text) === lies(c.text))
          ? 'same'
          : texts
            ? 'differs'
            : mayBeLeftOut(c)
              ? 'unmatched'
              : 'absentThere'
    return { c, verdict, matched: target ? 'ident' : 'none', atEdge: false, there: texts ?? [] }
  })
}

// A drawing that folds differences under a threshold says so in its own
// words, or every mark it draws over a folded difference claims more than the
// read shows; the threshold grows with the drawing's span in the plugin and
// panbandage, so the same place draws differently at another zoom
const UNIT = { bp: 1, kb: 1e3, Mb: 1e6 }
const stated = (texts, belowBp) =>
  texts.some(t =>
    [...t.matchAll(/\b(?:under|below|smaller than) ([\d.,]+) ?(bp|kb|Mb)\b/g)].some(m => {
      const bp = Number(m[1].replaceAll(',', '')) * UNIT[m[2]]
      return Math.abs(bp - belowBp) <= Math.max(1, 0.05 * belowBp)
    }),
  )

export const foldScope = (claims, belowBp) => ({
  c: { surface: 'drawing', part: 'fold-scope', text: `folded under ${belowBp} bp`, scope: 'site', kind: 'window', el: 'drawing', span: null },
  verdict: belowBp <= 0 || stated(claims.map(c => c.text), belowBp) ? 'same' : 'differs',
  matched: 'self',
  atEdge: false,
  there: [],
})

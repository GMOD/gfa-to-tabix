// hubsTruth.mjs: the numbers jb2hubs' page shows or speaks for a read, as
// hubsPage.mjs renders them, held to the walk file's own per-haplotype data:
// each haplotype's departures from GRCh38 and the stretches its walks cover,
// as the read gave them (hubs.mjs readForms). Nothing here runs the page's
// code: who a row holds, who is placed, left out or has no call, and every
// share are counted here from the departures alone.
//
// A haplotype, read over a window at the read's floor (which the page states,
// "under 1 kb"):
//   its runs     its departures that change GRCh38's length, turn it or walk
//                it again, with a side of 50 bp or more, joined where one
//                starts under 50 bp past the last, as gfa-tabix documents a
//                change
//   crossing     a run touching the window that runs past one of its edges;
//                what the haplotype does past the edge is unread
//   its changes  each run inside the window whose net length or turned
//                stretch reaches the floor, and each departure of a run that
//                does not with a side of the floor or 1 kb, whichever is more
//                (the page states those too: GSTM1's 18.4 kb skipped and as
//                much run 20 bp on)
//   a site       a stretch where some haplotype's change at the floor lies,
//                overlapping ones merged, which most haplotypes in the window
//                walk whole (outside their crossing runs)
//   placed       "the graph calls" it: the page's own concept, with no
//                definition outside gfa-tabix's code. Held between two:
//                loose, its walks outside its crossing runs overlap the
//                window; strict, they also cover a site whole (or the window
//                has no site)
// The page groups haplotypes by rules of its own, so each count is held
// between two readings of the departures. Strict: a haplotype is surely in a
// row where it is placed strictly, makes each of the row's changes at the
// sizes the row's hovers state (as one joined run, one departure, or every
// departure over the mark's site summed, as the page sums a site up to 1 kb
// wide), has no change of its own the row does not mark, walks every stretch
// most placed haplotypes walk, and no other row could hold it even loosely.
// Loose: it may be in a row where it is placed loosely and makes the row's
// changes within 1 kb more of their marks; and where the count column says
// "haplotypes" and not "haplotypes with exactly these", a change of its own
// that no row marks anywhere (a site most do not walk, which the page does
// not mark) does not keep it out. Every count the page states must lie
// between the two.

const EXCLUDED = ['CHM13#'] // the page leaves the second reference out: it counts 462 of the file's 463
const STRUCTURAL_BP = 50
const STATED_SIDE_BP = 1000
const PLACED_SLACK_BP = 1000

const UNITS = { bp: 1, kb: 1e3, Mb: 1e6 }
// the reference the page's graph cuts past each end of its window, and the
// longest node of the HPRC graphs (vg chop 1024)
const CUT_CONTEXT_BP = 1000
const NODE_BP = 1024
// an amount as bandage-core's gene note writes it: "57.9 kb"
const amount = bp => (bp >= 999_500 ? `${+(bp / 1e6).toFixed(1)} Mb` : bp >= 999.5 ? `${+(bp / 1e3).toFixed(1)} kb` : `${bp} bp`)
const written = n => Number(n.toPrecision(3))
const number = text => Number(String(text).replaceAll(',', ''))

// "29.6–31.3 kb", "950 bp–1.2 kb", "114–115 bp" or "1.2 kb" as the least and
// most it says
const rangeOf = text => {
  const m = /^([\d.]+)(?: (bp|kb|Mb))?(?:–([\d.]+) (bp|kb|Mb))?$/.exec(text)
  const lowUnit = m?.[2] ?? m?.[4]
  return m && lowUnit ? [written(Number(m[1]) * UNITS[lowUnit]), written(m[3] !== undefined ? Number(m[3]) * UNITS[m[4]] : Number(m[1]) * UNITS[lowUnit])] : undefined
}
const within = (n, range) => !!range && written(n) >= range[0] && written(n) <= range[1]

// a change as a hover or a row's name states it: "2.61 kb replaced by 2.61
// kb", "264 bp deletion", "3.81–4.27 kb insertion", "12 kb inversion", "94.1
// kb duplication", a cited allele's "−α3.7 (3.81 kb deletion)"
export const changeSaid = text => {
  const words = /^.* \(([^()]*)\)$/.exec(text)?.[1] ?? text
  const replaced = /^(.+) replaced by (.+)$/.exec(words)
  const named = /^(.+) (deletion|insertion|duplication|inversion)$/.exec(words)
  const said = replaced ? { kind: 'replaced', ref: rangeOf(replaced[1]), alt: rangeOf(replaced[2]) } : named ? { kind: named[2], size: rangeOf(named[1]) } : undefined
  return said && (said.kind === 'replaced' ? said.ref && said.alt : said.size) ? said : undefined
}

const madeAs = (c, said) =>
  said.kind === 'replaced'
    ? within(c.ref, said.ref) && within(c.alt, said.alt)
    : said.kind === 'deletion'
      ? c.alt === 0 && within(c.ref, said.size)
      : said.kind === 'insertion'
        ? c.ref === 0 && within(c.alt, said.size)
        : said.kind === 'inversion'
          ? c.inverted > 0 && within(c.refEnd - c.refStart, said.size)
          : c.repeated > 0 && within(c.delta, said.size)

const structural = d => d.altLength !== d.refEnd - d.refStart || d.invertedBp > 0 || d.repeatedBp > 0
const piece = d => ({ refStart: d.refStart, refEnd: d.refEnd, ref: d.refEnd - d.refStart, alt: d.altLength, delta: d.altLength - (d.refEnd - d.refStart), inverted: d.invertedBp, repeated: d.repeatedBp, parts: [d] })
const runsOf = departures => {
  const runs = []
  for (const d of departures.filter(d => structural(d) && Math.max(d.refEnd - d.refStart, d.altLength) >= STRUCTURAL_BP)) {
    const last = runs.at(-1)
    const p = piece(d)
    if (last && d.refStart - last.refEnd < STRUCTURAL_BP) {
      Object.assign(last, { refEnd: Math.max(last.refEnd, p.refEnd), ref: last.ref + p.ref, alt: last.alt + p.alt, delta: last.delta + p.delta, inverted: last.inverted + p.inverted, repeated: last.repeated + p.repeated, parts: [...last.parts, d] })
    } else runs.push(p)
  }
  return runs
}
const summed = ds => ds.map(piece).reduce((s, p) => ({ refStart: Math.min(s.refStart, p.refStart), refEnd: Math.max(s.refEnd, p.refEnd), ref: s.ref + p.ref, alt: s.alt + p.alt, delta: s.delta + p.delta, inverted: s.inverted + p.inverted, repeated: s.repeated + p.repeated }), { refStart: Infinity, refEnd: -Infinity, ref: 0, alt: 0, delta: 0, inverted: 0, repeated: 0 })

const covers = (spans, a, b) => spans.some(([s, e]) => s <= a && e >= b)
const less = (spans, cuts) => cuts.reduce((out, c) => out.flatMap(([a, b]) => (c.refEnd <= a || c.refStart >= b ? [[a, b]] : [[a, c.refStart], [c.refEnd, b]].filter(([s, e]) => s < e))), spans)
const overlapBp = (spans, a, b) => spans.reduce((n, [s, e]) => n + Math.max(0, Math.min(e, b) - Math.max(s, a)), 0)
const merged = spans =>
  spans
    .toSorted((x, y) => x[0] - y[0])
    .reduce((out, [a, b]) => {
      const last = out.at(-1)
      if (last && a <= last[1]) last[1] = Math.max(last[1], b)
      else out.push([a, b])
      return out
    }, [])
const big = (c, floor) => Math.abs(c.delta) >= floor || c.inverted >= floor

// every haplotype of the read, as the walk file makes it
export function haplotypeFacts(read) {
  const { start, end } = read.window
  const floor = read.floorBp
  const all = [...read.departures.keys()].filter(h => !EXCLUDED.some(p => h.startsWith(p)))
  const facts = new Map(
    all.map(h => {
      const departures = read.departures.get(h) ?? []
      const touching = runsOf(departures).filter(r => r.refEnd >= start && r.refStart <= end)
      const crossing = touching.filter(r => r.refStart < start || r.refEnd > end)
      const inside = touching.filter(r => !crossing.includes(r))
      const changes = inside.flatMap(r => (big(r, floor) ? [r] : r.parts.filter(d => Math.max(d.refEnd - d.refStart, d.altLength) >= Math.max(floor, STATED_SIDE_BP)).map(piece)))
      const covered = read.covered.get(h) ?? []
      const calledSpans = less(covered, crossing)
      return [h, { h, departures: departures.filter(d => structural(d) && d.refStart >= start && d.refEnd <= end), inside, changes, crossing, pastEdge: crossing.some(r => r.ref >= floor || r.alt >= floor), covered, calledSpans, inWindow: overlapBp(calledSpans, start, end) > 0 }]
    }),
  )
  const inWindow = [...facts.values()].filter(f => f.inWindow)
  const walksSite = (f, [a, b]) => covers(f.calledSpans, Math.max(a, start), Math.min(b, end))
  const places = merged(inWindow.flatMap(f => f.changes.map(c => [c.refStart, Math.max(c.refEnd, c.refStart + 1)])))
  const sites = merged(inWindow.flatMap(f => f.changes.filter(c => big(c, floor)).map(c => [c.refStart, Math.max(c.refEnd, c.refStart + 1)]))).filter(site => 2 * inWindow.filter(f => walksSite(f, site)).length >= inWindow.length)
  for (const f of facts.values()) Object.assign(f, { loose: f.inWindow, strict: f.inWindow && (sites.length === 0 || sites.some(site => walksSite(f, site))) })
  // a stretch it does not walk that most placed haplotypes walk, most of
  // those placed loosely and of those placed strictly: `holed` where both
  // say so, `holey` where either does
  const mostOf = placed => {
    const cuts = [...new Set([start, end, ...placed.flatMap(f => f.covered.flat())])].filter(x => x >= start && x <= end).sort((a, b) => a - b)
    return cuts.slice(0, -1).flatMap((a, i) => (2 * placed.filter(f => covers(f.covered, a, cuts[i + 1])).length > placed.length ? [[a, cuts[i + 1]]] : []))
  }
  const most = [mostOf(inWindow), mostOf(inWindow.filter(f => f.strict))]
  for (const f of facts.values()) {
    const holes = most.map(m => m.some(([a, b]) => !covers(f.covered, a, b)))
    Object.assign(f, { holed: holes.every(Boolean), holey: holes.some(Boolean) })
  }
  // a change fewer than 1% of the haplotypes make: as few make one that turns
  // GRCh38 as it does, gains or loses as it does, within 50 bp or a tenth,
  // over a stretch each covering half the other (`rare`), or, loose, within
  // the floor and over any stretch touching its own (`rareLoose`)
  const stated = inWindow.flatMap(f => f.changes.map(c => ({ f, c })))
  const halves = (a, b) => {
    const overlap = Math.min(a.refEnd, b.refEnd) - Math.max(a.refStart, b.refStart)
    return 2 * overlap >= a.refEnd - a.refStart && 2 * overlap >= b.refEnd - b.refStart
  }
  const alike = tight => (a, b) =>
    (a.inverted >= floor) === (b.inverted >= floor) &&
    Math.sign(a.delta) === Math.sign(b.delta) &&
    (tight ? halves(a, b) : a.refStart <= b.refEnd + STRUCTURAL_BP && b.refStart <= a.refEnd + STRUCTURAL_BP) &&
    Math.abs(a.delta - b.delta) <= Math.max(tight ? STRUCTURAL_BP : floor, 0.1 * Math.max(Math.abs(a.delta), Math.abs(b.delta)))
  const few = (c, like) => new Set(stated.filter(o => like(c, o.c)).map(o => o.f.h)).size < all.length / 100
  for (const f of inWindow) Object.assign(f, { rare: f.changes.filter(c => few(c, alike(true))), rareLoose: f.changes.filter(c => few(c, alike(false))) })
  // a haplotype's changes at the places where `changes` lie (stretches where
  // any haplotype's changes overlap) that fewer than 1% make together: as
  // many changes of others there pair one to one with them
  const rareState = (f, changes, loose) => {
    const like = alike(loose)
    const at = places.filter(([a, b]) => changes.some(c => c.refStart <= b && a <= c.refEnd))
    const there = g => g.changes.filter(c => at.some(([a, b]) => c.refStart <= b && a <= c.refEnd))
    const mine = there(f)
    const sharing = inWindow.filter(g => {
      const theirs = there(g)
      return theirs.length === mine.length && mine.every(c => theirs.some(o => like(c, o)))
    })
    return changes.length > 0 && sharing.length < all.length / 100
  }
  // where 2% or more make one change alike, a haplotype makes it, or makes
  // no change there and walks it whole: two that differ so at some place are
  // in different forms
  const common = stated.filter(({ c }) => new Set(stated.filter(o => alike(true)(c, o.c)).map(o => o.f.h)).size >= all.length / 50)
  const commonPlaces = merged(common.map(({ c }) => [c.refStart, Math.max(c.refEnd, c.refStart + 1)]))
  const touches = (c, [a, b], slack) => c.refStart <= b + slack && a <= c.refEnd + slack
  for (const f of inWindow) {
    f.signature = commonPlaces.map(place =>
      f.changes.some(c => touches(c, place, 0) && common.some(o => touches(o.c, place, 0) && alike(true)(c, o.c)))
        ? 'made'
        : !f.changes.some(c => touches(c, place, STRUCTURAL_BP)) && walksSite(f, place)
          ? 'none'
          : '?',
    )
  }
  // a change at a place fewer than half the haplotypes in the window walk
  // whole: no site there tells forms apart, as gfa-tabix keys no site most do
  // not call
  const unwalked = c => 2 * inWindow.filter(g => walksSite(g, [c.refStart, Math.max(c.refEnd, c.refStart + 1)])).length < inWindow.length
  return { all, facts, inWindow, floor, window: read.window, rareState, unwalked }
}

const apartIn = (a, b) => a.some((x, i) => (x === 'made' && b[i] === 'none') || (x === 'none' && b[i] === 'made'))
// how many of these haplotypes surely lie in different forms
const surelyDistinct = haplotypes => haplotypes.reduce((chosen, f) => (chosen.every(g => apartIn(f.signature, g.signature)) ? [...chosen, f] : chosen), []).length

// the page as rows: each row of the map with its hovers, count and share, the
// rows that count the rest, the count column's name, and the sentences
const CHANGE_LOOKS = new Set(['deletion', 'insertion', 'replacement', 'duplication', 'inversion', 'shift'])
export function pageModel(strings) {
  const rows = []
  const rest = []
  let open
  let spoken
  for (const s of strings) {
    const tag = s.place.replace(/@.*$/, '')
    const attr = /@(.*)$/.exec(s.place)?.[1]
    if (tag === 'button.ui-lane' && attr === 'aria-label') spoken = s.text
    else if (tag === 'span.ui-lane-name' && attr === 'title') {
      open = { about: s.text, spoken, marks: [], src: [s] }
      spoken = undefined
      rows.push(open)
    } else if (tag === 'div.ui-lane' && attr === 'title') {
      if (open?.rest && open.name === undefined) {
        open.title = `${open.title}. ${s.text}`
        open.src.push(s)
      } else rest.push((open = { rest: true, title: s.text, src: [s] }))
    } else if (tag === 'span.ui-lane-name' && !attr) {
      if (open && open.name === undefined) {
        open.name = s.text
        open.src.push(s)
      } else rest.push((open = { rest: true, name: s.text, src: [s] }))
    } else if (tag.startsWith('span.ui-mark.') && attr === 'title' && open?.marks) {
      const look = tag.slice('span.ui-mark.'.length)
      open.marks.push({ kind: CHANGE_LOOKS.has(look) ? 'change' : look, title: s.text, at: s.at })
    } else if (tag === 'span.ui-lane-count' && open) {
      open.count = s.text
      open.countS = s
      open.src.push(s)
    } else if (tag === 'span.ui-lane-share' && open) {
      open.share = s.text
      open.shareS = s
      open.src.push(s)
      open = undefined
    } else if (tag === 'span.ui-lane-name' || tag === 'span.ui-tick' || tag === 'span') open = undefined
  }
  const said = place => strings.filter(s => s.place === place).map(s => s.text)
  return {
    rows: rows.filter(r => r.about),
    rest: rest.filter(r => r.name !== 'Genes'),
    exact: said('span').includes('haplotypes with exactly these'),
    live: said('p[aria-live]'),
    hints: said('p.ui-hint'),
    legend: said('li'),
    ticks: strings.filter(s => s.place === 'span.ui-tick'),
  }
}

// where a mark is drawn, in bases of the window the map spans
export const spanOf = (mark, window) => mark.at && [window.start + (mark.at.left / 100) * (window.end - window.start), window.start + ((mark.at.left + mark.at.width) / 100) * (window.end - window.start)]
const near = (c, span, slack) => !span || (c.refStart <= span[1] + slack && span[0] <= c.refEnd + slack)
// how far from its mark a change may lie: 50 bp and a tenth of its size, or,
// loose, 1 kb more
const slackOf = (c, loose) => STRUCTURAL_BP + Math.max(Math.abs(c.delta), c.ref, c.alt) / 10 + (loose ? PLACED_SLACK_BP : 0)

// the ways a haplotype's own departures may make a change the page marks:
// one joined run, one departure, or every departure over the mark's site
// summed, the site as drawn or, loose, 50 bp either side
const readings = (f, span, loose) => [
  ...f.inside,
  ...f.departures.map(piece),
  ...(span && span[1] - span[0] <= STATED_SIDE_BP ? [0, ...(loose ? [STRUCTURAL_BP] : [])].map(slack => summed(f.departures.filter(d => near(d, span, slack)))) : []),
]

export const makes = (f, said, span, loose) => readings(f, span, loose).some(c => near(c, span, slackOf(c, loose)) && madeAs(c, said))

// whether a haplotype walks a site the row marks not aligned: its walks
// outside its crossing runs cover the whole site, within the window, as drawn
// to a bp either way
const walks = (f, [a, b], window, loose) => {
  const [from, to] = [Math.max(Math.round(a), window.start), Math.min(Math.round(b), window.end)]
  return loose ? covers(f.calledSpans, from - 1, to + 1) : covers(f.calledSpans, Math.min(from + 1, to), Math.max(to - 1, from))
}

// a haplotype a row may hold: it makes each of the row's changes at the
// sizes its hovers state, does not walk a site the row marks not aligned, has
// changes by each mark the row says are too rare to name that fewer than 1%
// make together there, and no change of its own the row does not mark;
// loose, where the count column does not say "exactly", one no row marks, or
// a rare one where the row says it groups versions not identical in structure
export const holds = (f, row, page, window, loose) => {
  const changes = row.marks.filter(m => m.kind === 'change').map(m => ({ said: changeSaid(m.title), span: spanOf(m, window) }))
  const unaligned = row.marks.filter(m => m.kind === 'uncalled').map(m => spanOf(m, window))
  const rarer = row.marks.filter(m => m.kind === 'rarer').map(m => spanOf(m, window))
  const own = f.changes.filter(c => !changes.some(m => (loose ? near(c, m.span, slackOf(c, true)) : (near(c, m.span, slackOf(c, false)) && madeAs(c, m.said)) || (near(c, m.span, 0) && makes(f, m.said, m.span, false)))))
  const at = span => own.filter(c => near(c, span, Math.max(PLACED_SLACK_BP, c.ref, c.alt)))
  const unmarked = c => !page.marks.some(span => near(c, span, slackOf(c, true)))
  return (
    (loose ? f.loose : f.strict) &&
    changes.every(m => m.said && makes(f, m.said, m.span, loose)) &&
    unaligned.every(span => !span || !walks(f, span, window, loose)) &&
    (loose
      ? (rarer.length === 0 || (own.length > 0 && (page.rareState(f, own, true) || own.some(c => f.rare.includes(c))))) &&
        (rarer.length > 0 || own.every(c => (!page.exact && unmarked(c)) || (/ versions grouped here/.test(row.about) && (f.rare.includes(c) || page.rareState(f, [c], true)))))
      : rarer.every(span => page.rareState(f, at(span), false)) && own.every(c => rarer.some(span => at(span).includes(c))) && (unaligned.length > 0 || !f.holed))
  )
}

// a haplotype of GRCh38's structure here, or each of whose changes gains or
// loses under the floor: no change of its own, strict, or, loose, only those
// under the floor in net length or that no row marks where the count column
// does not say "exactly"
const referenceLike = (f, page, floor, loose) =>
  loose ? f.loose && f.changes.every(c => !big(c, floor) || (!page.exact && !page.marks.some(span => near(c, span, slackOf(c, true))))) : f.strict && f.changes.length === 0

// the page's share: a nonzero share under 1% reads "<1%", the headline's
// "Under 1%"
const percent = (n, of) => (n > 0 && n < of / 100 ? '<1%' : `${Math.round((100 * n) / of)}%`)
const shareOf = text => (/^(?:<|under )1%$/i.test(text) ? 0.5 : Number(text.replace('%', '')))
const between = (n, [lo, hi]) => n >= lo && n <= hi
const shareRange = ([nlo, nhi], [mlo, mhi]) => {
  const [low, high] = [percent(nlo, mhi), percent(nhi, mlo)].map(shareOf)
  return [Math.min(low, high), Math.max(low, high)]
}
const shareBetween = (text, counts, of) => between(shareOf(text), shareRange(counts, of))
const shareBounds = (text, counts, of) => [shareOf(text), ...shareRange(counts, of)]

// every number the page states for a read, held to the walk file
// which of templates.tsv's page checks a part is
const FAMILY = [
  [/^(?:row|other|left-out|no-call|not-read-whole)/, 'pageRows'],
  [/^(?:headline|reading)/, 'pageSentences'],
  [/^floor$/, 'pageFloor'],
  [/^ruler$/, 'pageRuler'],
  [/^region/, 'pageRegion'],
  [/^gene/, 'pageGenes'],
  [/^abridged/, 'pageAbridged'],
]
export const familyOfPart = part => FAMILY.find(([re]) => re.test(part))?.[1]

// every number the page states for a read, held to the walk file; `shown`
// is the rest of what the page drew: its genes and the region it drew
export function pageTruth(strings, read, shown = {}) {
  const t = haplotypeFacts(read)
  const { all, facts, inWindow, floor, window } = t
  const model = pageModel(strings)
  const page = { ...model, marks: model.rows.flatMap(r => r.marks.filter(m => m.kind !== 'rarer').map(m => spanOf(m, window))), rareState: t.rareState }
  const out = []
  // `bounds`: the number the text states and the least and most the walk
  // file allows it, for the looseness tally
  // `on`: the page's strings it judged, those whose text it is and any named
  const check = (part, text, h, ok, there, bounds, on = []) =>
    out.push({ c: { surface: 'page', part, text, h }, verdict: ok ? 'same' : 'differs', there, family: familyOfPart(part), on: [...strings.filter(s => s.text === text), ...on], ...(bounds ? { bounds } : {}) })
  const held = (n, range) => [n, range[0], range[1]]
  const count = pred => inWindow.filter(pred).length
  const placed = [count(f => f.strict), count(f => f.loose)]
  const isReference = r => r.marks.length === 0
  const rowMay = (r, loose) => f => (isReference(r) ? referenceLike(f, page, floor, loose) && !f.pastEdge && (loose ? !f.holed : !f.holey) : holds(f, r, page, window, loose))
  const rowMust = r => f => rowMay(r, false)(f) && page.rows.every(o => o === r || !rowMay(o, true)(f))
  const inSomeRow = (rows, may) => f => rows.some(r => may(r)(f))
  const marked = page.rows.filter(r => !isReference(r))
  // left out: no change of its own at the floor and in no marked row, with a
  // change running past the window at the floor (past) or else not walking a
  // stretch most walk (partly); the page's grouping alone decides which with
  // a change of their own it leaves out (inside), so those bound it from above
  const apart = (loose, why) => f =>
    referenceLike(f, page, floor, loose) && (loose ? !inSomeRow(marked, rowMust)(f) : !inSomeRow(marked, r => rowMay(r, true))(f)) && (why === 'past' ? f.pastEdge : !f.pastEdge && (loose ? f.holey : f.holed))
  const insideMay = f => f.loose && !inSomeRow(page.rows, rowMust)(f) && f.changes.some(c => big(c, floor))
  // surely left out for a change inside: placed strictly, walking every
  // stretch most walk, each change of its own reaching the floor at a place
  // most do not walk, and in no marked row even loosely. A change most walk
  // past makes a site: made by fewer than 1%, its maker goes to "in no row
  // above" or a row's other-change mark, not left out
  const insideSure = f => f.strict && !f.holey && f.changes.length > 0 && f.changes.every(c => big(c, floor) && t.unwalked(c)) && !inSomeRow(marked, r => rowMay(r, true))(f)
  const leftLo = f => apart(false, 'past')(f) || apart(false, 'partly')(f) || insideSure(f)
  const leftHi = f => apart(true, 'past')(f) || apart(true, 'partly')(f) || insideMay(f)
  const past = [count(apart(false, 'past')), count(apart(true, 'past'))]
  const partly = [count(apart(false, 'partly')), count(apart(true, 'partly'))]
  const inside = [count(insideSure), count(insideMay)]
  const leftOut = [count(leftLo), count(leftHi)]
  const shares = `${placed[0]}–${placed[1]} of ${all.length} placed`
  for (const r of page.rows) {
    // a list of the row's changes ending "+N more" names N besides those it
    // lists, of the row's marks
    const moreHolds = (list, text) => {
      const more = / \+(\d+) more$/.exec(list)
      const listed = list.replace(/ \+\d+ more$/, '').split(', ').length
      if (more) check('row-more', text, r.name, listed + Number(more[1]) === r.marks.length, [`${r.marks.length} marks, ${listed} listed`])
    }
    const range = [count(rowMust(r)), count(rowMay(r, true))]
    const there = [`${range[0]}–${range[1]} hold its changes, ${shares} (floor ${floor} bp)`]
    // the row's hover, and the same words its button speaks
    for (const about of [r.about, ...(r.spoken === undefined ? [] : [r.spoken])]) {
      const m = /, ([\d,]+) of ([\d,]+) haplotypes(?:, (\S+) among them)?(?:, ([\d,]+) versions grouped here)?/.exec(about)
      const n = m ? number(m[1]) : Number.NaN
      check('row-count', about, r.name, between(n, range) && (r.count === undefined || number(r.count) === n), there, held(n, range), r.countS ? [r.countS] : [])
      check('row-of', about, r.name, !!m && between(number(m[2]), placed), [shares], m && held(number(m[2]), placed))
      const f = m?.[3] ? facts.get(m[3]) : undefined
      if (m?.[3]) check('row-member', about, m[3], !!f && rowMay(r, true)(f), [`${m[3]}: ${f?.changes.map(c => `${c.ref}>${c.alt}@${c.refStart}`).join(' ') || 'no change'}`])
      // the changes the row's name and its hover list, as {hap}'s own walk
      // makes them
      const listed = about.replace(/, [\d,]+ of [\d,]+ haplotypes.*$/, '').split(/: |, /)
      const tokens = [...listed, ...r.marks.filter(k => k.kind === 'change').map(k => k.title)].map(text => text.replace(/ \+\d+ more$/, '')).filter(changeSaid)
      const markOf = token => r.marks.find(k => k.title === token || k.title.endsWith(`(${token})`))
      for (const token of f ? tokens : []) check('row-sizes', token, m[3], makes(f, changeSaid(token), markOf(token) && spanOf(markOf(token), window), true), [`${m[3]}'s own: ${f.changes.map(c => `${c.ref}>${c.alt}`).join(', ')}`])
      for (const said of about.replace(/, [\d,]+ of [\d,]+ haplotypes.*$/, '').split(': ')) moreHolds(said, about)
      if (m?.[4]) {
        const structures = new Set(inWindow.filter(rowMay(r, true)).map(f => f.changes.map(c => `${c.refStart}:${c.ref}>${c.alt}`).sort().join(' ')))
        const versions = [surelyDistinct(inWindow.filter(rowMust(r))), structures.size]
        check('row-versions', about, r.name, number(m[4]) >= 2 && between(number(m[4]), versions), [`${versions[0]} surely apart among the ${range[0]} it surely holds, ${versions[1]} structures among the ${range[1]} it may hold`], held(number(m[4]), versions))
      }
    }
    if (r.name !== undefined) moreHolds(r.name, r.name)
    // no two rows have the same written name
    if (r.name !== undefined) check('row-name', r.name, r.name, page.rows.filter(o => o.name === r.name).length === 1, [`${page.rows.filter(o => o.name === r.name).length} rows of this name`])
    if (r.share !== undefined) check('row-share', `${r.name}: ${r.share}`, r.name, shareBetween(r.share, range, placed), there, shareBounds(r.share, range, placed), [r.shareS])
  }
  // each size the page states as its floor ("under 1 kb", "1 kb or more") is
  // the read's floor, written as the page writes sizes, to two figures
  const floorSaid = floor >= 1e6 ? `${Number((floor / 1e6).toPrecision(2))} Mb` : floor >= 1000 ? `${Number((floor / 1000).toPrecision(2))} kb` : `${floor} bp`
  const floorTexts = [...page.rows.flatMap(r => [{ text: r.about }, ...(r.name === undefined ? [] : [{ text: r.name }])]), ...model.rest.flatMap(r => [{ text: r.name ?? '', on: r.src }, { text: r.title ?? '', on: r.src }]), ...model.live.map(text => ({ text })), ...model.hints.map(text => ({ text }))]
  for (const { text, on } of floorTexts) {
    for (const m of text.matchAll(/\b(?:under|of) ([\d.]+ (?:bp|kb|Mb))(?: or more)?\b/g)) if (/under|or more/.test(m[0])) check('floor', text, 'floor', m[1] === floorSaid, [`floor ${floorSaid}`], [floor, floor, floor], on)
  }
  // each ruler tick, in Mb, is the base where it is drawn across the window
  // the read spans, to the figures it writes
  for (const { text, at } of model.ticks.filter(t => /^[\d.]+$/.test(t.text))) {
    const drawn = at && window.start + (at.left / 100) * (window.end - window.start)
    const slack = 0.5 * 10 ** (6 - (text.split('.')[1]?.length ?? 0)) + 1
    check('ruler', text, 'ruler', drawn !== undefined && drawn >= window.start && drawn <= window.end && Math.abs(Number(text) * 1e6 - drawn) <= slack, [`drawn at ${drawn === undefined ? 'no place' : Math.round(drawn)} of ${window.start}-${window.end}`], drawn !== undefined && [Number(text) * 1e6, drawn - slack, drawn + slack])
  }
  for (const r of model.rest) {
    const n = r.count === undefined ? undefined : number(r.count)
    if (r.name === 'in no row above') {
      // exactly those placed, as each row's "of M" says, less the rows'
      // counts and the left-out row's, each held to the walk file above
      const of = [...new Set(page.rows.map(o => /, [\d,]+ of ([\d,]+) haplotypes/.exec(o.about)?.[1]).filter(Boolean).map(number))]
      const leftOutCount = model.rest.filter(o => /^(?:change of .* not split out|not split into rows|aligned to only part of this window)$/.test(o.name ?? '')).reduce((k, o) => k + number(o.count ?? 0), 0)
      const rest = of.length === 1 ? of[0] - page.rows.reduce((k, o) => k + number(o.count ?? 0), 0) - leftOutCount : Number.NaN
      const there = [`${of.join(' or ')} placed less the rows' ${page.rows.reduce((k, o) => k + number(o.count ?? 0), 0)} and ${leftOutCount} left out: ${rest}`]
      check('other', `${r.name}: ${r.count}`, 'other', n === rest, there, [n, rest, rest], r.src)
      if (r.share !== undefined) check('other-share', `${r.name}: ${r.share}`, 'other', r.share === percent(rest, of[0]), there, [shareOf(r.share), shareOf(percent(rest, of[0])), shareOf(percent(rest, of[0]))], r.src)
    } else if (/^(?:change of .* not split out|not split into rows|aligned to only part of this window)$/.test(r.name ?? '')) {
      const there = [`${leftOut[0]}–${leftOut[1]} left out: past ${past[0]}–${past[1]}, partly ${partly[0]}–${partly[1]}, inside ${inside[0]}–${inside[1]}`]
      check('left-out', `${r.name}: ${r.count}`, 'left-out', n !== undefined && between(n, leftOut), there, n !== undefined && held(n, leftOut), r.src)
      if (r.share !== undefined) check('left-out-share', `${r.name}: ${r.share}`, 'left-out', shareBetween(r.share, leftOut, placed), there, shareBounds(r.share, leftOut, placed), r.src)
      const reasons = (r.title ?? '').replace(/^Not split into rows: /, '').split('. ')[0].split(/, | and /)
      const said = words => Number(/^(\d+) /.exec(reasons.find(p => words.test(p)) ?? '')?.[1] ?? 0)
      check('left-out-past', r.title, 'past', between(said(/running past this window/), past), there, held(said(/running past this window/), past), r.src)
      check('left-out-partly', r.title, 'partly', between(said(/aligned to only part/), partly), there, held(said(/aligned to only part/), partly), r.src)
      check('left-out-inside', r.title, 'inside', between(said(/inside this window/), inside), there, held(said(/inside this window/), inside), r.src)
    } else if (/ (?:with no call|not read whole) here$/.test(r.name ?? '')) {
      const crossing = / not read whole here$/.test(r.name)
      const unplaced = [all.filter(h => !facts.get(h).loose && facts.get(h).crossing.length > 0 === crossing).length, all.filter(h => !facts.get(h).strict && facts.get(h).crossing.length > 0 === crossing).length]
      const there = [`${unplaced[0]}–${unplaced[1]} of ${all.length}, ${shares}`]
      const part = crossing ? 'not-read-whole' : 'no-call'
      check(part, r.name, part, between(number(r.name.split(' ')[0]), unplaced), there, held(number(r.name.split(' ')[0]), unplaced), r.src)
      const m = /^(?:No call for )?([\d,]+) of ([\d,]+) haplotypes .*shares are of the other ([\d,]+)$/.exec(r.title ?? '')
      check(`${part}-title`, r.title ?? '', part, !!m && between(number(m[1]), unplaced) && number(m[2]) === all.length && between(number(m[3]), placed), there, m && held(number(m[1]), unplaced), r.src)
    }
  }
  // the region the page names is the window the reader read; where it says
  // haplotypes' changes run past a region, that is the window asked, the
  // reader read past it, and some haplotype's run crosses its edge
  const regionOf = text => {
    const m = /[\w.-]+:([\d,]+)-([\d,]+)/.exec(text)
    return m && { start: number(m[1]) - 1, end: number(m[2].replace(/,$/, '')) }
  }
  const isWindow = (r, w) => !!r && !!w && r.start === w.start && r.end === w.end
  const regions = [...strings.filter(s => s.place === 'h2' || (s.place === 'img@alt' && /^Graph of /.test(s.text))).map(s => s.text), ...model.live.slice(0, 1).filter(t => /^[\w.-]+:[\d,]+-[\d,]+\.$/.test(t))]
  for (const text of regions) check('region', text, 'region', isWindow(regionOf(text), window), [`read ${window.start}-${window.end}`])
  const asked = read.asked
  // every departure, of any size, joined where one starts under 50 bp past
  // the last: a run of small ones may cross the edge
  const joinedAll = ds => ds.toSorted((x, y) => x.refStart - y.refStart).reduce((out, d) => {
    const last = out.at(-1)
    if (last && d.refStart - last.refEnd < STRUCTURAL_BP) last.refEnd = Math.max(last.refEnd, d.refEnd)
    else out.push({ refStart: d.refStart, refEnd: d.refEnd })
    return out
  }, [])
  const crossesAsked = !!asked && all.some(h => joinedAll(read.departures.get(h) ?? []).some(r => (r.refStart < asked.start && r.refEnd > asked.start) || (r.refStart < asked.end && r.refEnd > asked.end)))
  for (const text of model.hints.filter(t => / run past .* so the map reads on /.test(t))) {
    check('region-widened', text, 'region', isWindow(regionOf(text), asked) && (window.start < asked.start || window.end > asked.end) && crossesAsked, [`asked ${asked?.start}-${asked?.end}, read ${window.start}-${window.end}, ${crossesAsked ? 'a run crosses its edge' : 'no run crosses its edge'}`])
  }
  const sentences = [...new Set([...model.live.slice(1), ...model.hints])]
  // the haplotypes of GRCh38's structure, as the reference row would hold
  // them whether or not the page draws one
  const refRow = page.rows.find(isReference) ?? { marks: [] }
  const refCount = [count(rowMust(refRow)), count(rowMay(refRow, true))]
  // a rare change of its own, or a combination of changes fewer than 1%
  // share: "a structure here that fewer than 1% share", where the sentence
  // gives no reason of the floor
  const combination = f => f.changes.map(c => `${Math.sign(c.delta)}:${written(Math.abs(c.delta))}`).sort().join(' ')
  const combos = new Map()
  for (const f of inWindow.filter(f => f.strict)) combos.set(combination(f), (combos.get(combination(f)) ?? 0) + 1)
  const rareSure = f => f.strict && f.rareLoose.some(c => big(c, floor))
  const rareMay = f => f.loose && (f.rare.length > 0 || (f.changes.length > 0 && (combos.get(combination(f)) ?? 0) < all.length / 100))
  const rareApart = [count(f => rareSure(f) && !leftHi(f)), count(f => rareMay(f) && !leftLo(f))]
  const rareStated = sentences.some(text => / a structure here that fewer than 1% share\.$/.test(text))
  for (const text of sentences) {
    const headShare = /^(?:In )?([Uu]nder 1%|\d+%) of haplotypes here/.exec(text)
    const none = /^(?:In no|No) haplotype here/.test(text)
    const headApart = /^(\d+%|<1%) (?:have a change of|are not split into rows|are aligned to only part)/.exec(text)
    const everyone = /^In the graph's ([\d,]+) haplotypes here, each change gains or loses under/.exec(text) ?? /^The graph's ([\d,]+) haplotypes share GRCh38's structure here/.exec(text)
    const some = /^In ([\d,]+) of the ([\d,]+) haplotypes the graph calls here, each change gains or loses under/.exec(text) ?? /^In ([\d,]+) of the graph's ([\d,]+) haplotypes here, each change gains or loses under/.exec(text)
    const sharing = /^([\d,]+) of the ([\d,]+) haplotypes the graph calls here share /.exec(text) ?? /^([\d,]+) of the graph's ([\d,]+) haplotypes share /.exec(text)
    const ofAll = /^(?:In )?[\d,]+ of the graph's /.test(text)
    // "The other 3 have …", "The other haplotype has …", "The other,
    // HG04115#2, has …", where "has a 2.88 kb deletion" is a change inside
    const oneReason = /^The other(?: ([\d,]+)| haplotype|, ([^,]+),) ((?:has|have|is|are) .+)\.$/.exec(text)
    const stated = oneReason && changeSaid(/^has an? (.+)$/.exec(oneReason[3])?.[1] ?? '')
    const one = oneReason && (oneReason[1] ?? '1')
    const reasons = /^Of the other ([\d,]+), (.+)\.$/.exec(text)
    const setApart = oneReason ? [one, [`${one} ${stated ? 'has a change inside this window' : oneReason[3]}`]] : reasons ? [reasons[1], reasons[2].split(/, | and /)] : undefined
    const noCall = /^The graph has no call for ([\d,]+)\.$/.exec(text)
    const notWhole = /^([\d,]+) (?:is|are) not read whole here\.$/.exec(text)
    if (headShare || none) check('headline-share', text, 'headline', none ? refCount[0] === 0 : shareBetween(headShare[1], refCount, placed), [`${refCount[0]}–${refCount[1]} with GRCh38's structure, ${shares}`], none ? held(0, refCount) : shareBounds(headShare[1], refCount, placed))
    if (headApart) check('headline-left-out', text, 'headline', shareBetween(headApart[1], leftOut, placed), [`${leftOut[0]}–${leftOut[1]} left out, ${shares}`], shareBounds(headApart[1], leftOut, placed))
    if (everyone || some || sharing) {
      // the sentence's haplotypes each make no change at the floor: every
      // placed haplotype that makes one is among those it sets apart
      const shown = everyone ? [number(everyone[1]), number(everyone[1])] : (some ?? sharing).slice(1, 3).map(number)
      const making = inWindow.filter(f => f.strict && f.changes.some(c => Math.abs(c.delta) >= floor))
      check('reading-placed', text, 'reading', between(shown[1], placed) && (!(everyone || ofAll) || shown[1] === all.length), [shares], held(shown[1], placed))
      const apartRange = [leftOut[0], leftOut[1] + (rareStated ? rareApart[1] : 0)]
      check('reading-compared', text, 'reading', everyone ? leftOut[0] === 0 : between(shown[1] - shown[0], apartRange), [`${apartRange[0]}–${apartRange[1]} set apart`], held(shown[1] - shown[0], apartRange))
      if (!sharing) check('reading-under', text, 'reading', making.length <= shown[1] - shown[0], [`${making.length} placed make a change of ${floor} bp or more`, ...making.slice(0, 3).map(f => `${f.h}: ${f.changes.filter(c => Math.abs(c.delta) >= floor).map(c => `${c.ref} bp replaced by ${c.alt} bp at ${c.refStart}`).join(', ')}`)])
    }
    if (setApart) {
      const [total, parts] = setApart
      const said = words => Number(/^([\d,]+) /.exec(parts.find(p => words.test(p)) ?? '')?.[1]?.replaceAll(',', '') ?? 0)
      const rare = said(/ a structure here that fewer than 1% share$/)
      const sum = parts.reduce((k, p) => k + number(/^([\d,]+) /.exec(p)?.[1] ?? Number.NaN), 0)
      check('reading-apart', text, 'reading', sum === number(total) && between(number(total) - rare, leftOut) && between(said(/running past/), past) && between(said(/only part/), partly) && between(said(/inside/), inside) && (rare === 0 || between(rare, rareApart)), [`${leftOut[0]}–${leftOut[1]}: past ${past[0]}–${past[1]}, partly ${partly[0]}–${partly[1]}, inside ${inside[0]}–${inside[1]}; rare and not left out ${rareApart[0]}–${rareApart[1]}`], held(number(total) - rare, leftOut))
      // the one it names is set apart for the reason it gives
      const name = oneReason?.[2]
      const f = name === undefined ? undefined : facts.get(name)
      const why = oneReason?.[3] ?? ''
      if (name !== undefined)
        check('reading-named', text, name, number(total) === 1 && !!f && (stated ? f.changes.some(c => big(c, floor) && madeAs(c, stated)) : /running past/.test(why) ? f.pastEdge : / inside this window$/.test(why) ? f.changes.some(c => big(c, floor)) : /only part/.test(why) ? f.holey : / fewer than 1% share$/.test(why) ? rareMay(f) : false), [`${name}: ${f ? `${f.changes.map(c => `${c.ref} bp replaced by ${c.alt} bp at ${c.refStart}`).join(', ') || 'no change'}${f.pastEdge ? ', a run past the edge' : ''}${f.holey ? ', a stretch most walk unwalked' : ''}` : 'not in the read'}`])
    }
    const unplacedOf = crossing => [all.filter(h => !facts.get(h).loose && facts.get(h).crossing.length > 0 === crossing).length, all.filter(h => !facts.get(h).strict && facts.get(h).crossing.length > 0 === crossing).length]
    if (noCall) check('reading-no-call', text, 'reading', between(number(noCall[1]), unplacedOf(false)), [`${unplacedOf(false).join('–')}`], held(number(noCall[1]), unplacedOf(false)))
    if (notWhole) check('reading-not-whole', text, 'reading', between(number(notWhole[1]), unplacedOf(true)), [`${unplacedOf(true).join('–')}`], held(number(notWhole[1]), unplacedOf(true)))
  }
  // a gene the drawing holds only part of says how much of it: the stretch
  // the drawn reference walks, at least the gene within the window drawn and
  // at most within the cut's 1 kb either side and a node of up to 1,024 bp
  // past that, of the annotation's own length, both as bandage-core writes
  // an amount
  const drawn = shown.drawnRegion
  for (const s of strings.filter(x => x.place === 'svg text' && / · [\d.]+(?: (?:bp|kb|Mb))? of [\d.]+ (?:bp|kb|Mb)$/.test(x.raw ?? ''))) {
    const m = /^(.+) · ([\d.]+)(?: (bp|kb|Mb))? of ([\d.]+) (bp|kb|Mb)$/.exec(s.raw)
    const gene = (shown.genes ?? []).find(g => g.symbol === m[1])
    const unit = UNITS[m[3] ?? m[5]]
    const heldBp = Number(m[2]) * unit
    const overlap = (a, b) => (gene ? Math.max(0, Math.min(gene.end, b) - Math.max(gene.start, a)) : Number.NaN)
    const reach = CUT_CONTEXT_BP + NODE_BP
    const span = drawn ? [overlap(drawn.start, drawn.end) - unit / 20, overlap(drawn.start - reach, drawn.end + reach) + unit / 20] : [Number.NaN, Number.NaN]
    check('gene-coverage', s.text, m[1], !!gene && amount(gene.end - gene.start) === `${m[4]} ${m[5]}` && between(heldBp, span), [gene ? `${m[1]} ${gene.start}-${gene.end}, ${amount(gene.end - gene.start)}; drawn ${drawn?.start}-${drawn?.end}` : `no gene ${m[1]} on the page`], [heldBp, ...span])
  }
  // the abridged fold counts the haplotypes it lists
  for (const s of strings.filter(x => x.place === 'summary' && /^[\d,]+ haplotypes? (?:is|are) only partly loaded here: /.test(x.text))) {
    const chips = strings.filter(x => x.place === 'button.ui-chip-btn').length
    const n = number(/^([\d,]+) /.exec(s.text)?.[1] ?? Number.NaN)
    check('abridged', s.text, 'abridged', n === chips, [`${chips} haplotypes listed`], [n, chips, chips])
  }
  return out
}

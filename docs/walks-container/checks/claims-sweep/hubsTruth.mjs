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
//   its changes  each run inside the window with a side at the floor, one
//                change of its summed sides (GSTM1's 18.4 kb skipped and as
//                much run 20 bp on: 18,445 bp replaced by 18,447 bp)
//   a site       a stretch where some haplotype's change at the floor lies,
//                overlapping ones merged, which most haplotypes in the window
//                walk whole (outside their crossing runs)
//   placed       "the graph calls" it: the page's own concept, with no
//                definition outside gfa-tabix's code. Held between two:
//                loose, its walks outside its crossing runs overlap the
//                window; strict, they also cover a site whole (or the window
//                has no site)
// Where the page draws a map, each row is held exactly (rowsTruth): its
// members, as the page's own data gives them (hubsPage.mjs), are one group of
// haplotypes whose lists, written here by writtenLists from the walk file,
// are identical, and its name is that list; the reference row is the empty
// list less those left out, "in no row above" the rest. Where no map is drawn,
// the reading sentence's counts are held between the strict and loose
// readings of the haplotypes above.

const EXCLUDED = ['CHM13#'] // the page leaves the second reference out: it counts 462 of the file's 463
const STRUCTURAL_BP = 50
const PLACED_SLACK_BP = 1000
// one change's breakpoints jitter between assemblies: truvari bench matches
// calls whose starts and ends lie within its default refdist, 500 bp
const SAME_CHANGE_BP = 500
// jb2hubs' word for a place a haplotype has no call at
const NO_CALL = 'no call'
// its words for one left out for such a place, "no call at part of this
// window", and its words before them, "aligned to only part of this window"
const NO_CALL_PART = /(?:no call at|aligned to only) part of this window/
// a map draws every row besides the reference's where there are at most this
// many lists of the fewest carriers or more, else the commonest 7
const COMPLETE_ROWS = 10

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
// its runs as gfa-tabix documents joinDepartures (joinedOf below): a piece
// under 50 bp on both sides joins only another such
const runsOf = departures => joinedOf(departures).map(r => ({ ...r, repeated: r.parts.reduce((n, d) => n + d.repeatedBp, 0) }))
export const runsOfDepartures = departures => runsOf(departures)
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
// a change of the floor or more: a side of it at the floor
const reaches = (c, floor) => Math.max(c.ref, c.alt) >= floor
// a departure of the reference's length joins no run: a run of its own
const sameLength = departures => departures.filter(d => !structural(d)).map(d => ({ ...piece(d), alone: true }))
// a run's changes as the page lists them: the run where a side of it reaches
// the floor, else none
const listedOf = (r, floor) => (reaches(r, floor) ? [r] : [])

// every haplotype of the read, as the walk file makes it
export function haplotypeFacts(read) {
  const { start, end } = read.window
  const floor = read.floorBp
  const all = [...read.departures.keys()].filter(h => !EXCLUDED.some(p => h.startsWith(p)))
  const facts = new Map(
    all.map(h => {
      const departures = read.departures.get(h) ?? []
      const touching = [...runsOf(departures), ...sameLength(departures)].filter(r => r.refEnd >= start && r.refStart <= end)
      const crossing = touching.filter(r => r.refStart < start || r.refEnd > end)
      const inside = touching.filter(r => !crossing.includes(r))
      const changes = inside.flatMap(r => listedOf(r, floor))
      const covered = read.covered.get(h) ?? []
      const calledSpans = less(covered, [...crossing, ...departures.filter(d => d.loaded === false)])
      // strict: a stretch it passes twice running past an edge has no call at any place it touches, as gfa-tabix's
      // calledOver has it, so one passing the whole window twice has none in it
      const twiceAcross = (read.passedTwice?.get(h) ?? []).filter(([s, e]) => s <= start || e >= end).map(([s, e]) => ({ refStart: s, refEnd: e }))
      const strictSpans = less(calledSpans, twiceAcross)
      return [h, { h, departures: departures.filter(d => structural(d) && d.refStart >= start && d.refEnd <= end), inside, changes, crossing, pastEdge: crossing.some(r => r.ref >= floor || r.alt >= floor), covered, calledSpans, strictSpans, inWindow: overlapBp(calledSpans, start, end) > 0 }]
    }),
  )
  const inWindow = [...facts.values()].filter(f => f.inWindow)
  const walksSite = (f, [a, b]) => covers(f.calledSpans, Math.max(a, start), Math.min(b, end))
  const places = merged(inWindow.flatMap(f => f.changes.map(c => [c.refStart, Math.max(c.refEnd, c.refStart + 1)])))
  const sites = merged(inWindow.flatMap(f => f.changes.filter(c => big(c, floor)).map(c => [c.refStart, Math.max(c.refEnd, c.refStart + 1)]))).filter(site => 2 * inWindow.filter(f => walksSite(f, site)).length >= inWindow.length)
  for (const f of facts.values()) Object.assign(f, { loose: f.inWindow, strict: f.inWindow && overlapBp(f.strictSpans, start, end) > 0 && (sites.length === 0 || sites.some(site => covers(f.strictSpans, Math.max(site[0], start), Math.min(site[1], end)))) })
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

// What a walk row of the page is, by this file's own reading of the walk file
// (nothing of the page's code), for the exact member check:
//   joined       departures that change GRCh38's length, turn it or walk it
//                again, joined where one starts under 50 bp past the last; one
//                under 50 bp on both sides joins only another such, as
//                gfa-tabix documents joinDepartures, so a repeat's change in
//                small pieces adds up
//   touching     a run covering some of the window, or a point in it; one that
//                ends where the window starts does not touch it
//   a change     a joined run touching the window, read whole, with a side
//                at the floor, written from its summed sides, so a run reads
//                the same wherever the window cuts it
//   read whole   a run past an edge is read whole where the haplotype's walk
//                runs on 50 bp past its far end, in the window's read or in a
//                second read of the walk file that spans it and 50 bp either
//                side (read.edges: one over the runs past the window's start
//                its read stops short of, one over those past its end, as the
//                page states its own), there only where the run that read
//                joins spans at most EDGE_READ_BP with 50 bp either side; it
//                is then that run, the one holding its departures, floor and
//                sides. A run the window's read holds whole is sized by a
//                wider read of it (read.wide). A run touching the window with a
//                departure over contig the read did not load (`loaded: false`)
//                is never read whole. A haplotype with one not read whole is
//                in no row: it is not read whole here
//   written      sizes to two significant figures ("54 kb", "2.6 kb"), a
//                rounded three-digit bp size marked "~" ("~570 bp"); a
//                deletion or an insertion only where one side is 0 bp, else "A
//                replaced by B"; a run turning the floor with a net under it
//                its stretch's "inversion"; a run past an edge adds ", starting
//                before this window", ", ending after this window" or both
//   places       each change's stretch within the window, a point taking 1 bp
//                (one at the window's end its last base), overlapping ones of
//                every placed haplotype merged
//   no call      a place the haplotype's covered spans do not span whole
//                (no path of it covers the place, or two do: gfa-tabix's
//                `covered` leaves both out), or one a stretch it passes twice
//                touches (`passedTwice`: a tandem copy, the walk file's own
//                count of its passes), unless the place holds that whole
//                stretch clear of the window's edges: the graph has two
//                answers for it there, not one
//   a spot       of the changes of every placed haplotype at one place
//                written alike, those whose starts and whose ends all lie
//                within SAME_CHANGE_BP, the stretch of the first of them by
//                start
//   a list       its changes at each place in place order, words then spot
//                sorted within a place, two alike at different spots apart; a
//                place it does not cover is "no call" there
//   an allele    a change inside the window whose every member's own change is
//                of the allele's kind (a gain only an insertion, a loss only a
//                deletion), within 1 kb of it and of its size within a tenth,
//                reads as the allele's name; lists then identical are one group
//   placed       as gfa-tabix's structuralForms places them (the reader's, not
//                the page's), less those not read whole
//   left out     a haplotype with an empty list whose walks leave a stretch
//                more than half the placed haplotypes walk, read whole or
//                not, or more than half of those read whole
const twoFigures = n => {
  const r = Number(n.toPrecision(2))
  return r >= 1e6 ? `${Number((r / 1e6).toPrecision(2))} Mb` : r >= 1000 ? `${Number((r / 1e3).toPrecision(2))} kb` : r >= 100 ? `~${r} bp` : `${r} bp`
}
const edgeWords = c => (c.before && c.after ? ', starting before and ending after this window' : c.before ? ', starting before this window' : c.after ? ', ending after this window' : '')
const wordsOf = c => `${c.inv ? `${twoFigures(c.refEnd - c.refStart)} inversion` : c.ref === 0 ? `${twoFigures(c.alt)} insertion` : c.alt === 0 ? `${twoFigures(c.ref)} deletion` : `${twoFigures(c.ref)} replaced by ${twoFigures(c.alt)}`}${edgeWords(c)}`

// joined as gfa-tabix documents it: small with small, the rest with the rest
const changing = d => d.altLength !== d.refEnd - d.refStart || d.invertedBp > 0 || d.repeatedBp > 0
const small = d => d.refEnd - d.refStart < STRUCTURAL_BP && d.altLength < STRUCTURAL_BP
const joinAll = ds => {
  const runs = []
  for (const d of ds) {
    const last = runs.at(-1)
    if (last && d.refStart - last.refEnd < STRUCTURAL_BP) {
      last.parts.push(d)
      last.refEnd = Math.max(last.refEnd, d.refEnd)
    } else runs.push({ refStart: d.refStart, refEnd: d.refEnd, parts: [d] })
  }
  return runs.map(r => ({ ...r, ref: r.parts.reduce((n, d) => n + d.refEnd - d.refStart, 0), alt: r.parts.reduce((n, d) => n + d.altLength, 0), inverted: r.parts.reduce((n, d) => n + d.invertedBp, 0), delta: r.parts.reduce((n, d) => n + d.altLength - (d.refEnd - d.refStart), 0) }))
}
export const joinedOf = departures => {
  const ds = departures.filter(changing).toSorted((a, b) => a.refStart - b.refStart)
  return [...joinAll(ds.filter(small)), ...joinAll(ds.filter(d => !small(d)))].sort((a, b) => a.refStart - b.refStart || a.refEnd - b.refEnd)
}
const touchesWin = (r, win) => (r.refStart === r.refEnd ? r.refStart >= win.start && r.refStart <= win.end : r.refEnd > win.start && r.refStart < win.end)

// whether a haplotype's own change, read whole, is an allele's change d: of
// its kind, of its size within a tenth, and within 1 kb of the place d is
// stated at, else of the allele's span
const isAllele = (c, a, d) => {
  const size = d.gain ? c.alt : c.ref
  const near = d.at === undefined ? a.start - 1000 <= c.refEnd && c.refStart <= a.end + 1000 : Math.abs(c.refStart - d.at) <= 1000 && Math.abs(c.refEnd - d.at) <= 1000
  return !c.inv && (d.gain ? c.ref === 0 : c.alt === 0) && near && Math.abs(d.bp - size) <= 0.1 * Math.max(d.bp, size)
}
// the cited allele a haplotype's own change inside the window is, by name, in
// the page's order: a row naming it says nothing of the window's edges
const alleleOf = (c, alleles) => (c.before || c.after ? undefined : alleles.flatMap(a => a.drawn.filter(d => isAllele(c, a, d)).map(d => d.label)).at(0))

// the longest a run past an edge may span, 50 bp either side, for the page to
// read it again: half its widest window, 150 kb
export const EDGE_READ_BP = 75_000
// a run with the join distance either side: what a second read must span to
// hold it whole
export const reachOf = r => [Math.max(0, r.refStart - STRUCTURAL_BP), r.refEnd + STRUCTURAL_BP]
export const spansAtMost = r => reachOf(r)[1] - reachOf(r)[0] <= EDGE_READ_BP
const walkedPast = (r, covered, win) =>
  (r.refStart >= win.start || covered.some(([a, b]) => a <= r.refStart - STRUCTURAL_BP && b >= r.refStart)) && (r.refEnd <= win.end || covered.some(([a, b]) => a <= r.refEnd && b >= r.refEnd + STRUCTURAL_BP))
const sameDeparture = (a, b) => a.refStart === b.refStart && a.refEnd === b.refEnd && a.altLength === b.altLength && a.invertedBp === b.invertedBp && a.repeatedBp === b.repeatedBp
// the wider read's run that is a run of the window's read holds each of its
// departures: a run of the other size class may span it and be another
const heldIn = (w, r) => r.parts.every(d => w.parts.some(p => sameDeparture(p, d)))
// a run with a departure over contig its read did not load (gfa-tabix's
// `loaded: false`) states no change: its sides are sums over unread contig
const unloaded = r => r.parts.some(d => d.loaded === false)
// a run past an edge as read whole, with whether a second read gave it: in
// the window's read, sized by the wider read's run of it, else as a second
// read spanning its reach joins it, where that spans at most EDGE_READ_BP and
// that read's walk runs on past it; undefined where neither
export function wholeRun(read, h, r) {
  const win = read.window
  const [from, to] = reachOf(r)
  const sized = joinedOf(read.wide?.get(h) ?? []).filter(w => heldIn(w, r) && !unloaded(w))
  const walked = (read.edges ?? [])
    .filter(e => e.start <= from && e.end >= to)
    .flatMap(e => joinedOf(e.departures.get(h) ?? []).filter(w => heldIn(w, r) && !unloaded(w) && spansAtMost(w) && walkedPast(w, e.covered.get(h) ?? [], win)))
    .at(0)
  return walkedPast(r, read.covered.get(h) ?? [], win) ? (sized.length > 0 ? { run: sized[0], wideRead: true } : { run: r, wideRead: false }) : walked ? { run: walked, wideRead: true } : undefined
}

// whether a haplotype has a call over a place: one of its covered spans holds
// it whole, each stretch it passes twice that touches it lies inside it,
// clear of the window's edges, and no departure over contig its read did not
// load touches it, a point at either end included
const calledAt = (covered, twice, [a, b], win, departures = []) => covers(covered, a, b) && twice.every(([s, e]) => e <= a || s >= b || (s >= a && e <= b && s > win.start && e < win.end)) && departures.every(d => d.loaded !== false || d.refEnd < a || d.refStart > b)
// the stretches of a window more than half of `walks` (each haplotype's
// covered spans) walk, between their covered ends
const mostWalk = (walks, win) => {
  const cuts = [...new Set([win.start, win.end, ...walks.flatMap(covered => covered.flat())])].filter(x => x >= win.start && x <= win.end).sort((a, b) => a - b)
  return cuts.slice(0, -1).flatMap((a, i) => (2 * walks.filter(covered => covers(covered, a, cuts[i + 1])).length > walks.length ? [[a, cuts[i + 1]]] : []))
}

export function writtenLists(read, alleles = []) {
  const win = read.window
  const floor = read.floorBp
  // a run's change, wherever the window cuts it, as listedOf() has it, with
  // its departures and which edges it runs past
  const changesOf = (r, wideRead) =>
    listedOf(r, floor).map(c => ({ refStart: c.refStart, refEnd: c.refEnd, ref: c.ref, alt: c.alt, inv: Math.abs(r.delta) < floor && r.inverted >= floor, before: c.refStart < win.start, after: c.refEnd > win.end, whole: true, wideRead, parts: r.parts }))
  const own = [...read.reader.placed].map(h => {
    const covered = read.covered.get(h) ?? []
    // every run past an edge, a change or under the floor, must be read whole
    const departures = read.departures.get(h) ?? []
    const changes = [...joinedOf(departures), ...sameLength(departures)]
      .filter(r => touchesWin(r, win))
      .flatMap(r => {
        const whole = unloaded(r) ? undefined : !r.alone && (r.refStart < win.start || r.refEnd > win.end) ? wholeRun(read, h, r) : { run: r, wideRead: false }
        return whole ? changesOf(whole.run, whole.wideRead) : [{ refStart: r.refStart, refEnd: r.refEnd, whole: false }]
      })
    return { h, changes, covered, departures, twice: read.passedTwice?.get(h) ?? [] }
  })
  const notWhole = own.filter(x => x.changes.some(c => !c.whole)).map(x => x.h)
  const kept = own.filter(x => !notWhole.includes(x.h))
  const clip = c => {
    const s = Math.min(Math.max(c.refStart, win.start), win.end - 1)
    return [s, Math.max(s + 1, Math.min(Math.max(c.refEnd, c.refStart + 1), win.end))]
  }
  const places = []
  for (const [a, b] of kept.flatMap(x => x.changes.map(clip)).sort((p, q) => p[0] - q[0])) {
    const last = places.at(-1)
    if (last && a < last[1]) last[1] = Math.max(last[1], b)
    else places.push([a, b])
  }
  const siteOf = c => {
    const [s, e] = clip(c)
    return places.findIndex(([a, b]) => s < b && a < e)
  }
  const spots = new Map()
  const alike = Map.groupBy(
    kept.flatMap(x => x.changes),
    c => `${siteOf(c)}:${wordsOf(c)}`,
  )
  for (const cs of alike.values()) {
    const held = []
    for (const c of cs.toSorted((p, q) => p.refStart - q.refStart || p.refEnd - q.refEnd)) {
      const near = held.find(h => c.refStart - h.spot[0] <= SAME_CHANGE_BP && c.refEnd - h.least <= SAME_CHANGE_BP && h.most - c.refEnd <= SAME_CHANGE_BP)
      if (near) [near.least, near.most] = [Math.min(near.least, c.refEnd), Math.max(near.most, c.refEnd)]
      else held.push({ spot: [c.refStart, c.refEnd], least: c.refEnd, most: c.refEnd })
      spots.set(c, (near ?? held.at(-1)).spot)
    }
  }
  const bySpot = (p, q) => p.spot[0] - q.spot[0] || p.spot[1] - q.spot[1]
  const lists = kept.map(x => {
    const items = places.flatMap(([a, b], site) => {
      const walks = calledAt(x.covered, x.twice, [a, b], win, x.departures)
      const here = x.changes.filter(c => siteOf(c) === site)
      return walks ? here.map(c => ({ site, words: wordsOf(c), spot: spots.get(c), change: c })).sort((p, q) => p.words.localeCompare(q.words) || bySpot(p, q)) : [{ site, words: NO_CALL, spot: [a, b] }]
    })
    return { h: x.h, items, covered: x.covered }
  })
  const byWords = new Map()
  for (const l of lists) {
    const key = l.items.map(i => `${i.site}:${i.words}@${i.spot.join('-')}`).join('|')
    byWords.set(key, [...(byWords.get(key) ?? []), l])
  }
  // an item reads as an allele where every member's own change there is it
  const named = [...byWords.values()].map(ls => {
    const items = ls[0].items.map((item, k) => {
      const labels = ls.map(l => (l.items[k].change ? alleleOf(l.items[k].change, alleles) : undefined))
      const allele = labels[0] !== undefined && labels.every(x => x === labels[0])
      return { ...item, words: allele ? labels[0] : item.words, allele }
    })
    const order = items.map((item, k) => ({ item, k })).sort((p, q) => p.item.site - q.item.site || p.item.words.localeCompare(q.item.words) || bySpot(p.item, q.item))
    return { ls, items: order.map(o => o.item), at: order.map(o => o.k) }
  })
  const groups = new Map()
  for (const g of named) {
    const key = g.items.map(i => `${i.site}:${i.words}@${i.spot.join('-')}`).join('|')
    const held = groups.get(key)
    groups.set(key, held ? { ...held, members: [...held.members, ...g.ls.map(l => ({ l, at: g.at }))] } : { key, items: g.items, members: g.ls.map(l => ({ l, at: g.at })) })
  }
  // the stretches most placed haplotypes walk, read whole or not, and those
  // most of the ones read whole walk
  const most = [[...read.reader.placed].map(h => read.covered.get(h) ?? []), lists.map(l => l.covered)].flatMap(walks => mostWalk(walks, win))
  const holes = covered => {
    const gaps = []
    let at = win.start
    for (const [a, b] of covered.toSorted((x, y) => x[0] - y[0])) {
      if (a > at && at < win.end) gaps.push([at, Math.min(a, win.end)])
      at = Math.max(at, b)
    }
    return at < win.end ? [...gaps, [at, win.end]] : gaps
  }
  const leftOut = new Set(lists.filter(l => l.items.length === 0 && holes(l.covered).some(([a, b]) => most.some(([s, e]) => a < e && s < b))).map(l => l.h))
  return { places, lists, groups: [...groups.values()].map(g => ({ ...g, haplotypes: g.members.map(m => m.l.h).sort() })), leftOut, notWhole, placed: kept.map(x => x.h), minCarriers: read.reader.minCarriers }
}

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
        open.nameRaw = s.raw ?? s.text
        open.src.push(s)
      } else rest.push((open = { rest: true, name: s.text, src: [s] }))
    } else if (tag.startsWith('span.ui-mark.') && attr === 'title' && open?.marks) {
      const look = tag.slice('span.ui-mark.'.length)
      open.marks.push({ kind: CHANGE_LOOKS.has(look.split('.')[0]) ? 'change' : look, look: look.replace(/\.(?:gain|loss)$/, ''), title: s.text, raw: s.raw ?? s.text, at: s.at, src: s })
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
    exact: strings.some(s => /^No change of [\d.]+ (?:bp|kb|Mb) or more$| (?:have|has) no change of [\d.]+ (?:bp|kb|Mb) or more\.$|^Every haplotype read in full here has a change of /.test(s.text)),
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

// a haplotype of GRCh38's structure here, or each of whose changes gains or
// loses under the floor: no change of its own, strict, or, loose, only those
// under the floor in net length or that no row marks where the count column
// does not say "exactly"
const referenceLike = (f, page, floor, loose) =>
  loose ? f.loose && f.changes.every(c => !reaches(c, floor) || (!page.exact && !page.marks.some(span => near(c, span, slackOf(c, true))))) : f.strict && f.changes.length === 0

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


// the ruler's decimals of a megabase for a window, as its ticks are written
const TICK_STEPS = [1000, 2000, 5000, 10_000, 20_000, 50_000, 100_000, 200_000, 500_000]
const rulerDigits = span => ((TICK_STEPS.find(s => span / s <= 6) ?? 1_000_000) >= 10_000 ? 2 : 3)

// a token of a row's name: the change's words, and where it lies where the
// name says so: "82 kb insertion at 161.61 Mb", "at 161.51–161.59 Mb", "~200
// bp insertion at 5,000", "no call at 50.80 Mb"; the page's word before
// "no call", "not aligned", read as it
const tokenOf = token => {
  const mb = /^(.*) at ([\d.]+)(?:–([\d.]+))? Mb$/.exec(token)
  const bp = /^(.*) at ([\d,]+)(?:–([\d,]+))?$/.exec(token)
  const said = words => (words === 'not aligned' ? NO_CALL : words)
  return mb ? { words: said(mb[1]), at: [Number(mb[2]), Number(mb[3] ?? mb[2])], unit: 'Mb' } : bp ? { words: said(bp[1]), at: [number(bp[2]), number(bp[3] ?? bp[2])], unit: 'bp' } : { words: said(token) }
}
// a name's tokens: its changes, comma-separated, a change running past the
// window keeping its own ", starting before this window", and "and N more
// changes" counting the rest
const tokensOf = name => {
  const more = /^(.*) and (\d+) more changes?$/.exec(name)
  const pieces = (more ? more[1] : name).split(', ').reduce((out, p) => (/^(?:starting before|ending after)\b/.test(p) && out.length > 0 ? [...out.slice(0, -1), `${out.at(-1)}, ${p}`] : [...out, p]), [])
  return { listed: pieces.map(tokenOf), more: more ? Number(more[2]) : 0 }
}

// the members' own items at a group's item
const ownAt = (group, k) => group.members.map(({ l, at }) => l.items[at[k]])

// a name is a group's words: each listed token a distinct item's, "and N more
// changes" the rest of its changes, "no call" only where it says where;
// where a token says where, each member's own change starts there (or the
// place it has no call at does), to the ruler's precision or the bp
function nameHolds(name, group, win, digits) {
  const { listed, more } = tokensOf(name)
  const used = new Set()
  const fits = listed.every(t => {
    const k = group.items.findIndex((item, i) => !used.has(i) && item.words === t.words && placeHolds(t, group, i, win, digits))
    if (k >= 0) used.add(k)
    return k >= 0 && (t.words !== NO_CALL || !!t.at || !group.items.some(x => x.change))
  })
  const changes = group.items.filter(x => x.change).length
  const listedChanges = [...used].filter(i => group.items[i].change).length
  return fits && (changes === 0 ? listed.length > 0 : listedChanges + more === changes)
}
// a place as the page writes regions, 1-based: a stretch by its first base, an
// insertion by the base it follows
const firstBase = (s, e) => (s === e ? s : s + 1)
function placeHolds(t, group, k, win, digits) {
  const starts = ownAt(group, k).map(i => (i.change ? firstBase(i.change.refStart, i.change.refEnd) : firstBase(group.places[i.site][0], group.places[i.site][1])))
  const said = x => (t.unit === 'Mb' ? Number((x / 1e6).toFixed(digits)) : x)
  return !t.at || starts.every(x => said(x) >= t.at[0] && said(x) <= t.at[1])
}

// an outline's hover: its members' own sizes to the bp on both sides, one
// where all agree, else the least and the most, and the edges it runs past:
// "18,445 bp replaced by 18,440–18,463 bp"
const bpOf = xs => {
  const [lo, hi] = [xs.reduce((a, b) => Math.min(a, b), Infinity), xs.reduce((a, b) => Math.max(a, b), -Infinity)].map(n => n.toLocaleString('en-US'))
  return lo === hi ? `${lo} bp` : `${lo}–${hi} bp`
}
function outlineHolds(title, own) {
  const sides = own.map(i => i.change)
  if (!sides.every(Boolean) || sides.length === 0) return false
  const said = `${bpOf(sides.map(c => c.ref))} replaced by ${bpOf(sides.map(c => c.alt))}${edgeWords(sides[0])}`
  return title === said && sides.every(c => edgeWords(c) === edgeWords(sides[0]))
}

// a mark's hover: its members' own sizes, one three-figure size where all
// agree, else the least and the most, and the edges a change runs past
function hoverHolds(title, own) {
  const edge = /(, (?:starting before|ending after|starting before and ending after) this window)$/.exec(title)?.[1] ?? ''
  const said = changeSaid(title.slice(0, title.length - edge.length))
  const sides = own.map(i => i.change)
  const span = xs => [written(xs.reduce((a, b) => Math.min(a, b), Infinity)), written(xs.reduce((a, b) => Math.max(a, b), -Infinity))]
  const same = (r, xs) => !!r && r[0] === span(xs)[0] && r[1] === span(xs)[1]
  const edges = sides.every(c => c && (c.before && c.after ? ', starting before and ending after this window' : c.before ? ', starting before this window' : c.after ? ', ending after this window' : '') === edge)
  return (
    !!said &&
    sides.every(Boolean) &&
    edges &&
    (said.kind === 'replaced'
      ? same(said.ref, sides.map(c => c.ref)) && same(said.alt, sides.map(c => c.alt))
      : said.kind === 'deletion'
        ? sides.every(c => c.alt === 0) && same(said.size, sides.map(c => c.ref))
        : said.kind === 'insertion'
          ? sides.every(c => c.ref === 0) && same(said.size, sides.map(c => c.alt))
          : said.kind === 'inversion'
            ? same(said.size, sides.map(c => c.refEnd - c.refStart))
            : false)
  )
}

const OUTLINE_KEY = 'about the same length here, sequence not compared'
// the look a change is drawn with: its kind by its sides, a replacement whose
// two sides are written alike the outline
const lookOf = c => (c.inv ? 'inversion' : c.ref === 0 ? 'insertion' : c.alt === 0 ? 'deletion' : twoFigures(c.ref) === twoFigures(c.alt) ? 'replacement.even' : 'replacement')

// every row of a drawn map held to the walk file's lists exactly: each row
// is one group, member for member, named by its words; the reference row the
// empty list less those left out; "in no row above" the rest; no group not
// drawn larger than a row drawn, and every one drawn where there are at most
// COMPLETE_ROWS; no two rows of one name; no haplotype of the reference row
// with a mark gfa-tabix's haplotypeMarks finds at the floor; each mark drawn
// with its start and end within SAME_CHANGE_BP of those of each member's own
// change written as it
const nearBp = (c, m) => Math.abs(c.refStart - m.start) <= SAME_CHANGE_BP && Math.abs(c.refEnd - m.end) <= SAME_CHANGE_BP
function rowsTruth(model, shown, read, check, L, denom, unread, total) {
  const rows = shown.rows ?? []
  const listOf = new Map(L.lists.map(l => [l.h, l]))
  const win = read.window
  const digits = rulerDigits(win.end - win.start)
  const groups = L.groups.map(g => ({ ...g, places: L.places }))
  const bySet = new Map(groups.map(g => [g.haplotypes.join(','), g]))
  const placed = denom
  const empty = groups.find(g => g.key === '')
  const reference = (empty?.haplotypes ?? []).filter(h => !L.leftOut.has(h))
  const drawnGroups = []
  // a haplotype's own changes of the floor or more touching the window, read
  // off its departures: each joined run, as a second read holds it whole past
  // an edge, and each departure of the reference's length, with a side at the
  // floor; and whether its walk covers every place a change lies and each
  // stretch most placed haplotypes walk
  const floor = read.floorBp
  const reaching = h => {
    const departures = read.departures.get(h) ?? []
    const runs = joinedOf(departures)
      .filter(r => touchesWin(r, win))
      .map(r => (r.refStart < win.start || r.refEnd > win.end ? (wholeRun(read, h, r)?.run ?? r) : r))
    return [...runs, ...sameLength(departures).filter(r => touchesWin(r, win))].filter(r => reaches(r, floor))
  }
  const walksPlaces = h => L.places.every(place => calledAt(read.covered.get(h) ?? [], read.passedTwice?.get(h) ?? [], place, win, read.departures.get(h) ?? []))
  check('row-drawn', `${model.rows.length} rows`, 'rows', model.rows.length === rows.length, [`${rows.length} rows in the page's data`])
  model.rows.forEach((r, i) => {
    const data = rows[i]
    const members = (data?.members ?? []).toSorted()
    const src = r.src
    const m = /, ([\d,]+) of ([\d,]+) haplotypes(?:, (\S+) among them)?/.exec(r.about ?? '')
    const n = m ? number(m[1]) : Number.NaN
    const name = r.name ?? ''
    if (i === 0) {
      const same = members.length === reference.length && members.every((h, k) => h === reference.toSorted()[k])
      check('row-members', r.about, 'reference', same, [`${reference.length} with no change at the floor and not left out; the page's row holds ${members.length}${same ? '' : `: ${members.filter(h => !reference.includes(h)).slice(0, 3).join(', ')} not among them, ${reference.filter(h => !members.includes(h)).slice(0, 3).join(', ')} left out`}`], undefined, src)
      // the first row: each member placed, read whole, with a call throughout
      // and with no change of the floor or more
      const wrong = members.filter(h => !read.reader.placed.has(h) || L.notWhole.includes(h) || L.leftOut.has(h) || !walksPlaces(h) || reaching(h).length > 0)
      check('first-row', r.about, 'reference', wrong.length === 0, [`${wrong.length} of its ${members.length} not placed, not read whole, with no call somewhere or with a change of ${floor} bp or more${wrong.length ? `: ${wrong.slice(0, 3).map(h => `${h} ${reaching(h).slice(0, 1).map(c => `${c.ref} bp replaced by ${c.alt} bp at ${c.refStart}`).join('') || 'no call somewhere'}`).join(', ')}` : ''}`], undefined, src)
      const marked = members.filter(h => read.reader.marked?.has(h))
      check('row-reference-marks', r.about, 'reference', marked.length === 0, [`${marked.length} with a mark of gfa-tabix's haplotypeMarks at the floor${marked.length ? `: ${marked.slice(0, 3).join(', ')}` : ''}`], undefined, src)
      check('row-count', r.about, 'reference', n === reference.length && (r.count === undefined || number(r.count) === n), [`${reference.length}`], [n, reference.length, reference.length], r.countS ? [r.countS] : [])
    } else {
      // a drawn row's every member has a change of the floor or more, or is not
      // aligned at some place
      const bare = members.filter(h => reaching(h).length === 0 && walksPlaces(h))
      check('row-change', r.about, name, bare.length === 0, [`${bare.length} of its ${members.length} with no change of ${floor} bp or more, aligned at every place${bare.length ? `: ${bare.slice(0, 3).join(', ')}` : ''}`], undefined, src)
      const g = bySet.get(members.join(','))
      if (g) drawnGroups.push(g)
      const near = g ? undefined : groups.map(x => ({ x, both: x.haplotypes.filter(h => members.includes(h)).length })).sort((a, b) => b.both - a.both)[0]?.x
      check('row-members', r.about, name, !!g && g.key !== '', g ? [`${g.haplotypes.length} make ${g.items.map(x => x.words).join(', ')}`] : [`no list is the row's ${members.length}; nearest ${near?.items.map(x => x.words).join(', ') || 'none'} (${near?.haplotypes.length}), apart: ${members.filter(h => !near?.haplotypes.includes(h)).slice(0, 3).join(', ')} | ${(near?.haplotypes ?? []).filter(h => !members.includes(h)).slice(0, 3).join(', ')}`], undefined, src)
      check('row-name', name, name, !!g && nameHolds(r.nameRaw ?? name, g, win, digits), [g ? `its list: ${g.items.map(x => x.words).join(', ')}` : 'no list'], undefined, src)
      check('row-count', r.about, name, n === members.length && (r.count === undefined || number(r.count) === n), [`${members.length} members`], [n, members.length, members.length], r.countS ? [r.countS] : [])
      // each change's hover states its members' own sizes and is drawn with its
      // kind's look; an allele's name holds each member's own change at it
      for (const [k, mark] of r.marks.entries()) {
        const dm = data?.marks?.[k]
        const at = dm && Math.min(Math.max(dm.start, win.start), win.end - 1)
        // of items alike at one place (chr7:73.03 Mb wide: two 28 kb
        // deletions), the one whose own changes start nearest the mark
        const candidates = g && dm ? g.items.flatMap((x, i) => (x.change !== undefined && g.places[x.site][0] <= at && at < g.places[x.site][1] && (x.words === dm.state || x.allele) ? [i] : [])) : []
        const offset = i => ownAt(g, i).reduce((n, o) => n + Math.abs((o?.change?.refStart ?? Infinity) - dm.start), 0)
        const kk = candidates.reduce((best, i) => (best < 0 || offset(i) < offset(best) ? i : best), -1)
        const own = g && kk >= 0 ? ownAt(g, kk) : []
        if (mark.kind === 'change') {
          const allele = /^(.+) \(([^()]*)\)$/.exec(mark.raw)
          check('row-sizes', mark.title, name, kk >= 0 && (mark.look === 'replacement.even' && !allele ? outlineHolds(mark.raw, own) : hoverHolds(allele ? allele[2] : mark.raw, own)) && own.every(i => !(i.change.before || i.change.after) || i.change.wideRead), [`${own.length} own changes: ${own.slice(0, 3).map(i => `${i.change?.ref}>${i.change?.alt}`).join(', ')}`])
          check('row-look', `${mark.look}: ${mark.title}`, name, kk >= 0 && own.every(i => i.change && lookOf(i.change) === mark.look), [`drawn ${mark.look}; own ${own.slice(0, 3).map(i => i.change && lookOf(i.change)).join(', ')}`], undefined, mark.src ? [mark.src] : [])
          const far = members.filter(h => !dm || !(listOf.get(h)?.items ?? []).some(x => x.change && x.words === dm.state && nearBp(x.change, dm)))
          check('row-place', mark.title, name, !!dm && far.length === 0, [`${far.length} of its ${members.length} with no own change written "${dm?.state}" starting and ending within 500 bp of ${dm?.start}–${dm?.end}${far.length ? `: ${far.slice(0, 3).map(h => `${h} at ${(listOf.get(h)?.items ?? []).filter(x => x.change && x.words === dm?.state).map(x => x.change.refStart).join(', ') || 'none'}`).join('; ')}` : ''}`])
          if (allele) check('row-allele', mark.title, name, kk >= 0 && g.items[kk].allele && g.items[kk].words === allele[1], [`${own.length} own changes${g?.items[kk]?.allele ? ` each ${g.items[kk].words}` : ', not each the allele'}`])
        }
      }
    }
    check('row-of', r.about, name, !!m && number(m[2]) === total, [`${total} haplotypes in the read`], m && [number(m[2]), total, total])
    if (m?.[3]) check('row-member', r.about, m[3], members.includes(m[3]), [`${m[3]} ${members.includes(m[3]) ? 'is' : 'is not'} among the row's`])
    if (r.share !== undefined) check('row-share', `${r.name}: ${r.share}`, name, r.share === percent(members.length, total), [`${members.length} of ${total}`], undefined, [r.shareS])
  })
  // the outline's key line where an outline is drawn, and only there
  const outlined = model.rows.some(r => r.marks.some(m => m.look === 'replacement.even'))
  const keyed = model.legend.includes(OUTLINE_KEY)
  if (outlined || keyed) check('row-key-outline', OUTLINE_KEY, 'key', outlined === keyed, [`${outlined ? 'an' : 'no'} outline drawn, its key line ${keyed ? 'shown' : 'not shown'}`])
  const names = model.rows.slice(1).map(r => r.nameRaw)
  for (const r of model.rows.slice(1)) check('row-unique', r.name, r.name, names.filter(x => x === r.nameRaw).length === 1, [`${names.filter(x => x === r.nameRaw).length} rows of this name`])
  const smallest = drawnGroups.reduce((n, g) => Math.min(n, g.haplotypes.length), Infinity)
  const larger = groups.filter(g => g.key !== '' && !drawnGroups.includes(g) && g.haplotypes.length > smallest)
  check('rows-drawn', `${model.rows.length - 1} rows drawn`, 'rows', larger.length === 0 && model.rows.length - 1 >= (common => (common <= COMPLETE_ROWS ? common : 7))(groups.filter(g => g.key !== '' && g.haplotypes.length >= L.minCarriers).length), larger.length === 0 ? [`no list not drawn has more haplotypes than a row drawn; ${groups.filter(g => g.key !== '' && g.haplotypes.length >= L.minCarriers).length} lists of ${L.minCarriers} or more`] : larger.slice(0, 3).map(g => `${g.items.map(x => x.words).join(', ')} (${g.haplotypes.length}) not drawn`))
  const inRows = reference.length + drawnGroups.reduce((n, g) => n + g.haplotypes.length, 0)
  const rest = placed - inRows - L.leftOut.size - unread.size
  for (const r of model.rest) {
    const n = r.count === undefined ? undefined : number(r.count)
    if (r.name === 'in no row above') {
      check('other', `${r.name}: ${r.count}`, 'other', n === rest, [`${placed} placed or not read whole less ${inRows} in rows, ${L.leftOut.size} left out and ${unread.size} not read whole`], [n, rest, rest], r.src)
      if (r.share !== undefined) check('other-share', `${r.name}: ${r.share}`, 'other', r.share === percent(rest, total), [`${rest} of ${total}`], undefined, r.src)
    } else if (r.name === 'not read whole here') {
      check('not-read-whole', `${r.name}: ${r.count}`, 'not-read-whole', n === unread.size, [`${unread.size} with a run past an edge the read stops short of`], [n, unread.size, unread.size], r.src)
      if (r.share !== undefined) check('not-read-whole-share', `${r.name}: ${r.share}`, 'not-read-whole', r.share === percent(unread.size, total), [`${unread.size} of ${total}`], undefined, r.src)
      const m = /^([\d,]+) of ([\d,]+) haplotypes have a change reaching beyond the window's edge that was not read whole$/.exec(r.title ?? '')
      check('not-read-whole-title', r.title ?? '', 'not-read-whole', !!m && number(m[1]) === unread.size && number(m[2]) === total, [`${unread.size} of ${total}`], m && [number(m[1]), unread.size, unread.size], r.src)
    } else if (r.name === 'with no call here') {
      const noCall = total - placed
      check('no-call', `${r.name}: ${r.count}`, 'no-call', n === noCall, [`${noCall} of ${total} with no call; ${placed} placed or not read whole`], [n, noCall, noCall], r.src)
      check('no-call-share', `${r.name}: ${r.share}`, 'no-call', r.share === percent(noCall, total), [`${noCall} of ${total}`], undefined, r.src)
      const m = /^No call for ([\d,]+) of ([\d,]+) haplotypes in this window$/.exec(r.title ?? '')
      check('no-call-title', r.title ?? '', 'no-call', !!m && number(m[1]) === noCall && number(m[2]) === total, [`${noCall} of ${total}`], m && [number(m[1]), noCall, noCall], r.src)
    } else if (r.name === 'all haplotypes here') {
      const counted = [...model.rows, ...model.rest.filter(x => x !== r)].reduce((k, x) => k + (x.count === undefined ? 0 : number(x.count)), 0)
      check('all-haplotypes', `${r.name}: ${r.count}`, 'all', n === total && counted === total, [`${total} haplotypes in the read; the rows above count ${counted}`], [n, total, total], r.src)
    } else if (/^(?:change of .* not split out|not split into rows|no call at part of this window|aligned to only part of this window)$/.test(r.name ?? '')) {
      check('left-out', `${r.name}: ${r.count}`, 'left-out', n === L.leftOut.size && NO_CALL_PART.test(r.name), [`${L.leftOut.size} with no change whose walks leave a stretch most walk`], [n, L.leftOut.size, L.leftOut.size], r.src)
      if (r.share !== undefined) check('left-out-share', `${r.name}: ${r.share}`, 'left-out', r.share === percent(L.leftOut.size, total), [`${L.leftOut.size} of ${total}`], undefined, r.src)
      const said = words => Number(new RegExp(`(\\d+) [^,]*${words}`).exec(r.title ?? '')?.[1] ?? 0)
      check('left-out-partly', r.title, 'partly', said(NO_CALL_PART.source) === L.leftOut.size && said('running past this window') === 0 && said('inside this window') === 0, [`${L.leftOut.size} with no call at part of this window`], undefined, r.src)
    }
  }
  if (!model.rest.some(r => r.name === 'in no row above')) check('other', 'no "in no row above"', 'other', rest === 0, [`${rest} in no row`])
  const noCallRow = model.rest.some(r => r.name === 'with no call here')
  if (!noCallRow) check('no-call', 'no "with no call here"', 'no-call', total === placed, [`${total - placed} of ${total} with no call`])
  check('all-haplotypes', 'all haplotypes here', 'all', model.rest.some(r => r.name === 'all haplotypes here') === noCallRow, [`a "with no call here" row ${noCallRow ? 'shown' : 'not shown'}`])
  return { placed, total, reference: reference.length, leftOut: L.leftOut.size }
}

// the allele card: "Here, {changes}: N of the M haplotypes (p%); …" counts
// each placed haplotype once, by the set of the allele's changes its own walk
// makes ("the deletion alone", "the deletion with an insertion of a copy
// beside it"), in a row or not
const listed = names => (names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)
// each set of an allele's counted changes some placed haplotype's own changes
// make, named as the card names it, with how many make exactly it
function carrierSets(allele, L) {
  const counted = [...allele.drawn, ...(allele.told ?? [])]
  const sets = new Map()
  for (const l of L.lists) {
    const made = counted.flatMap((d, i) => (l.items.some(it => it.change && it.change.parts.some(p => isAllele(piece(p), allele, d))) ? [i] : []))
    if (made.length > 0) sets.set(made.join(','), [...(sets.get(made.join(',')) ?? []), l.h])
  }
  return new Map(
    [...sets].map(([key, hs]) => {
      const [first, ...rest] = key.split(',').map(i => counted[Number(i)].label)
      return [rest.length > 0 ? `${first} with ${listed(rest)}` : counted.length > 1 ? (counted[Number(key.split(',')[0])].without ?? `${first} alone`) : first, hs.length]
    }),
  )
}
const UNREAD_CARD = 'Not every haplotype is read whole in this window, so no total of its carriers is given here.'
// `unread`: those not read whole here, any of whom could carry an allele, so
// a card states a count only where there are none
function allelesTruth(strings, shown, L, check, denom, unread) {
  const alleles = shown.alleles ?? []
  const cards = strings.filter(x => x.place === 'p.ui-allele')
  const here = cards.filter(x => /^Here, /.test(x.raw ?? x.text))
  for (const s of here) {
    const parts = [...(s.raw ?? s.text).matchAll(/(?:Here, |; )([^:;]+): ([\d,]+) of the ([\d,]+) haplotypes \(([^)]+)\)/g)]
    const allele = alleles.find(a => parts.some(([, label]) => [...a.drawn, ...(a.told ?? [])].some(d => label === d.label || label.startsWith(`${d.label} `))))
    const said = allele ? carrierSets(allele, L) : new Map()
    for (const [, label, n, of, p] of parts) {
      const count = said.get(label) ?? Number.NaN
      check('allele-carriers', s.text, label, unread === 0 && number(n) === count && number(of) === denom && p === percent(count, denom), [`${Number.isNaN(count) ? 'no' : count} placed haplotypes whose own changes are ${label}, of ${denom}; ${unread} not read whole here`], [number(n), count, count], [s])
    }
    check('allele-carriers', s.text, 'every set', parts.length === said.size, [`${said.size} sets of the allele's changes made, ${parts.length} stated`], undefined, [s])
  }
  // a card counts carriers where every haplotype is read whole and some carry
  // it, and else says it counts none only where some are not read whole
  const carried = alleles.filter(a => carrierSets(a, L).size > 0)
  const unreadSaid = cards.filter(x => (x.raw ?? x.text) === UNREAD_CARD)
  if (alleles.length > 0) {
    check('allele-unread', 'allele cards', 'counted', unread > 0 ? here.length === 0 && unreadSaid.length === alleles.length : unreadSaid.length === 0 && here.length === carried.length, [`${alleles.length} cards, ${carried.length} with carriers, ${unread} not read whole here; ${here.length} counts and ${unreadSaid.length} "not counted" stated`], undefined, cards)
  }
  // the card's words are the allele's own entry: its name, what it is, the
  // papers that found it
  const entries = alleles.flatMap(a => [a.name, a.about, ...a.citations.map(c => c.label)])
  for (const s of strings.filter(x => (x.place === 'p.ui-allele' && !/^Here, /.test(x.raw ?? x.text) && (x.raw ?? x.text) !== UNREAD_CARD) || x.place === 'a')) {
    if (entries.some(e => e.includes((s.raw ?? s.text).replace(/\.$/, '')))) check('allele-text', s.text, 'allele', true, ['in the allele entry'], undefined, [s])
    else if (s.place === 'p.ui-allele') check('allele-text', s.text, 'allele', false, ['in no cited allele entry'], undefined, [s])
  }
}

// the page's own limit on a window it reads no rows of: "A window over 150
// kb opens in JBrowse only" where the window asked is wider than that
export function limitTruth(strings, asked) {
  const verdict = (part, s, ok) => ({ c: { surface: 'page', part, text: s.text, h: 'region' }, verdict: ok ? 'same' : 'differs', there: [`asked ${asked.start}-${asked.end}`], family: 'pageRegion', on: [s] })
  const region = /[\w.-]+:([\d,]+)-([\d,]+)/
  return strings.flatMap(s => {
    const said = /^A window over ([\d.]+) (bp|kb|Mb) opens in JBrowse only\.$/.exec(s.raw ?? s.text)
    const named = (s.place === 'h2' || s.place === 'p[aria-live]') && region.exec(s.raw ?? s.text)
    return said
      ? [verdict('region-wide', s, asked.end - asked.start > Number(said[1]) * UNITS[said[2]])]
      : named
        ? [verdict('region', s, number(named[1]) - 1 === asked.start && number(named[2]) === asked.end)]
        : []
  })
}

// every number the page states for a read, held to the walk file
// which of templates.tsv's page checks a part is
const FAMILY = [
  [/^(?:row|other|left-out|no-call|not-read-whole|all-haplotypes|allele-carriers|allele-unread)/, 'pageRows'],
  [/^allele-text/, 'pageAlleles'],
  [/^(?:headline|reading)/, 'pageSentences'],
  [/^floor$/, 'pageFloor'],
  [/^ruler$/, 'pageRuler'],
  [/^region/, 'pageRegion'],
  [/^gene/, 'pageGenes'],
  [/^abridged/, 'pageAbridged'],
  [/^graph-/, 'pageGraph'],
]
export const familyOfPart = part => FAMILY.find(([re]) => re.test(part))?.[1]

// every number the page states for a read, held to the walk file; `shown`
// is the rest of what the page drew: its genes and the region it drew
export function pageTruth(strings, read, shown = {}) {
  const t = haplotypeFacts(read)
  const { all, facts, inWindow, floor, window } = t
  const model = pageModel(strings)
  // the sentence's bounds are for a window drawn with no map: no row marks
  const page = { ...model, marks: [], rareState: t.rareState }
  const out = []
  // `bounds`: the number the text states and the least and most the walk
  // file allows it, for the looseness tally
  // `on`: the page's strings it judged, those whose text it is and any named
  const check = (part, text, h, ok, there, bounds, on = []) =>
    out.push({ c: { surface: 'page', part, text, h }, verdict: ok ? 'same' : 'differs', there, family: familyOfPart(part), on: [...strings.filter(s => s.text === text), ...on], ...(bounds ? { bounds } : {}) })
  const held = (n, range) => [n, range[0], range[1]]
  const count = pred => inWindow.filter(pred).length
  // those with a change running past the window not read whole are counted
  // as not read whole, not placed
  const L = writtenLists(read, shown.alleles ?? [])
  // those not read whole: a run past an edge of the window the read stops
  // short of, by the lists' own test, or gfa-tabix's unplaced with a change
  // past an edge; shares are of them and those placed, which leaves out only
  // those with no call
  const unreadWhole = new Set([...L.notWhole, ...(read.reader.pastEdge ?? [])])
  const denom = L.placed.length + unreadWhole.size
  const placed = [count(f => f.strict && !unreadWhole.has(f.h)) + unreadWhole.size, count(f => f.loose && !unreadWhole.has(f.h)) + unreadWhole.size]
  // left out where no map is drawn: no change of its own at the floor, with a
  // change running past the window at the floor (past) or else not walking a
  // stretch most walk (partly), or a change of the floor or more inside the
  // window, whatever it nets (inside)
  const apart = (loose, why) => f => !unreadWhole.has(f.h) && referenceLike(f, page, floor, loose) && (why === 'past' ? f.pastEdge : !f.pastEdge && (loose ? f.holey : f.holed))
  // one whose list is "no call" alone: whatever change it makes lies at a
  // place it has no call over, so the page may give that as its reason in
  // place of the change
  const uncalledOnly = new Set(L.lists.filter(l => l.items.length > 0 && l.items.every(i => !i.change)).map(l => l.h))
  const uncalled = f => !unreadWhole.has(f.h) && uncalledOnly.has(f.h)
  const insideMay = f => !unreadWhole.has(f.h) && f.loose && f.changes.some(c => reaches(c, floor))
  const insideSure = f => !unreadWhole.has(f.h) && f.strict && !f.holey && !uncalled(f) && f.changes.length > 0 && f.changes.every(c => reaches(c, floor) && t.unwalked(c))
  const leftLo = f => apart(false, 'past')(f) || apart(false, 'partly')(f) || insideSure(f)
  const leftHi = f => apart(true, 'past')(f) || apart(true, 'partly')(f) || insideMay(f) || uncalled(f)
  const past = [count(f => apart(false, 'past')(f) && !uncalled(f)), count(apart(true, 'past'))]
  const partly = [count(apart(false, 'partly')), count(f => apart(true, 'partly')(f) || uncalled(f))]
  const inside = [count(insideSure), count(insideMay)]
  const leftOut = [count(leftLo), count(leftHi)]
  const shares = `${placed[0]}–${placed[1]} of ${all.length} placed`
  // where a map is drawn: each row held exactly to the walk file's lists
  const map = model.rows.length > 0 ? rowsTruth(model, shown, read, check, L, denom, unreadWhole, all.length) : undefined
  allelesTruth(strings, shown, L, check, denom, unreadWhole.size)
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
  // the region the page names is the window the reader read; where it says
  // haplotypes' changes run past a region, that is the window asked, the
  // reader read past it, and some haplotype's run crosses its edge
  const regionOf = text => {
    const m = /[\w.-]+:([\d,]+)-([\d,]+)/.exec(text)
    return m && { start: number(m[1]) - 1, end: number(m[2].replace(/,$/, '')) }
  }
  const isWindow = (r, w) => !!r && !!w && r.start === w.start && r.end === w.end
  const regions = [...strings.filter(s => s.place === 'h2' || s.place === 'span.ui-sub' || (s.place === 'img@alt' && /^Graph of /.test(s.text))).map(s => s.text), ...model.live.slice(0, 1).filter(t => /^[\w.-]+:[\d,]+-[\d,]+\.$/.test(t))]
  for (const text of regions.filter(regionOf)) check('region', text, 'region', isWindow(regionOf(text), window), [`read ${window.start}-${window.end}`])
  const asked = read.asked
  // every departure, of any size, joined where one starts under 50 bp past
  // the last: a run of small ones may cross the edge
  const joinedAll = ds => ds.toSorted((x, y) => x.refStart - y.refStart).reduce((out, d) => {
    const last = out.at(-1)
    if (last && d.refStart - last.refEnd < STRUCTURAL_BP) last.refEnd = Math.max(last.refEnd, d.refEnd)
    else out.push({ refStart: d.refStart, refEnd: d.refEnd })
    return out
  }, [])
  // a tandem copy lies at a point and walks again the stretch it copies
  // (`copied`), so it runs past an edge that stretch crosses
  const stretches = ds => [...joinedAll(ds), ...ds.flatMap(d => (d.copied ? [{ refStart: d.copied[0], refEnd: d.copied[1] }] : []))]
  const crossesAsked = !!asked && all.some(h => stretches(read.departures.get(h) ?? []).some(r => (r.refStart < asked.start && r.refEnd > asked.start) || (r.refStart < asked.end && r.refEnd > asked.end)))
  for (const text of model.hints.filter(t => / run past .* so the map reads on /.test(t))) {
    check('region-widened', text, 'region', isWindow(regionOf(text), asked) && (window.start < asked.start || window.end > asked.end) && crossesAsked, [`asked ${asked?.start}-${asked?.end}, read ${window.start}-${window.end}, ${crossesAsked ? 'a run crosses its edge' : 'no run crosses its edge'}`])
  }
  const sentences = [...new Set([...model.live.slice(1), ...model.hints])]
  // the haplotypes of GRCh38's structure, as the reference row would hold
  // them whether or not the page draws one

  // a rare change of its own, or a combination of changes fewer than 1%
  // share: "a structure here that fewer than 1% share", where the sentence
  // gives no reason of the floor
  const combination = f => f.changes.map(c => `${Math.sign(c.delta)}:${written(Math.abs(c.delta))}`).sort().join(' ')
  const combos = new Map()
  for (const f of inWindow.filter(f => f.strict)) combos.set(combination(f), (combos.get(combination(f)) ?? 0) + 1)
  const rareSure = f => f.strict && f.rareLoose.some(c => big(c, floor))
  const rareMay = f => f.loose && (f.rare.length > 0 || (f.changes.length > 0 && (combos.get(combination(f)) ?? 0) < all.length / 100))
  // one with a change of the floor or more inside the window is set apart for
  // it, never for a structure too few share
  const rareApart = [count(f => rareSure(f) && !leftHi(f)), count(f => rareMay(f) && !leftLo(f) && !insideMay(f))]
  const rareStated = sentences.some(text => / a structure here that fewer than 1% share\.$/.test(text))
  for (const text of sentences) {
    const headShare = /^(?:In )?([Uu]nder 1%|\d+%) of haplotypes here/.exec(text)
    const none = /^No haplotype here |^Every haplotype read in full here has a change of /.test(text)
    const headApart = /(?:^|\. )(\d+%|<1%) (?:have a change of|are not split into rows|have no call at part|are aligned to only part)/.exec(text)
    const everyone = /^The graph's ([\d,]+) haplotypes here have no change of /.exec(text) ?? /^The graph's ([\d,]+) haplotypes share GRCh38's structure here/.exec(text)
    const some = /^([\d,]+) of the ([\d,]+) haplotypes the graph calls here (?:have|has) no change of /.exec(text) ?? /^([\d,]+) of the graph's ([\d,]+) haplotypes here (?:have|has) no change of /.exec(text) ?? /^The (([\d,]+)) haplotypes the graph calls here have no change of /.exec(text)
    const sharing = /^([\d,]+) of the ([\d,]+) haplotypes the graph calls here share /.exec(text) ?? /^([\d,]+) of the graph's ([\d,]+) haplotypes share /.exec(text) ?? /^The (([\d,]+)) haplotypes the graph calls here share /.exec(text)
    const ofAll = /^(?:In )?[\d,]+ of the graph's /.test(text) || /^(?:Of the|The) graph's [\d,]+ haplotypes?(?:,| (?:has|have|is|are) )/.test(text)
    // "The other 3 have …", "The other haplotype has …", "The other,
    // HG04115#2, has …", where "has a 2.88 kb deletion" is a change inside
    const oneReason = /^The other(?: ([\d,]+)| haplotype|, ([^,]+),) ((?:has|have|is|are) .+)\.$/.exec(text)
    const stated = oneReason && changeSaid(/^has (?:an? )?(.+)$/.exec(oneReason[3])?.[1] ?? '')
    const one = oneReason && (oneReason[1] ?? '1')
    const reasons = /^Of the other ([\d,]+), (.+)\.$/.exec(text)
    // every called haplotype set apart: "Of the 459 haplotypes the graph calls here, 10 have … and 449 are …", or with
    // one reason "The graph's 462 haplotypes are not read whole here."
    const everyReasons = /^Of the ([\d,]+) haplotypes? the graph calls here, (.+)\.$/.exec(text) ?? /^Of the graph's ([\d,]+) haplotypes?, (.+)\.$/.exec(text)
    const everyOne = /^The ([\d,]+) haplotypes? the graph calls here ((?:has|have|is|are) (?!no change of ).+)\.$/.exec(text) ?? /^The graph's ([\d,]+) haplotypes? ((?:has|have|is|are) (?!no change of ).+)\.$/.exec(text)
    const every = everyReasons ? [everyReasons[1], everyReasons[2].split(/, | and /)] : everyOne ? [everyOne[1], [`${everyOne[1]} ${everyOne[2]}`]] : undefined
    const setApart = oneReason ? [one, [`${one} ${stated ? 'has a change inside this window' : oneReason[3]}`]] : reasons ? [reasons[1], reasons[2].split(/, | and /)] : every
    const noCall = /^The graph has no call for ([\d,]+)\.$/.exec(text)
    const notWhole = /^([\d,]+) (?:is|are) not read whole here\.$/.exec(text)
    if ((headShare || none) && map) check('headline-share', text, 'headline', none ? map.reference === 0 : headShare[1].toLowerCase() === (map.reference < map.total / 100 ? 'under 1%' : percent(map.reference, map.total)).toLowerCase(), [`${map.reference} in the reference row of ${map.total} haplotypes in the read`])
    if (headApart && map) check('headline-left-out', text, 'headline', headApart[1] === percent(map.leftOut, map.total), [`${map.leftOut} left out of ${map.total} haplotypes in the read`])
    if (everyone || some || sharing || every) {
      // the sentence's haplotypes each make no change of the floor or more:
      // every placed haplotype that makes one is among those it sets apart
      const shown = everyone ? [number(everyone[1]), number(everyone[1])] : every ? [0, number(every[0])] : (some ?? sharing).slice(1, 3).map(number)
      const making = L.lists.filter(l => l.items.some(i => i.change && reaches(i.change, floor))).map(l => ({ h: l.h, changes: l.items.flatMap(i => (i.change ? [i.change] : [])) }))
      check('reading-placed', text, 'reading', between(shown[1], placed) && (!(everyone || ofAll) || shown[1] === all.length), [shares], held(shown[1], placed))
      const apartRange = [leftOut[0] + unreadWhole.size, leftOut[1] + unreadWhole.size + (rareStated ? rareApart[1] : 0)]
      check('reading-compared', text, 'reading', everyone ? leftOut[0] === 0 : between(shown[1] - shown[0], apartRange), [`${apartRange[0]}–${apartRange[1]} set apart`], held(shown[1] - shown[0], apartRange))
      check('reading-under', text, 'reading', making.length <= shown[1] - shown[0], [`${making.length} placed make a change of ${floor} bp or more`, ...making.slice(0, 3).map(f => `${f.h}: ${f.changes.filter(c => reaches(c, floor)).map(c => `${c.ref} bp replaced by ${c.alt} bp at ${c.refStart}`).join(', ')}`)])
    }
    if (setApart) {
      const [total, parts] = setApart
      const said = words => Number(/^([\d,]+) /.exec(parts.find(p => words.test(p)) ?? '')?.[1]?.replaceAll(',', '') ?? 0)
      const rare = said(/ a structure here that fewer than 1% share$/)
      const unreadSaid = said(/ not read whole here$/)
      const sum = parts.reduce((k, p) => k + number(/^([\d,]+) /.exec(p)?.[1] ?? Number.NaN), 0)
      check('reading-apart', text, 'reading', sum === number(total) && unreadSaid === unreadWhole.size && between(number(total) - rare - unreadSaid, leftOut) && between(said(/running past/), past) && between(said(NO_CALL_PART), partly) && between(said(/inside/), inside) && (rare === 0 || between(rare, rareApart)), [`${leftOut[0]}–${leftOut[1]}: past ${past[0]}–${past[1]}, partly ${partly[0]}–${partly[1]}, inside ${inside[0]}–${inside[1]}; rare and not left out ${rareApart[0]}–${rareApart[1]}`], held(number(total) - rare, leftOut))
      // the one it names is set apart for the reason it gives
      const name = oneReason?.[2]
      const f = name === undefined ? undefined : facts.get(name)
      const why = oneReason?.[3] ?? ''
      if (name !== undefined)
        check('reading-named', text, name, number(total) === 1 && !!f && (stated ? f.changes.some(c => reaches(c, floor) && madeAs(c, stated)) : /running past/.test(why) ? f.pastEdge : / not read whole here$/.test(why) ? unreadWhole.has(name) : / inside this window$/.test(why) ? f.changes.some(c => reaches(c, floor)) : NO_CALL_PART.test(why) ? f.holey || uncalled(f) : / fewer than 1% share$/.test(why) ? rareMay(f) : false), [`${name}: ${f ? `${f.changes.map(c => `${c.ref} bp replaced by ${c.alt} bp at ${c.refStart}`).join(', ') || 'no change'}${f.pastEdge ? ', a run past the edge' : ''}${f.holey ? ', a stretch most walk unwalked' : ''}` : 'not in the read'}`])
    }
    if (noCall) check('reading-no-call', text, 'reading', number(noCall[1]) === all.length - denom, [`${all.length - denom} with no call`], [number(noCall[1]), all.length - denom, all.length - denom])
    if (notWhole) check('reading-not-whole', text, 'reading', number(notWhole[1]) === unreadWhole.size, [`${unreadWhole.size} not read whole`], [number(notWhole[1]), unreadWhole.size, unreadWhole.size])
  }
  // a gene the drawing holds some but under 98% of is labelled "{gene} (partly
  // in view)" (bandage-core 29.0.0) or "{gene} (part shown)" (28.4.0), and one
  // it holds whole by its name alone, or one it holds none of, pinned where its
  // walks run (29.0.0): what it holds is the stretch the drawn reference walks,
  // at least the gene within the window drawn and at most within the cut's 1 kb
  // either side and a node of up to 1,024 bp past that
  const drawn = shown.drawnRegion
  const WHOLE = 0.98
  const PARTLY = ' (partly in view)'
  const PART = ' (part shown)'
  const symbols = new Set((shown.genes ?? []).map(g => g.symbol))
  for (const s of strings.filter(x => x.place === 'svg text' && (x.raw?.endsWith(PARTLY) || x.raw?.endsWith(PART) || symbols.has(x.raw)))) {
    const suffix = [PARTLY, PART].find(p => s.raw.endsWith(p))
    const name = suffix ? s.raw.slice(0, -suffix.length) : s.raw
    const gene = (shown.genes ?? []).find(g => g.symbol === name)
    const length = gene ? gene.end - gene.start : Number.NaN
    const overlap = (a, b) => (gene ? Math.max(0, Math.min(gene.end, b) - Math.max(gene.start, a)) : Number.NaN)
    const reach = CUT_CONTEXT_BP + NODE_BP
    const span = drawn ? [overlap(drawn.start, drawn.end), overlap(drawn.start - reach, drawn.end + reach)] : [Number.NaN, Number.NaN]
    const ok = !!gene && (suffix ? span[0] < WHOLE * length && (suffix === PART || span[1] > 0) : span[1] >= WHOLE * length || span[0] === 0)
    check('gene-coverage', s.text, name, ok, [gene ? `${name} ${gene.start}-${gene.end}, ${amount(length)}; drawn ${drawn?.start}-${drawn?.end} holds ${span[0]}–${span[1]} bp` : `no gene ${name} on the page`], [suffix ? 0 : 1, span[0] / length >= WHOLE ? 1 : 0, span[1] / length >= WHOLE ? 1 : 0])
  }
  // bandage-core before 28.4.0 labels a gene it holds part of with how much,
  // "{gene} · 35 of 132.8 kb", both amounts as it writes one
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
  // the abridged fold counts the haplotypes it lists, each a chip titled to
  // load it in full (the graph's layout chips share the chip class), and its
  // hover splits them as the map counts the read: placed with a call here,
  // not read whole, or with no call
  const listedAbridged = strings.flatMap((x, i) => (x.place === 'button.ui-chip-btn@title' && x.text === 'Load this haplotype in full' && strings[i + 1]?.place === 'button.ui-chip-btn' ? [strings[i + 1].raw ?? strings[i + 1].text] : []))
  const calledHere = new Set(L.placed.filter(h => !unreadWhole.has(h)))
  const groupsOf = hs => ({ called: hs.filter(h => calledHere.has(h)).length, notWhole: hs.filter(h => !calledHere.has(h) && unreadWhole.has(h)).length, noCall: hs.filter(h => !calledHere.has(h) && !unreadWhole.has(h)).length })
  for (const s of strings.filter(x => x.place === 'summary' && /^[\d,]+ haplotypes? (?:is|are) drawn in part by length alone$/.test(x.text))) {
    const n = number(/^([\d,]+) /.exec(s.text)?.[1] ?? Number.NaN)
    check('abridged', s.text, 'abridged', n === listedAbridged.length, [`${listedAbridged.length} haplotypes listed`], [n, listedAbridged.length, listedAbridged.length])
  }
  for (const s of strings.filter(x => x.place === 'summary@title')) {
    const m = /^([\d,]+) with a call here, ([\d,]+) not read whole here and ([\d,]+) with no call here$/.exec(s.text)
    const g = groupsOf(listedAbridged)
    check('abridged-groups', s.text, 'abridged', !!m && number(m[1]) === g.called && number(m[2]) === g.notWhole && number(m[3]) === g.noCall, [`of the ${listedAbridged.length} listed, ${g.called} placed and read whole, ${g.notWhole} not read whole, ${g.noCall} with no call`])
  }
  // the graph's caption: the fold's threshold the drawing's own, the rows'
  // floor the read's; where it draws the placed alone, how many and of how many
  const floorWords = /^The graph leaves out changes under ([\d.]+ (?:bp|kb|Mb))(?:, which the rows count from |; the rows split out only changes of )([\d.]+ (?:bp|kb|Mb))(?: or more)?\.$/
  const sizeWords = bp => (bp >= 1e6 ? `${Number((bp / 1e6).toPrecision(2))} Mb` : bp >= 1000 ? `${Number((bp / 1000).toPrecision(2))} kb` : `${bp} bp`)
  for (const s of strings.filter(x => (x.place === 'figcaption.ui-hint' || x.place === 'img@alt') && floorWords.test(x.raw ?? x.text))) {
    const [, graphBp, rowsBp] = floorWords.exec(s.raw ?? s.text)
    check('floor', s.text, 'floor', rowsBp === floorSaid, [`floor ${floorSaid}`], [floor, floor, floor], [s])
    check('graph-fold', s.text, 'graph', shown.foldedBelowBp > 0 && graphBp === sizeWords(shown.foldedBelowBp) && graphBp !== rowsBp, [`the drawing folded under ${shown.foldedBelowBp ?? 'nothing'} bp`], undefined, [s])
  }
  for (const s of strings.filter(x => (x.place === 'figcaption.ui-hint' || x.place === 'img@alt') && /^Drawn from the /.test(x.raw ?? x.text))) {
    const m = /^Drawn from the ([\d,]+) haplotypes? with a call here; with all ([\d,]+) the graph is too large to draw\.$/.exec(s.raw ?? s.text)
    check('graph-rows-only', s.text, 'graph', !!m && number(m[1]) === calledHere.size && number(m[2]) === all.length, [`${calledHere.size} placed and read whole of ${all.length}`], undefined, [s])
  }
  return out
}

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
// list less those left out, first where anyone is in it and not drawn where
// nobody is; a list holding an inversion is a row like any
// other. The page states no count or share of haplotypes, no headline or
// reading sentence and no allele carriers (removedClaims fails on any), but for
// a lane's heading, which counts its row (row-lane). Where
// it cannot list a window's changes (complexOf: a tenth or more of the
// haplotypes aligned there in no row it would show) it says so, shows no row
// and no link to Multiway synteny, and shows the graph only where it reads
// alone. AMY1 has lanes of its own, whose bands are alignments held to the
// sequences in jb2hubs' build, and their link may stand there (ownLanes).

import { holdsSkip } from './moved.mjs'
import { rowCalled } from './animals.mjs'
import { GROUP, LANE } from './template.mjs'

const EXCLUDED = ['CHM13#'] // the page leaves the second reference out: it counts 462 of the file's 463
const STRUCTURAL_BP = 50
// one change's breakpoints jitter between assemblies: truvari bench matches
// calls whose starts and ends lie within its default refdist, 500 bp
const SAME_CHANGE_BP = 500
// jb2hubs' word for a stretch a haplotype has no call over
const NO_CALL = 'unknown'
// a map draws every row besides the reference's where there are at most this
// many lists of the fewest carriers or more, else the commonest 7
const COMPLETE_ROWS = 10

const UNITS = { bp: 1, kb: 1e3, Mb: 1e6 }
// the reference the page's graph cuts past each end of its window, and the
// longest node of the HPRC graphs (vg chop 1024)
const CUT_CONTEXT_BP = 1000
const NODE_BP = 1024
// the page's graph folds every change under this into the reference
// (jb2hubs' FOLD_BELOW_BP), so one in the cut past the window draws nothing
const FOLD_BP = 1000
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
// kb", "skips 264 bp", "adds 3.81–4.27 kb", "12 kb inversion", "94.1 kb
// duplication", a cited allele's "−α3.7 (skips 3.81 kb)"
export const changeSaid = text => {
  const words = /^.* \(([^()]*)\)$/.exec(text)?.[1] ?? text
  const replaced = /^(.+) replaced by (.+)$/.exec(words)
  const route = /^(skips|adds) (.+)$/.exec(words)
  const named = /^(.+) (duplication|inversion)$/.exec(words)
  const said = replaced ? { kind: 'replaced', ref: rangeOf(replaced[1]), alt: rangeOf(replaced[2]) } : route ? { kind: route[1], size: rangeOf(route[2]) } : named ? { kind: named[2], size: rangeOf(named[1]) } : undefined
  return said && (said.kind === 'replaced' ? said.ref && said.alt : said.size) ? said : undefined
}

const structural = d => d.altLength !== d.refEnd - d.refStart || d.invertedBp > 0 || d.repeatedBp > 0
const piece = d => ({ refStart: d.refStart, refEnd: d.refEnd, ref: d.refEnd - d.refStart, alt: d.altLength, delta: d.altLength - (d.refEnd - d.refStart), inverted: d.invertedBp, repeated: d.repeatedBp, parts: [d] })
// its runs as gfa-tabix documents joinDepartures (joinedOf below): a piece
// under 50 bp on both sides joins only another such
const runsOf = departures => joinedOf(departures).map(r => ({ ...r, repeated: r.parts.reduce((n, d) => n + d.repeatedBp, 0) }))
export const runsOfDepartures = departures => runsOf(departures)
const summed = ds => ds.map(piece).reduce((s, p) => ({ refStart: Math.min(s.refStart, p.refStart), refEnd: Math.max(s.refEnd, p.refEnd), ref: s.ref + p.ref, alt: s.alt + p.alt, delta: s.delta + p.delta, inverted: s.inverted + p.inverted, repeated: s.repeated + p.repeated }), { refStart: Infinity, refEnd: -Infinity, ref: 0, alt: 0, delta: 0, inverted: 0, repeated: 0 })

// A haplotype's departures as this check takes them, whatever the reader said of
// each: across contig the graph lacks (`lacking`, the departure records with
// `missingBp`, by where and on which strand they leave the reference and rejoin
// it), a run of N in the assembly or a stretch the graph's builder left out, and
// over a run of N in the reference (`referenceN`), what the haplotype has is not
// known, so the departure is no change (`gap`) and its haplotype has no call
// there. HPRC's graph lacks 10 kb of 370 haplotypes at chr2:88,807,032 that is
// GRCh38's own sequence, and GRCh38 has 50,000 N at chr2:97,439,618. A record may
// be one part of what the reader gives as one departure, which it then shares an
// end with: a walk on the + strand leaves at a departure's start and rejoins at
// its end, one on the - strand the other way round. Fly's BDSC_1570 leaves at
// chrX:2,781,262 twice, on the + strand for sequence it has and on the - strand
// for 40 kb the graph lacks
const holdsRecord = (d, { leave, rejoin }) =>
  (Math.min(leave.pos, rejoin.pos) >= d.refStart && Math.max(leave.pos, rejoin.pos) <= d.refEnd) ||
  leave.pos === (leave.reversed ? d.refEnd : d.refStart) ||
  rejoin.pos === (rejoin.reversed ? d.refStart : d.refEnd)
export const unknownMarked = (departures, lacking = [], referenceN = []) => {
  const stops = lacking.flatMap(r => [r.leave.pos, r.rejoin.pos])
  const out = departures.map(({ gap, loaded, ...d }) => {
    const overN = d.refEnd > d.refStart && referenceN.some(([a, b]) => a < d.refEnd && b > d.refStart)
    if (overN) stops.push(d.refStart, d.refEnd)
    return overN || lacking.some(r => holdsRecord(d, r)) ? { ...d, loaded: false, gap: true } : loaded === false && !gap ? { ...d, loaded } : d
  })
  // One that leaves or rejoins the reference under STRUCTURAL_BP from where a walk stops at one of these has too
  // little of its contig on that side to show that what it leaves out is not in the contig nobody sees, and neither
  // has the next one as near to it, small pieces by themselves and the rest by themselves, as runs join. The graph
  // has 1 bp of fly's GUM_HiFi between 457 kb it lacks and a jump of 4.6 kb at chr2L:2.22 Mb, which are in those
  for (const kind of [small, d => !small(d)]) {
    let near = [...stops]
    while (near.length > 0) {
      const taken = out.filter(d => !d.gap && (changing(d) || d.loaded === false) && kind(d) && near.some(p => [d.refStart, d.refEnd].some(e => Math.abs(e - p) < STRUCTURAL_BP)))
      for (const d of taken) Object.assign(d, { loaded: false, gap: true })
      near = taken.flatMap(d => [d.refStart, d.refEnd])
    }
  }
  return out
}

// Of a haplotype's changes over a stretch of moved-copies.tsv and the stretch's
// own length on either side, the skip of it and the copy beside it, each four
// fifths of it or more: the haplotype has the stretch after all, so neither is a
// change. The skip lies on the stretch by four fifths. The copy is the nearest
// gain that is enough, or else the nearest that are together
const grownBy = d => d.altLength - (d.refEnd - d.refStart)
const sized = d => !d.gap && Math.abs(grownBy(d)) >= STRUCTURAL_BP
export const movedPieces = (departures, [start, end]) => {
  const least = 0.8 * (end - start)
  const apart = d => Math.max(d.refStart - end, start - d.refEnd, 0)
  const covers = d => Math.min(d.refEnd, end) - Math.max(d.refStart, start)
  const skipped = departures.filter(d => sized(d) && grownBy(d) < 0 && covers(d) >= 0.8 * (d.refEnd - d.refStart))
  if (skipped.reduce((n, d) => n + covers(d), 0) < least) return []
  const gains = departures.filter(d => sized(d) && grownBy(d) > 0 && apart(d) <= end - start).sort((a, b) => apart(a) - apart(b))
  const alone = gains.find(d => grownBy(d) >= least)
  if (alone) return [...skipped, alone]
  let made = 0
  const together = gains.filter(d => made < least && (made += grownBy(d)) > 0)
  return made >= least ? [...skipped, ...together] : []
}
// Those pieces, found again in a read of another window
export const movedMarked = (departures, pieces) => {
  const same = (a, b) => grownBy(a) > 0 === grownBy(b) > 0 && a.refStart - b.refEnd <= STRUCTURAL_BP && b.refStart - a.refEnd <= STRUCTURAL_BP
  return pieces.length === 0 ? departures : departures.map(d => (sized(d) && pieces.some(p => same(d, p)) ? { ...d, loaded: false, gap: true, moved: true } : d))
}

const covers = (spans, a, b) => spans.some(([s, e]) => s <= a && e >= b)
const less = (spans, cuts) => cuts.reduce((out, c) => out.flatMap(([a, b]) => (c.refEnd <= a || c.refStart >= b ? [[a, b]] : [[a, c.refStart], [c.refEnd, b]].filter(([s, e]) => s < e))), spans)
// the stretches a haplotype's walks cover, less those across a gap
// (unknownMarked), whose reference it may have or lack; one with none between
// its two sides takes 1 bp
const walkedOf = (read, h) => less(read.covered.get(h) ?? [], (read.departures.get(h) ?? []).filter(d => d.gap).map(d => ({ refStart: d.refStart, refEnd: Math.max(d.refEnd, d.refStart + 1) })))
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
const sameLength = departures => departures.filter(d => !structural(d) && !d.gap).map(d => ({ ...piece(d), alone: true }))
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
      const covered = walkedOf(read, h)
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
//                in no row: it is not read whole here. A departure over a run
//                of N, in the assembly or in the reference, or over contig the
//                graph lacks (`gap`, unknownMarked) is not loaded either, and
//                no run: it is no call
//   written      sizes to two significant figures ("54 kb", "2.6 kb"), a
//                rounded three-digit bp size marked "~" ("~570 bp"); "skips"
//                or "adds" only where the other side is 0 bp, else "A
//                replaced by B"; a run turning the floor with a net under it
//                its stretch's "inversion"; a run past an edge adds ", starting
//                before this window", ", ending after this window" or both
//   places       each change's stretch within the window, a point taking 1 bp
//                (one at the window's end its last base), overlapping ones of
//                every placed haplotype merged
//   no call      over each stretch of the window, of the floor or more, that
//                the haplotype's covered spans leave out (no path of it covers
//                it, or two do: gfa-tabix's `covered` leaves both out) or that
//                a departure with `gap` leaves out, and at such a departure
//                with the floor or more on either side, though the window
//                holds less of it, a point taking 1 bp. And, of whatever size,
//                over what keeps it from a call at a place, where it has none:
//                its covered spans do not span the place whole, or a stretch
//                it passes twice touches it (`passedTwice`: a tandem copy, the
//                walk file's own count of its passes) and does not lie in it
//                whole, clear of the window's edges, or a departure with `gap`
//                touches it. That is each stretch of the place that its
//                covered spans leave out and each gap of the walk file's that
//                touches it, whole, but no piece that only a list of moved
//                copies takes for no change (`moved`), which can be a single
//                base; the point where one of its contigs ends and the next
//                starts; and all of the place that it passes twice. Those that
//                touch are one stretch, and one takes in each change that it
//                overlaps, which is not in the list
//   a spot       of the changes of every placed haplotype at one place
//                written alike, those whose starts and whose ends all lie
//                within SAME_CHANGE_BP, the stretch of the first of them by
//                start. Of the stretches with no call, those whose starts and
//                whose ends all lie within the floor, from the first start to
//                the last end
//   a list       its changes at each place in place order, words then spot
//                sorted within a place, two alike at different spots apart; then
//                "unknown" at the spot of each stretch it has no call over
//   an allele    a change inside the window whose every member's own change is
//                of the allele's kind (a gain only an insertion, a loss only a
//                deletion), within 1 kb of it and of its size within a tenth,
//                reads as the allele's name; lists then identical are one group
//   placed       as gfa-tabix's structuralForms places them (the reader's, not
//                the page's), less those not read whole
//   left out     a haplotype with an empty list whose walks leave a stretch
//                more than half the placed haplotypes walk, read whole or
//                not, or more than half of those read whole; or one with a
//                run wholly past an edge, in the 1 kb the graph is cut past
//                it, with a side of the floor and 1 kb or more, which the
//                graph draws on the thread its row would light (a skip that
//                ends where the window starts among them)
const twoFigures = n => {
  const r = Number(n.toPrecision(2))
  return r >= 1e6 ? `${Number((r / 1e6).toPrecision(2))} Mb` : r >= 1000 ? `${Number((r / 1e3).toPrecision(2))} kb` : r >= 100 ? `~${r} bp` : `${r} bp`
}
const edgeWords = c => (c.before && c.after ? ', starting before and ending after this window' : c.before ? ', starting before this window' : c.after ? ', ending after this window' : '')
const wordsOf = c => `${c.inv ? `${twoFigures(c.refEnd - c.refStart)} inversion` : c.ref === 0 ? `adds ${twoFigures(c.alt)}` : c.alt === 0 ? `skips ${twoFigures(c.ref)}` : `${twoFigures(c.ref)} replaced by ${twoFigures(c.alt)}`}${edgeWords(c)}`

// joined as gfa-tabix documents it: small with small, the rest with the rest
const changing = d => d.altLength !== d.refEnd - d.refStart || d.invertedBp > 0 || d.repeatedBp > 0
const small = d => d.refEnd - d.refStart < STRUCTURAL_BP && d.altLength < STRUCTURAL_BP
const joinAll = ds => {
  const runs = []
  for (const d of ds) {
    const last = runs.at(-1)
    if (last && !d.gap && !last.parts[0].gap && d.refStart - last.refEnd < STRUCTURAL_BP) {
      last.parts.push(d)
      last.refEnd = Math.max(last.refEnd, d.refEnd)
    } else runs.push({ refStart: d.refStart, refEnd: d.refEnd, parts: [d] })
  }
  return runs.map(r => ({ ...r, ref: r.parts.reduce((n, d) => n + d.refEnd - d.refStart, 0), alt: r.parts.reduce((n, d) => n + d.altLength, 0), inverted: r.parts.reduce((n, d) => n + d.invertedBp, 0), delta: r.parts.reduce((n, d) => n + d.altLength - (d.refEnd - d.refStart), 0) }))
}
// a departure with `gap` (unknownMarked) is no change, and none joins across it
export const joinedOf = departures => {
  const ds = departures.filter(d => d.gap || changing(d)).toSorted((a, b) => a.refStart - b.refStart)
  return [...joinAll(ds.filter(d => d.gap || small(d))), ...joinAll(ds.filter(d => d.gap || !small(d)))].filter(r => !r.parts[0].gap).sort((a, b) => a.refStart - b.refStart || a.refEnd - b.refEnd)
}
const touchesWin = (r, win) => (r.refStart === r.refEnd ? r.refStart >= win.start && r.refStart <= win.end : r.refEnd > win.start && r.refStart < win.end)

// where a change lies in the window, a point taking 1 bp, one at the window's end its last base
const clipTo = (c, win) => {
  const s = Math.min(Math.max(c.refStart, win.start), win.end - 1)
  return [s, Math.max(s + 1, Math.min(Math.max(c.refEnd, c.refStart + 1), win.end))]
}

// whether a haplotype's own change, read whole, is an allele's change d: of
// its kind, with d.left bases (none unless stated) on its other side, of its size within a tenth, and within 1 kb of the place d is
// stated at, else of the allele's span
const isAllele = (c, a, d) => {
  const size = d.gain ? c.alt : c.ref
  const near = d.at === undefined ? a.start - 1000 <= c.refEnd && c.refStart <= a.end + 1000 : Math.abs(c.refStart - d.at) <= 1000 && Math.abs(c.refEnd - d.at) <= 1000
  const other = d.gain ? c.ref : c.alt
  const within = (bp, stated) => Math.abs(stated - bp) <= 0.1 * Math.max(stated, bp)
  return !c.inv && within(other, d.left ?? 0) && near && within(size, d.bp)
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
// load, or with `gap`, touches it, a point at either end included
const calledAt = (covered, twice, [a, b], win, departures = []) => covers(covered, a, b) && twice.every(([s, e]) => e <= a || s >= b || (s >= a && e <= b && s > win.start && e < win.end)) && departures.every(d => d.loaded !== false || (d.refStart === d.refEnd ? d.refEnd < a || d.refStart > b : d.refEnd <= a || d.refStart >= b))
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
  const clip = c => clipTo(c, win)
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
  // the stretches of the window that `covered` leaves out
  const holes = covered => {
    const gaps = []
    let at = win.start
    for (const [a, b] of covered.toSorted((x, y) => x[0] - y[0])) {
      if (a > at && at < win.end) gaps.push([at, Math.min(a, win.end)])
      at = Math.max(at, b)
    }
    return at < win.end ? [...gaps, [at, win.end]] : gaps
  }
  // the stretches each haplotype has no call over: those of the floor or more, and what keeps it from one at each place
  const across = ([a, b]) => ([s, e]) => s < b && a < e
  const uncalled = new Map(
    own.map(({ h, covered, twice, departures }) => {
      const gaps = departures.filter(d => d.gap && touchesWin(d, win))
      const long = [...holes(walkedOf(read, h)).filter(([a, b]) => b - a >= floor), ...gaps.filter(d => Math.max(d.refEnd - d.refStart, d.altLength) >= floor).map(clip)]
      const at = places
        .filter(place => !calledAt(covered, twice, place, win, departures))
        .flatMap(([a, b]) => [
          ...gaps.filter(d => !d.moved && touchesWin(d, { start: a, end: b })).map(clip),
          ...holes(covered).filter(across([a, b])),
          ...covered.flatMap(([s]) => (s > a && s < b && covered.some(([, e]) => e === s) ? [[s, s + 1]] : [])),
          ...twice.filter(across([a, b])).map(([s, e]) => [Math.max(s, a), Math.min(e, b)]),
        ])
      return [h, merged([...long, ...at])]
    }),
  )
  // and with each change of its own that one of them overlaps
  const withChanges = (spans, changes) => {
    const more = changes.filter(c => spans.some(across(c)) && !covers(spans, ...c))
    return more.length > 0 ? withChanges(merged([...spans, ...more]), changes) : spans
  }
  const ownChanges = new Map(own.map(x => [x.h, x.changes.filter(c => c.whole).map(clip)]))
  const noCalls = new Map([...uncalled].map(([h, spans]) => [h, withChanges(spans, ownChanges.get(h))]))
  const noCallSpots = new Map()
  const held = []
  for (const none of kept.flatMap(x => noCalls.get(x.h)).sort((p, q) => p[0] - q[0] || p[1] - q[1])) {
    const [a, b] = none
    const near = held.find(h => a - h.spot[0] <= floor && b - h.least <= floor && h.spot[1] - b <= floor)
    if (near) [near.least, near.spot[1]] = [Math.min(near.least, b), Math.max(near.spot[1], b)]
    else held.push({ spot: [a, b], least: b })
    noCallSpots.set(none, (near ?? held.at(-1)).spot)
  }
  const bySpot = (p, q) => p.spot[0] - q.spot[0] || p.spot[1] - q.spot[1]
  const lists = kept.map(x => {
    const none = noCalls.get(x.h)
    const items = x.changes
      .filter(c => !none.some(([a, b]) => clip(c)[0] < b && a < clip(c)[1]))
      .map(c => ({ site: siteOf(c), words: wordsOf(c), spot: spots.get(c), change: c }))
      .concat([...new Set(none.map(n => noCallSpots.get(n)))].map(spot => ({ site: places.length, words: NO_CALL, spot })))
      .sort((p, q) => p.site - q.site || p.words.localeCompare(q.words) || bySpot(p, q))
    return { h: x.h, items, covered: walkedOf(read, x.h) }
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
  const most = [[...read.reader.placed].map(h => walkedOf(read, h)), lists.map(l => l.covered)].flatMap(walks => mostWalk(walks, win))
  const cut = { start: win.start - CUT_CONTEXT_BP, end: win.end + CUT_CONTEXT_BP }
  const drawnPast = h => joinedOf(read.departures.get(h) ?? []).some(r => !touchesWin(r, win) && touchesWin(r, cut) && Math.max(r.ref, r.alt) >= Math.max(floor, FOLD_BP))
  // a haplotype with a no call of the floor or more, of the reference or of its own
  const unknownHere = h => (read.departures.get(h) ?? []).some(d => d.gap && d.refStart <= win.end && d.refEnd >= win.start && Math.max(d.refEnd - d.refStart, d.altLength) >= floor)
  const leftOut = new Set(lists.filter(l => l.items.length === 0 && (holes(l.covered).some(([a, b]) => most.some(([s, e]) => a < e && s < b)) || drawnPast(l.h))).map(l => l.h))
  const gapped = new Set(kept.map(x => x.h).filter(unknownHere))
  return { places, lists, groups: [...groups.values()].map(g => ({ ...g, haplotypes: g.members.map(m => m.l.h).sort() })), leftOut, notWhole, gapped, uncalled, noCalls, ownChanges, placed: kept.map(x => x.h), minCarriers: read.reader.minCarriers }
}

// the page as rows: each row of the map with its hovers and marks, and the
// key and ruler. A row shows its group alone, so its name, the changes in
// words, is what its hover leads with: "adds 14 kb: adds 14 kb at 42.126 Mb,
// HG00408#2 among them"
// `place` is the row's name without the alleles: "Group 2", or its animals
const calledBy = (place, group) => [place, ...new Set((group?.items ?? []).filter(x => x.allele).map(x => x.words))].reduce((said, name, k) => `${said}${k === 1 ? ' · ' : ', '}${name}`)
const nameIn = about => about.replace(/, \S+ among them$/, '').replace(/: .*$/, '')
const CHANGE_LOOKS = new Set(['deletion', 'insertion', 'replacement', 'duplication', 'inversion', 'shift'])
// what a screen reader says of a row, which is a button where a click lights it in the graph
const SPOKEN = new Set(['button.ui-lane@aria-label', 'div.ui-lane[role=group]@aria-label'])
export function pageModel(strings) {
  const rows = []
  let open
  let spoken
  for (const s of strings) {
    const tag = s.place.replace(/@.*$/, '')
    const attr = /@(.*)$/.exec(s.place)?.[1]
    if (SPOKEN.has(s.place)) spoken = s.raw ?? s.text
    else if (tag === 'span.ui-lane-name' && attr === 'title') {
      open = { about: s.text, aboutRaw: s.raw ?? s.text, name: nameIn(s.text), nameRaw: nameIn(s.raw ?? s.text), spoken, marks: [], src: [s] }
      spoken = undefined
      rows.push(open)
    } else if (tag === 'span.ui-lane-name' && !attr) {
      if (open && open.group === undefined) {
        open.group = s.raw ?? s.text
        open.src.push(s)
      } else open = undefined
    } else if (tag.startsWith('span.ui-mark.') && attr === 'title' && open?.marks) {
      const look = tag.slice('span.ui-mark.'.length)
      open.marks.push({ kind: CHANGE_LOOKS.has(look.split('.')[0]) ? 'change' : look, look: look.replace(/\.(?:gain|loss)$/, ''), title: s.text, raw: s.raw ?? s.text, at: s.at, mark: s.mark, src: s })
    } else if (tag === 'span.ui-tick' || tag === 'span') open = undefined
  }
  const said = place => strings.filter(s => s.place === place).map(s => s.text)
  return {
    rows: rows.filter(r => r.about),
    live: said('p[aria-live]'),
    hints: said('p.ui-hint'),
    legend: said('li'),
    key: strings.filter(s => s.place === 'li' && s.looks),
    ticks: strings.filter(s => s.place === 'span.ui-tick'),
  }
}

// where a mark is drawn, in bases of the window the map spans
export const spanOf = (mark, window) => mark.at && [window.start + (mark.at.left / 100) * (window.end - window.start), window.start + ((mark.at.left + mark.at.width) / 100) * (window.end - window.start)]

// the ruler's decimals of a megabase for a window, as its ticks are written
const TICK_STEPS = [1000, 2000, 5000, 10_000, 20_000, 50_000, 100_000, 200_000, 500_000]
const rulerDigits = span => ((TICK_STEPS.find(s => span / s <= 6) ?? 1_000_000) >= 10_000 ? 2 : 3)

// a token of a row's name: the change's words, and where it lies where the
// name says so: "adds 82 kb at 161.61 Mb", "at 161.51–161.59 Mb", "adds ~200
// bp at 5,000", "unknown at 50.80 Mb", "unknown at 5,001–6,200"
const tokenOf = token => {
  const mb = /^(.*) at (\d+\.(\d+))(?:–(\d+\.\d+))? Mb$/.exec(token)
  const bp = /^(.*) at ([\d,]+)(?:–([\d,]+))?$/.exec(token)
  return mb ? { words: mb[1], at: [Number(mb[2]), Number(mb[4] ?? mb[2])], unit: 'Mb', digits: mb[3].length } : bp ? { words: bp[1], at: [number(bp[2]), number(bp[3] ?? bp[2])], unit: 'bp' } : { words: token }
}
// a name's tokens: its changes, comma-separated, a change running past the
// window keeping its own ", starting before this window", and ", and N more
// changes" counting the rest, then "unknown at" once for all the places that
// its haplotypes are unknown at, "A, B and C Mb", a token each. An allele's own
// name is one token whatever commas it holds ("qSW5, no deletion"): `alleles`
// are those the row's list names
const HELD_COMMA = '\u0001'
const UNKNOWN_AT = `${NO_CALL} at `
const placesIn = text => {
  const [, places, unit = ''] = /^(.*?)( Mb)?$/.exec(text)
  return /^(?:\S+(?:, \S+)* and )?\S+$/.test(places) ? places.split(/, | and /).map(p => `${UNKNOWN_AT}${p}${unit}`) : [`${UNKNOWN_AT}${text}`]
}
const tokensOf = (said, alleles = []) => {
  const name = alleles.reduce((n, a) => n.replaceAll(a, a.replaceAll(', ', HELD_COMMA)), said)
  const more = /^(.*), and (\d+) more changes?$/.exec(name)
  const unknown = name.indexOf(UNKNOWN_AT)
  if (unknown >= 0) {
    const before = name.slice(0, unknown).replace(/, $/, '')
    return { listed: [...(before === '' ? [] : tokensOf(before).listed), ...placesIn(name.slice(unknown + UNKNOWN_AT.length)).map(tokenOf)], more: 0 }
  }
  const pieces = (more ? more[1] : name).split(', ').reduce((out, p) => (/^(?:starting before|ending after)\b/.test(p) && out.length > 0 ? [...out.slice(0, -1), `${out.at(-1)}, ${p}`] : [...out, p]), [])
  return { listed: pieces.map(p => tokenOf(p.replaceAll(HELD_COMMA, ', '))), more: more ? Number(more[2]) : 0 }
}
const allelesOf = group => group.items.filter(x => x.allele).map(x => x.words)

// the members' own items at a group's item
const ownAt = (group, k) => group.members.map(({ l, at }) => l.items[at[k]])

// a name is a group's words: each listed token a distinct item's, "and N more
// changes" the rest of its changes, "unknown" only where it says where;
// where a token says where, each member's own change starts there, to the
// ruler's precision, one figure more or the bp, or the stretch it has no call
// over does, to the bp with its last base too. A name that says of one such
// stretch where it is says so of each, and that of a row with no change does
function nameHolds(name, group, win, digits) {
  const { listed, more } = tokensOf(name, allelesOf(group))
  const fine = new Set(listed.filter(t => t.at).map(t => t.digits))
  if (fine.size > 1 || [...fine].some(n => n !== undefined && n !== digits && n !== digits + 1)) return false
  const used = new Set()
  const fits = listed.every(t => {
    const k = group.items.findIndex((item, i) => !used.has(i) && item.words === t.words && placeHolds(t, group, i))
    if (k >= 0) used.add(k)
    return k >= 0 && (t.words !== NO_CALL || !!t.at || !group.items.some(x => x.change))
  })
  const changes = group.items.filter(x => x.change).length
  const listedChanges = [...used].filter(i => group.items[i].change).length
  const told = i => listed.some(t => t.words === NO_CALL && placeHolds(t, group, i))
  const unknown = changes === 0 || listed.some(t => t.words === NO_CALL)
  return fits && listed.length > 0 && listedChanges + more === changes && (!unknown || group.items.every((x, i) => x.change || told(i)))
}
// a place as the page writes regions, 1-based: a stretch by its first base, an
// insertion by the base it follows
const firstBase = (s, e) => (s === e ? s : s + 1)
function placeHolds(t, group, k) {
  const said = x => (t.unit === 'Mb' ? Number((x / 1e6).toFixed(t.digits)) : x)
  const { change, spot } = group.items[k]
  if (t.at && !change) {
    const first = said(firstBase(...spot))
    return t.at[0] === first && t.at[1] === (t.unit === 'Mb' ? first : spot[1])
  }
  const starts = ownAt(group, k).map(i => i.change && firstBase(i.change.refStart, i.change.refEnd))
  return !t.at || starts.every(x => said(x) >= t.at[0] && said(x) <= t.at[1])
}

// a list's changes and stretches without a call with their places at these
// digits of a megabase: where two rows' are the same, no name at them tells the
// two apart
const placedAt = (group, digits) => {
  const at = x => (x / 1e6).toFixed(digits)
  const items = group.items.map((item, k) => {
    const starts = item.change ? ownAt(group, k).map(i => firstBase(i.change.refStart, i.change.refEnd)) : [firstBase(...item.spot)]
    return `${item.words} ${at(starts.reduce((a, b) => Math.min(a, b), Infinity))} ${at(starts.reduce((a, b) => Math.max(a, b), -Infinity))}`
  })
  return [...items.filter((_, k) => group.items[k].change), ...new Set(items.filter((_, k) => !group.items[k].change))].toSorted().join('|')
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
      : said.kind === 'skips'
        ? sides.every(c => c.alt === 0) && same(said.size, sides.map(c => c.ref))
        : said.kind === 'adds'
          ? sides.every(c => c.ref === 0) && same(said.size, sides.map(c => c.alt))
          : said.kind === 'inversion'
            ? same(said.size, sides.map(c => c.refEnd - c.refStart))
            : false)
  )
}

const OUTLINE_KEY = 'about the same length here, sequence not compared'
// the key's lines: the look its swatch has, and what it says of each mark of that colour
const KEY_LINES = [
  ['deletion', { deletion: 'skips', 'deletion point': 'skips', 'replacement loss': 'shorter here', 'replacement loss point': 'shorter here' }],
  ['insertion', { insertion: 'adds', 'replacement gain': 'longer here', 'replacement gain point': 'longer here' }],
  ['duplication', { duplication: 'duplicated stretch' }],
  ['inversion', { inversion: 'inversion' }],
  ['replacement even', { 'replacement even': OUTLINE_KEY }],
  ['uncalled', { uncalled: 'unknown' }],
]
// the lines a map with these marks has, each saying what its colour means there and no more
const keyLinesOf = marks =>
  KEY_LINES.flatMap(([swatch, words]) => {
    const said = [...new Set(Object.entries(words).flatMap(([mark, word]) => (marks.has(mark) ? [word] : [])))]
    return said.length > 0 ? [`${swatch}: ${said.join(', or ')}`] : []
  })
// the look a change is drawn with: its kind by its sides, a replacement whose
// two sides are written alike the outline
const lookOf = c => (c.inv ? 'inversion' : c.ref === 0 ? 'insertion' : c.alt === 0 ? 'deletion' : twoFigures(c.ref) === twoFigures(c.alt) ? 'replacement.even' : 'replacement')

// the row of those with no change, by what the page calls it
const isReference = r => /^No change of /.test(r.name ?? '')

// every row of a drawn map held to the walk file's lists exactly: each row
// is one group, member for member, named by its words; the reference row the
// empty list less those left out, drawn first if anyone is in it and only
// then; no group not
// drawn larger than a row drawn, and every one drawn where there are at most
// COMPLETE_ROWS; no two rows of one name; no haplotype of the reference row
// with a mark gfa-tabix's haplotypeMarks finds at the floor; each mark drawn
// with its start and end within SAME_CHANGE_BP of those of each member's own
// change written as it; grey over each stretch a member has no call over, and
// over nothing else, by where the page draws it; and each member's own change in
// the row's words, or wholly under the grey
const nearBp = (c, m) => Math.abs(c.refStart - m.start) <= SAME_CHANGE_BP && Math.abs(c.refEnd - m.end) <= SAME_CHANGE_BP
function rowsTruth(model, shown, read, check, L) {
  const rows = shown.rows ?? []
  const listOf = new Map(L.lists.map(l => [l.h, l]))
  const win = read.window
  const digits = rulerDigits(win.end - win.start)
  const groups = L.groups.map(g => ({ ...g, places: L.places }))
  const bySet = new Map(groups.map(g => [g.haplotypes.join(','), g]))
  const empty = groups.find(g => g.key === '')
  const reference = (empty?.haplotypes ?? []).filter(h => !L.leftOut.has(h))
  const drawnGroups = []
  // a haplotype's own changes of the floor or more touching the window, read
  // off its departures: each joined run, as a second read holds it whole past
  // an edge, and each departure of the reference's length, with a side at the
  // floor
  const floor = read.floorBp
  const reaching = h => {
    const departures = read.departures.get(h) ?? []
    const runs = joinedOf(departures)
      .filter(r => touchesWin(r, win))
      .map(r => (r.refStart < win.start || r.refEnd > win.end ? (wholeRun(read, h, r)?.run ?? r) : r))
    return [...runs, ...sameLength(departures).filter(r => touchesWin(r, win))].filter(r => reaches(r, floor))
  }
  const noCalls = h => L.noCalls.get(h) ?? []
  const without = (spans, cuts) => less(spans, cuts.map(([a, b]) => ({ refStart: a, refEnd: b })))
  // each stretch without a call grey from end to end, and each grey block over one, with no more than the floor of it, at
  // an end or between two, over what the haplotype has a call at. And each change of its own in the row's words and among
  // its marks, or held whole by a grey block
  const uncalledTruth = (r, members, name, group) => {
    const drawn = r.marks.filter(m => m.look === 'uncalled').map(m => spanOf(m, win)?.map(Math.round) ?? [Number.NaN, Number.NaN])
    const bare = members.flatMap(h => without(L.uncalled.get(h) ?? [], drawn).map(s => `${h} has no call over ${s.join('-')}, not drawn grey`))
    const over = drawn.flatMap(d =>
      members.flatMap(h => {
        const called = without([d], noCalls(h))
        return called.some(([a, b]) => !(b - a <= floor)) || !noCalls(h).some(([a, b]) => a < d[1] && d[0] < b) ? [`grey over ${d.join('-')}, where ${h} has a call over ${called.map(s => s.join('-')).join(', ')}`] : []
      }),
    )
    const wrong = [...bare, ...over]
    check('row-uncalled', r.about, name, wrong.length === 0, [`${drawn.length} grey blocks for ${members.length} haplotypes; ${wrong.length} wrong${wrong.length ? `: ${wrong.slice(0, 3).join('; ')}` : ''}`], undefined, r.src)
    const listed = h => new Set((listOf.get(h)?.items ?? []).flatMap(i => (i.change ? [clipTo(i.change, win).join('-')] : [])))
    const untold = members.flatMap(h => (L.ownChanges.get(h) ?? []).filter(c => !listed(h).has(c.join('-')) && !covers(drawn, ...c)).map(c => `${h} has a change at ${c.join('-')}, in no word of the row and not under the grey`))
    const [marks, items] = [r.marks.filter(m => m.kind === 'change').length, group?.items.filter(x => x.change).length ?? 0]
    check('row-told', r.about, name, untold.length === 0 && (!group || marks === items), [`${marks} changes drawn of the ${items} in its list; ${untold.length} of its ${members.length} haplotypes' own in no word${untold.length ? `: ${untold.slice(0, 3).join('; ')}` : ''}`], undefined, r.src)
  }
  check('row-drawn', `${model.rows.length} rows`, 'rows', model.rows.length === rows.length, [`${rows.length} rows in the page's data`])
  // each row is called by its place, or by the animals in it, and by the cited alleles that its haplotypes make, by the walk file, and no other
  // word. A screen reader says its place and then its hover
  for (const [i, r] of model.rows.entries()) {
    const place = rowCalled(i, rows[i]?.members ?? [], shown.memberNames)
    const called = calledBy(place, bySet.get((rows[i]?.members ?? []).toSorted().join(',')))
    check('row-group', r.group ?? 'no name', r.name, r.group === called && (r.spoken === undefined || r.spoken === `${place}: ${r.aboutRaw}`), [`the walk file has it "${called}"${r.spoken === undefined ? '' : `; spoken as "${r.spoken}"`}`], undefined, r.src)
  }
  const firsts = model.rows.filter(isReference)
  check('first-row', firsts[0]?.about ?? 'no row of those with no change', 'reference', firsts.length === Math.min(reference.length, 1) && firsts.every(r => r === model.rows[0]), [`${reference.length} with no change at the floor, a call throughout and not left out; ${firsts.length} rows of none drawn${firsts.length > 0 && firsts[0] !== model.rows[0] ? ', not first' : ''}`], undefined, firsts.flatMap(r => r.src))
  model.rows.forEach((r, i) => {
    const data = rows[i]
    const members = (data?.members ?? []).toSorted()
    const src = r.src
    const among = /, (\S+) among them$/.exec(r.about ?? '')?.[1]
    const name = r.name ?? ''
    if (isReference(r)) {
      const same = members.length === reference.length && members.every((h, k) => h === reference.toSorted()[k])
      check('row-members', r.about, 'reference', same, [`${reference.length} with no change at the floor and not left out; the page's row holds ${members.length}${same ? '' : `: ${members.filter(h => !reference.includes(h)).slice(0, 3).join(', ')} not among them, ${reference.filter(h => !members.includes(h)).slice(0, 3).join(', ')} left out`}`], undefined, src)
      // the first row: each member placed, read whole, with a call throughout
      // and with no change of the floor or more
      const wrong = members.filter(h => !read.reader.placed.has(h) || L.notWhole.includes(h) || L.leftOut.has(h) || noCalls(h).length > 0 || reaching(h).length > 0)
      check('first-row', r.about, 'reference', wrong.length === 0, [`${wrong.length} of its ${members.length} not placed, not read whole, left out, with no call somewhere or with a change of ${floor} bp or more${wrong.length ? `: ${wrong.slice(0, 3).map(h => `${h} ${reaching(h).slice(0, 1).map(c => `${c.ref} bp replaced by ${c.alt} bp at ${c.refStart}`).join('') || (L.leftOut.has(h) ? 'left out' : 'no call somewhere')}`).join(', ')}` : ''}`], undefined, src)
      const marked = members.filter(h => read.reader.marked?.has(h))
      uncalledTruth(r, members, 'reference')
      check('row-reference-marks', r.about, 'reference', marked.length === 0, [`${marked.length} with a mark of gfa-tabix's haplotypeMarks at the floor${marked.length ? `: ${marked.slice(0, 3).join(', ')}` : ''}`], undefined, src)
    } else {
      // a drawn row's every member has a change of the floor or more, or no call
      // over some stretch
      const bare = members.filter(h => reaching(h).length === 0 && noCalls(h).length === 0)
      check('row-change', r.about, name, bare.length === 0, [`${bare.length} of its ${members.length} with no change of ${floor} bp or more and a call throughout${bare.length ? `: ${bare.slice(0, 3).join(', ')}` : ''}`], undefined, src)
      const g = bySet.get(members.join(','))
      uncalledTruth(r, members, name, g)
      if (g) drawnGroups.push(g)
      const near = g ? undefined : groups.map(x => ({ x, both: x.haplotypes.filter(h => members.includes(h)).length })).sort((a, b) => b.both - a.both)[0]?.x
      check('row-members', r.about, name, !!g && g.key !== '', g ? [`${g.haplotypes.length} make ${g.items.map(x => x.words).join(', ')}`] : [`no list is the row's ${members.length}; nearest ${near?.items.map(x => x.words).join(', ') || 'none'} (${near?.haplotypes.length}), apart: ${members.filter(h => !near?.haplotypes.includes(h)).slice(0, 3).join(', ')} | ${(near?.haplotypes ?? []).filter(h => !members.includes(h)).slice(0, 3).join(', ')}`], undefined, src)
      check('row-name', name, name, !!g && nameHolds(r.nameRaw ?? name, g, win, digits), [g ? `its list: ${g.items.map(x => x.words).join(', ')}` : 'no list'], undefined, src)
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
          // a member's own change written as the mark, or, where every member's
          // own change at the item reads as one allele (the groups' rule), its
          // own change at that item, of whatever size
          const asAllele = new Map(kk >= 0 && g.items[kk].allele ? g.members.map(({ l, at: k }) => [l.h, l.items[k[kk]]]) : [])
          const placedAs = h => (listOf.get(h)?.items ?? []).some(x => x.change && x.words === dm.state && nearBp(x.change, dm)) || (asAllele.get(h)?.change !== undefined && nearBp(asAllele.get(h).change, dm))
          const far = members.filter(h => !dm || !placedAs(h))
          check('row-place', mark.title, name, !!dm && far.length === 0, [`${far.length} of its ${members.length} with no own change written "${dm?.state}" starting and ending within 500 bp of ${dm?.start}–${dm?.end}${far.length ? `: ${far.slice(0, 3).map(h => `${h} at ${(listOf.get(h)?.items ?? []).filter(x => x.change && x.words === dm?.state).map(x => x.change.refStart).join(', ') || 'none'}`).join('; ')}` : ''}`])
          if (allele) check('row-allele', mark.title, name, kk >= 0 && g.items[kk].allele && g.items[kk].words === allele[1], [`${own.length} own changes${g?.items[kk]?.allele ? ` each ${g.items[kk].words}` : ', not each the allele'}`])
        }
      }
    }
    if (among) check('row-member', r.about, among, members.includes(among), [`${among} ${members.includes(among) ? 'is' : 'is not'} among the row's`])
  })
  // the outline's key line where an outline is drawn, and only there
  const outlined = model.rows.some(r => r.marks.some(m => m.look === 'replacement.even'))
  const keyed = model.legend.includes(OUTLINE_KEY)
  if (outlined || keyed) check('row-key-outline', OUTLINE_KEY, 'key', outlined === keyed, [`${outlined ? 'an' : 'no'} outline drawn, its key line ${keyed ? 'shown' : 'not shown'}`])
  // each key line has one swatch and says what the marks of its colour are, and each mark drawn has its line
  if (model.key.length > 0) {
    const due = keyLinesOf(new Set(model.rows.flatMap(r => r.marks.map(m => m.mark))))
    const lines = model.key.map(k => `${k.looks.join(', ')}: ${k.text}`)
    for (const [i, k] of model.key.entries()) check('row-key', k.text, 'key', due.includes(lines[i]), [`beside ${k.looks.join(', ')}; the marks drawn give ${due.join('; ')}`], undefined, [k])
    const bare = due.filter(line => !lines.includes(line))
    check('row-key', `${lines.length} lines in the key`, 'key', bare.length === 0, [`drawn with no line in the key: ${bare.join('; ') || 'none'}`])
  }
  const others = model.rows.filter(r => !isReference(r))
  const names = others.map(r => r.nameRaw)
  for (const r of others) check('row-unique', r.name, r.name, names.filter(x => x === r.nameRaw).length === 1, [`${names.filter(x => x === r.nameRaw).length} rows of this name`])
  // a name's places no finer than it takes: one figure more than the ruler's, or to the bp, only beside another row that
  // the coarser places leave alike
  const groupsOf = model.rows.map((_, i) => bySet.get((rows[i]?.members ?? []).toSorted().join(',')))
  model.rows.forEach((r, k) => {
    const g = groupsOf[k]
    const said = g && !isReference(r) ? tokensOf(r.nameRaw ?? r.name ?? '', allelesOf(g)).listed.filter(t => t.at) : []
    if (said.length === 0) return
    const coarser = [digits, digits + 1].filter(n => said.some(t => t.digits === undefined || t.digits > n))
    const alone = coarser.filter(n => !groupsOf.some(o => o && o !== g && placedAt(o, n) === placedAt(g, n)))
    check('row-finer', r.name, r.name, alone.length === 0, [alone.length === 0 ? `its places as coarse as they can be` : `at ${alone.join(' and ')} decimals of a megabase no other row has its places`], undefined, r.src)
  })
  const rowable = groups.filter(g => g.key !== '')
  const smallest = drawnGroups.reduce((n, g) => Math.min(n, g.haplotypes.length), Infinity)
  const larger = rowable.filter(g => !drawnGroups.includes(g) && g.haplotypes.length > smallest)
  const common = rowable.filter(g => g.haplotypes.length >= L.minCarriers).length
  check('rows-drawn', `${others.length} rows drawn`, 'rows', larger.length === 0 && others.length >= (common <= COMPLETE_ROWS ? common : 7), larger.length === 0 ? [`no list not drawn has more haplotypes than a row drawn; ${common} lists of ${L.minCarriers} or more`] : larger.slice(0, 3).map(g => `${g.items.map(x => x.words).join(', ')} (${g.haplotypes.length}) not drawn`))
}

// the allele card's words are the allele's own entry: its name, what it is,
// the papers that found it, a link's text read as a citation where it is
// one's authors ("Samano et al.") or year and journal ("2026, Genome Res")
const CITATION_PART = /(?: et al\.|^\d{4}, .+)$/
function allelesText(strings, shown, check) {
  const alleles = shown.alleles ?? []
  const entries = alleles.flatMap(a => [a.name, a.about, ...a.citations.map(c => c.label)])
  for (const s of strings.filter(x => x.place === 'p.ui-allele' || x.place === 'a')) {
    const raw = s.raw ?? s.text
    if (entries.some(e => e.includes(raw.replace(/\.$/, '')))) check('allele-text', s.text, 'allele', true, ['in the allele entry'], undefined, [s])
    else if (s.place === 'p.ui-allele' || CITATION_PART.test(raw)) check('allele-text', s.text, 'allele', false, ['in no cited allele entry'], undefined, [s])
  }
  // and each allele the window holds is told. Nothing held this until 30
  // December 2026, when taking the bars off took the card with them on every
  // page with no rows and no figure of its own: GSTM1 lost GSTM1*0 with
  // Seidegård et al. 1988, and dog's RSPO2 the furnishings insertion.
  // WHAT IT CANNOT CATCH: the alleles it holds the page to are the page's own
  // (`shown.alleles` is regionAnswer's), so it catches a page that holds an
  // allele and prints no card — the fault above — and not a page that stops
  // holding one. Were `allelesIn` or the wrong-copy rule to empty a window's
  // alleles, the expectation would empty with it and this would pass. To catch
  // that the gate would have to work out from the dataset's own list which
  // alleles a window holds, and reimplement the wrong-copy rule that withholds
  // them (fly's plexus). A check sharing a code path with what it polices
  // cannot catch it twice
  for (const a of alleles) {
    const told = strings.filter(x => x.place === 'p.ui-allele' && (x.raw ?? x.text).startsWith(`${a.name}.`))
    check('allele-told', a.name, 'allele', told.length > 0, [`${told.length} cards name it, of the ${alleles.length} the window holds`], undefined, told)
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
  [/^(?:row|lane)-group$/, 'pageGroups'],
  [/^row/, 'pageRows'],
  [/^allele-text/, 'pageAlleles'],
  [/^complex/, 'pageComplex'],
  [/^removed/, 'pageRemoved'],
  [/^floor$/, 'pageFloor'],
  [/^ruler$/, 'pageRuler'],
  [/^region/, 'pageRegion'],
  [/^gene/, 'pageGenes'],
  [/^abridged/, 'pageAbridged'],
  [/^graph-/, 'pageGraph'],
]
export const familyOfPart = part => FAMILY.find(([re]) => re.test(part))?.[1]

// jb2hubs' two refusals, written here apart from the page's. Its rows: a
// tenth or more of the haplotypes aligned in the window (their covered spans
// overlap it, the second reference aside) in none of the rows the page would
// show (inRows); there it says COMPLEX, and no map, row name, count of
// haplotypes or Multiway synteny link stands beside it. Its graph: refused (a
// cut too large, a fold that fails, or one of over 100 nodes or 70 routes for
// every haplotype and then for those placed); there no graph is drawn. Beside rows
// every graph not refused is drawn, however many nodes it has. With rows
// refused the graph is withheld too where it folds to over 25 nodes, where its
// fold offers no haplotype a choice (no node end with two links, no link back
// to its own node) or where it holds under nine tenths of the haplotypes
// aligned in the window. Where it is drawn, the message's second sentence says
// the graph shows the paths, and the graph lights no row, draws only
// haplotypes read whole and opens on the first of them by name. With the rows
// sound and the graph refused, or not asked for, the rows stand, plain, and
// GRAPH_REFUSED is said instead. With no row, none withheld and a fold that
// offers no haplotype a choice there is no graph, nor a layout of one to pick:
// NOTHING_TO_PLOT is said, and then what the graph's caption would say
export const COMPLEX = 'Changes here are not listed.'
const COMPLEX_GRAPH = 'The graph shows the paths haplotypes take here.'
const GRAPH_REFUSED = 'The graph is not drawn here.'
const NOTHING_TO_PLOT = 'Nothing to plot here.'
// Those words claim nothing is there, so they are due only where every
// compared haplotype is aligned in the window. Where some are not, the page
// says what is unknown instead: typed NPHP1 said "Nothing to plot here." over
// a window only 122 of 462 are aligned in
const SOME_UNKNOWN = 'Some haplotypes are unknown here, and the rest take one route.'
const CAPTION = /^(?:Changes under .* are left out|Drawn from the .* the graph is too large to draw)\.$/
const NOTE = 'p.ui-note'
// the message the page once gave in place of its map and graph alike
const COMPLEX_BEFORE = 'This region is too complex for this page to summarize.'
// the page's link to the alignment view, by its words
export const SYNTENY_LINK = 'Multiway synteny'
export const syntenyHref = links => links?.find(l => l.text.startsWith(SYNTENY_LINK))?.href
// a locus with lanes of its own: the fold's title, and the track its link
// opens. The link stands beside COMPLEX only with both, since any other link
// opens lanes whose ribbons pair AMY1's gene copies by graph node, wrongly
export const OWN_LANES = 'One haplotype of each common arrangement'
const OWN_TRACK = 'hprc_amy1_ribbons'
const ownLanes = strings => strings.some(s => s.place === 'summary' && s.text === OWN_LANES)
const opensOwnTrack = link => decodeURIComponent(link.href ?? '').includes(OWN_TRACK)
// the fold of lanes read off the walks, by its title beside rows and, where the
// graph alone is wrong and its rows are withheld (GSTM1), without them
const WALK_LANES = 'One haplotype of each group'
// at most this many of them are opened at once
const MOST_LANES = 10
// Where the walks pair near-identical gene copies wrongly, so that such lanes
// join one gene to another: AMY1, and each locus that the page says it of
// (`shown.lanesWrong`). A window over one opens none, beside rows or not
const LANES_WRONG = [{ refName: 'GRCh38#0#chr1', start: 103_610_000, end: 103_760_000 }]
const UNPLACED_SHARE = 0.1
const REFUSED_NODES = 100
const READABLE_NODES = 25
const SHOWN_ROWS = 7

// the haplotypes in the rows the page would show, from the walk file's lists
// as rowsTruth holds a drawn map to them: the reference row, the empty list
// less those left out, and each list of minCarriers or more, every one where
// there are at most COMPLETE_ROWS, else the commonest 7: no call, not read
// whole, left out, a list under minCarriers and a list past those drawn each
// leave a haplotype out. Where
// no row besides the reference's would be drawn the page draws no map and
// counts its forms instead, which hold every placed haplotype read whole, less
// those with a no call of the floor or more, of the reference or of their own,
// at a departure with `gap`: no row says so of them, and the page can't say that
// they are alike
const drawnLists = L => {
  const common = L.groups
    .filter(g => g.key !== '' && g.haplotypes.length >= L.minCarriers)
    .toSorted((a, b) => b.haplotypes.length - a.haplotypes.length)
  return common.length <= COMPLETE_ROWS ? common : common.slice(0, SHOWN_ROWS)
}
export function inRows(L) {
  const drawn = drawnLists(L)
  const reference = (L.groups.find(g => g.key === '')?.haplotypes ?? []).filter(h => !L.leftOut.has(h))
  return new Set(drawn.length === 0 ? L.placed.filter(h => !L.gapped.has(h)) : reference.concat(drawn.flatMap(g => g.haplotypes)))
}

// `read.covered` each haplotype of the read's stretches; `shown.fold` the
// drawing hubsPage.mjs folds itself from the page's request, where the page
// asked for one and its own drawing did not fail unrefused (`fold.unknown`),
// which leaves the graph's rule unjudged; `L` the walk file's lists, with the
// alleles the page cites
export function complexOf(read, shown = {}, L = writtenLists(read, shown.alleles ?? [])) {
  const { start, end } = read.window
  const { fold } = shown
  const rows = inRows(L)
  const compared = h => !EXCLUDED.some(p => h.startsWith(p))
  const everyCompared = [...read.covered.keys()].filter(compared)
  const aligned = everyCompared.filter(h => walkedOf(read, h).some(([a, b]) => a < end && b > start))
  const present = aligned.filter(h => !rows.has(h)).length
  const unjudged = fold?.unknown !== undefined
  const refused = !unjudged && fold?.refused === true
  const nodes = unjudged ? 0 : (fold?.nodes ?? 0)
  // a locus opened by its name shows lanes of its own and lists no change,
  // whatever its walks would give: the page doesn't read them
  const own = ownLanes(shown.strings ?? [])
  const rowsRefused = own || (aligned.length > 0 && present >= aligned.length * UNPLACED_SHARE)
  // beside rows only a refused fold withholds the graph
  const graphRefused = refused
  const tooManyNodes = nodes > READABLE_NODES
  // with rows refused, the haplotypes the graph and the lanes pick from: those
  // placed and read whole, by name
  const unreadWhole = new Set([...L.notWhole, ...(read.reader.pastEdge ?? [])])
  const picks = L.placed.filter(h => compared(h) && !unreadWhole.has(h)).toSorted()
  const held = new Set(fold?.held ?? (fold?.placedOnly ? picks : aligned.filter(h => !unreadWhole.has(h))))
  const drawn = aligned.filter(h => held.has(h)).length
  const onePath = !unjudged && fold?.branches === false
  const leavesOut = aligned.length - drawn >= aligned.length * UNPLACED_SHARE
  const withheld = rowsRefused && (tooManyNodes || onePath || leavesOut)
  const why = [
    ...(rowsRefused ? [own ? 'the locus has lanes of its own' : `${present} of ${aligned.length} aligned here in no row the page would show`] : []),
    ...(refused ? [`the graph refused: ${fold.reason}`] : []),
    ...(rowsRefused && tooManyNodes ? [`the fold has ${nodes} nodes`] : []),
    ...(rowsRefused && onePath ? [`the fold of ${nodes} nodes offers no haplotype a choice`] : []),
    ...(rowsRefused && leavesOut ? [`the graph draws ${drawn} of ${aligned.length} aligned here`] : []),
  ]
  const drawable = fold !== undefined && !unjudged && !graphRefused && !withheld
  return { complex: rowsRefused, rowsRefused, graphRefused, onePath, why, present, aligned: aligned.length, everyCompared: everyCompared.length, refused, nodes, drawable, picks, unreadWhole }
}

// what a window too complex to summarize may show beside the message: its
// heading, the region spoken, its links or the words that it has none, and
// where the fold is drawable the graph with its key, naming no row, counting
// no haplotype and with no word of the lit threads it does not draw
const BESIDE = /^(?:h2|span\.ui-sub|p\[aria-live\]|a|a\.ui-btn|a@title)$/
// the launches' own words where the window has none to offer
const NO_LAUNCH = 'Nothing draws legibly at this window.'
// and where only the graph and the callset have some haplotypes on the wrong copy (GSTM1): it has neither, nor a word of rows withheld
const WRONG_COPY = 'This graph mixes up near-identical gene copies here, so it is not shown.'
// what a locus' own lanes say of themselves: their title and caption, each
// sentence word for word, so a new one fails until it is read and listed
const OWN_CAPTION = new Set([
  'The rows are the common arrangements; rarer ones, and assemblies split across contigs, are not shown.',
  'Bands join stretches that align closely: pink in the same direction, blue in the opposite one.',
  'Blue does not prove an inversion, and its absence does not rule one out, because copies within a row face both ways.',
  'Not every match is drawn.',
  "White along a row means no close match was found; past a row's end no sequence is shown.",
  'Bands do not show which copy is which; count copies from the genes.',
])
// the link's hover, the frame's name to a screen reader and what it says while the lanes load
const OWN_PLACED = new Set(['a@title The same rows in JBrowse', 'iframe.ui-lanes-frame@title Haplotype lanes', 'span Reading the lanes…'])
const ownText = s => (s.place === 'summary' && s.text === OWN_LANES) || OWN_PLACED.has(`${s.place} ${s.text}`) || (s.place === 'p.ui-hint' && OWN_CAPTION.has(s.text))
const GRAPH = /^(?:svg (?:text|title)|figcaption\.ui-hint|img@alt|p\.ui-actions\[role=group\]@aria-label|button\.ui-chip-btn(?:@title)?)$/
const MAP = /^(?:span\.ui-(?:lane|mark|tick|gene)|(?:button|div)\.ui-lane|li|p\.ui-allele)/
// A string of an allele card: its paragraph, and the citations and the
// separator between them, which are said under their own places
const ofCard = s => s.place === 'p.ui-allele' || s.card === true
// and of the lanes that stand without rows where the graph alone is wrong
const LANES_PLACED = new Set(['iframe.ui-lanes-frame@title Haplotype lanes', 'span Reading the lanes…'])
const onLanes = s => (s.place === 'summary' && s.text === WALK_LANES) || s.place === LANE || LANES_PLACED.has(`${s.place} ${s.text}`)
const ROW_OR_COUNT = /\brows?\b|\b[\d,]+ (?:haplotypes?|read here|not read whole|unknown here|sites?|variants?|carried)\b|^Each thread is one route through the graph/
const counts = s => ROW_OR_COUNT.test(s.text)

// what only an outside source can say of a haplotype, which can have elsewhere
// what its walk skips. The names of alleles that a cited paper describes, and
// what the page says of a locus, are named by hubsPage.mjs before this reads
// them, and the words of an allele's card are held to its entry
const CALLED = /\b(?:deletions?|insertions?|deleted|inserted)\b/i
// and what variant calling makes, which a walk is not: what isn't known of a
// haplotype is "unknown"
const VARIANT_CALL = /\bno calls?\b|\bwith a call\b|\bnot called\b/i

// a claim the page does not make, by where it is shown and what it says:
// any share or count of haplotypes, the headline and reading sentences, a
// count row, an allele card's carriers, a cause of a failed drawing the page
// does not know, a deletion or an insertion read off the walks and a call
const STRIP_PLACE = /\.ui-differs/
const STRIP_WORDS = /\bhaplotypes (?:that )?differ from \S+|^Each bar is the most changed of about |^all [\d,]+(?: aligned here)?$|^changes under 50 bp$|^Without rows$|^\S.* · (?:[\d,]+ haplotypes?|\d+ to \d+ copies)$/i
const REMOVED = [
  ['share', s => !s.place.startsWith('svg') && s.place !== 'p.ui-allele' && /(?:^|[\s(<])(?:<1%|[Uu]nder 1%|\d+%)/.test(s.text)],
  ['fewer than 1%', s => /fewer than (?:1|\{p\})%|\(1%\)/.test(s.text)],
  ['count of haplotypes', s => !s.place.startsWith('svg') && /\b[\d,]+ of (?:the )?[\d,]+ haplotypes\b/.test(s.text)],
  ['count column', s => /^span\.ui-lane-(?:count|share)$|^div\.ui-lane@title$/.test(s.place) || (s.place === 'span' && s.text === 'haplotypes')],
  ['count row', s => s.place === 'span.ui-lane-name' && /^(?:in no row above|with no call here|all haplotypes here|not read whole here|not split into rows|no call at part of this window|aligned to only part of this window|change of .* not split out)$/.test(s.text)],
  ['headline or reading', s => /^p(?:\.ui-hint|\[aria-live\])$/.test(s.place) && /haplotypes? (?:here |the graph calls here )?(?:have|has|are|is|share) |^Every haplotype read in full|^No haplotype here |^Of the |^The other\b|^The graph has no call for |^[\d,]+ (?:is|are) not read whole here/.test(s.text)],
  ['allele carriers', s => s.place === 'p.ui-allele' && /^Here, |^Not every haplotype is read whole in this window/.test(s.raw ?? s.text)],
  ['old complex message', s => s.text === COMPLEX_BEFORE],
  ['pointer to the alignment view', s => s.place === NOTE && s.text.includes(SYNTENY_LINK)],
  // "301 variants under 1 kb hidden, 23 in most haplotypes", and "Variants under 1 kb hidden" of a graph folded from paths
  ['count of folded sites', s => s.place === 'svg text' && /\b(?:sites?|variants?) under \S+ (?:\S+ )?(?:folded|hidden)\b/i.test(s.text)],
  ['a cause of a failed drawing the page does not know', s => s.text === 'The graph could not be cut here.'],
  ['a deletion or insertion that no outside source calls', s => s.place !== 'p.ui-allele' && CALLED.test(s.text)],
  ['a call, as of variant calling', s => VARIANT_CALL.test(s.raw ?? s.text)],
  // the bars of how many haplotypes differ at each base, that pages without rows had on 29 December 2026: their line's name
  // and their classes, their key, the scale at their top and foot, the names of small alleles on them, and their line in the Method
  ['bars of how many haplotypes differ', s => STRIP_PLACE.test(s.place) || STRIP_WORDS.test(s.raw ?? s.text)],
]
export const removedClaims = strings => strings.flatMap(s => REMOVED.filter(([, is]) => is(s)).map(([what]) => ({ s, what })))

// the key's words for the arrows beside a lifted line, and the share of the
// window an inversion must fill to be sure of a line: bandage-core lifts one
// drawn 8 px long or more, under 1.5% of the drawing
const STEP_KEY = 'direction each line runs'
const STEP_SHARE = 0.03

// The names that a gene label of the figure holds, or undefined where it isn't
// names alone. From bandage-core 43 a label names each gene of one place in
// full, "CG13175, CG33964, SmF". A symbol can hold a comma itself, so the label
// is read as names that are `known`, the longest first, and not split at each
const namesIn = (parts, known) => {
  if (parts.length === 0) return []
  for (let n = parts.length; n > 0; n--) {
    const name = parts.slice(0, n).join(', ')
    const rest = known(name) ? namesIn(parts.slice(n), known) : undefined
    if (rest) return [name, ...rest]
  }
  return undefined
}

// bandage-core's gene labels and their count, judged wherever the page draws
// the graph: beside rows, and beside the message where rows are refused
function genesNamedTruth(strings, shown, check) {
  const symbols = new Set((shown.genes ?? []).map(g => g.symbol))
  // bandage-core names a gene by its label, and each gene piled under it by
  // its own name after a comma or, where those fit nowhere and before 43, by
  // how many they are ("{gene} +2"). Where it leaves some unnamed it says
  // "{named} of {of} genes named": named is the names of its labels and their
  // piles, of more than that and no more than the page's genes and those that
  // its loops can have
  const { named: onLoop = () => false, most = 0 } = shown.onLoops ?? {}
  const known = name => symbols.has(name) || onLoop(name)
  const pageGenes = (shown.genes ?? []).length + most
  const geneLabels = strings.flatMap(x => {
    const [, said, piled = 0] = (x.place === 'svg text' && /^(.+?)(?: \((?:partly in view|part shown)\))?(?: \+(\d+))?$/.exec(x.raw ?? '')) || []
    const parts = said?.split(', ') ?? []
    const names = namesIn(parts, known)
    return names?.length > 0 || parts.some(known) ? [{ s: x, said, names, piled: Number(piled) }] : []
  })
  const labelled = geneLabels.reduce((n, l) => n + (l.names?.length ?? 0) + l.piled, 0)
  for (const { s, said, names, piled } of geneLabels) {
    if (!names) check('gene-named', s.text, said, false, [`"${said}" names a gene that is not of the page, nor of its loops`], undefined, [s])
    else if (names.length + piled > 1) check('gene-named', s.text, said, names.length + piled <= pageGenes, [`${names.length + piled} named by ${said}, of the page's ${pageGenes} genes, its loops' among them`], undefined, [s])
  }
  for (const s of strings.filter(x => x.place === 'svg text' && /^[\d,]+ of [\d,]+ genes named$/.test(x.raw ?? ''))) {
    const [named, of] = s.raw.match(/[\d,]+/g).map(number)
    check('gene-named', s.text, 'genes', named === labelled && named < of && of <= pageGenes, [`${labelled} named by the labels and their piles, of the page's ${pageGenes} genes, its loops' among them`])
  }
}

// every number the page states for a read, held to the walk file; `shown`
// is the rest of what the page drew: its genes, the region it drew and the
// drawing hubsPage.mjs folded
export function pageTruth(strings, read, shown = {}) {
  const t = haplotypeFacts(read)
  const { all, floor, window } = t
  const model = pageModel(strings)
  const out = []
  // `bounds`: the number the text states and the least and most the walk
  // file allows it, for the looseness tally
  // `on`: the page's strings it judged, those whose text it is and any named. What a screen reader says of a row is its
  // group and then its hover (row-group), so what judges the hover judges it
  const check = (part, text, h, ok, there, bounds, on = []) =>
    out.push({ c: { surface: 'page', part, text, h }, verdict: ok ? 'same' : 'differs', there, family: familyOfPart(part), on: [...strings.filter(s => s.text === text || (SPOKEN.has(s.place) && s.text.replace(GROUP, '') === text)), ...on], ...(bounds ? { bounds } : {}) })
  for (const { s, what } of removedClaims(strings)) check('removed', s.text, what, false, [`the page no longer states ${what}`], undefined, [s])
  // the hosted list of moved copies, by the lines whose stretch the read holds
  // whole: the stretch holds what each haplotype it names skips, else the page
  // and this check both take that for a loss. And where the list can't be read
  // any change may be false, so no row states one
  for (const l of (read.listed ?? []).filter(l => l.stretch[0] >= window.start && l.stretch[1] <= window.end)) {
    const not = [...l.haplotypes].filter(h => read.departures.has(h) && !holdsSkip(read.departures.get(h), l))
    check('list-holds', `${l.chrom}:${l.stretch[0]}-${l.stretch[1]}`, 'list', not.length === 0, [`${not.length} of the ${l.haplotypes.size} it names still said to lack 1 kb or more that reaches into it${not.length ? `: ${not.slice(0, 3).join(', ')}` : ''}`])
  }
  if (read.listUnread) for (const r of model.rows.filter(r => !isReference(r))) check('list-unread', r.about, r.name, false, [`a change stated, though ${read.listUnread}`], undefined, r.src)
  // no lanes read off the walks where these pair the wrong gene copies
  const wrongCopies = !!shown.lanesWrong || LANES_WRONG.some(l => l.refName === shown.refName && l.start < window.end && window.start < l.end)
  if (wrongCopies) {
    const opened = [...strings.filter(s => s.place === 'summary' && s.text === WALK_LANES), ...(shown.links ?? []).filter(l => l.text.startsWith(SYNTENY_LINK) && !opensOwnTrack(l))].map(x => x.text)
    check('lanes-wrong', opened[0] ?? 'no lanes', 'lanes', opened.length === 0, [`the walks pair the wrong gene copies here; opened: ${opened.join(', ') || 'none'}`])
  }
  // the message exactly where the rows are refused; there no row, and the
  // graph with its sentence only where the fold is drawable. With the rows
  // sound, GRAPH_REFUSED exactly where no graph is drawn beside them
  const L = writtenLists(read, shown.alleles ?? [])
  const { rowsRefused, graphRefused, onePath, why, present, aligned, everyCompared, nodes, drawable, picks, unreadWhole: cutShort } = complexOf(read, { ...shown, strings }, L)
  const notes = strings.filter(s => s.place === NOTE)
  const told = notes.filter(s => s.text === COMPLEX)
  const graphed = strings.filter(s => GRAPH.test(s.place))
  const foldSaid = shown.fold?.unknown ? `unjudged: the page's drawing failed, ${shown.fold.unknown}` : shown.fold ? `has ${nodes} nodes${shown.fold.refused ? `, refused: ${shown.fold.reason}` : ''}` : 'not drawn'
  // rows withheld over a graph that is wrong: its own words in place of the message
  const wrongSaid = strings.filter(s => s.text === WRONG_COPY)
  check('complex', WRONG_COPY, 'region', wrongSaid.length === (shown.graphWrong && model.rows.length === 0 ? 1 : 0), [`the graph is ${shown.graphWrong ? '' : 'not '}said to be wrong here; ${model.rows.length} rows drawn`], undefined, wrongSaid)
  // lanes that stand for their locus alone are its page: no message, and nothing beside them but their own words
  const messageDue = rowsRefused && !shown.graphWrong && !shown.lanesAlone
  const there = rowsRefused ? why : [`${present} of ${aligned} aligned here in no row the page would show; the fold ${foldSaid}`]
  check('complex', COMPLEX, 'region', told.length === (messageDue ? 1 : 0), there, undefined, told)
  // the rows stand with no graph beside them: it is refused, or the page asks for none, as where the window has no launch
  const undrawn = !rowsRefused && (graphRefused || (shown.fold === undefined && model.rows.length > 0))
  // each note's sentences only those of its window's case
  const said = rowsRefused ? (messageDue ? [COMPLEX, COMPLEX_GRAPH] : []) : undrawn ? [GRAPH_REFUSED] : []
  // no row by the walk file's own lists, none withheld, and a graph that is one straight line by the fold made here
  const lineDue = !rowsRefused && drawnLists(L).length === 0 && shown.fold !== undefined && !graphRefused && onePath
  // which words stand in the graph's place: that nothing is there only where
  // every compared haplotype is aligned in the window, else what is unknown
  const lineWords = everyCompared > aligned ? SOME_UNKNOWN : NOTHING_TO_PLOT
  const lineSaid = strings.filter(s => s.text === lineWords)
  const lineWhy = `${rowsRefused ? 'rows withheld' : `${drawnLists(L).length} lists besides the reference's of ${L.minCarriers} or more`}; the fold ${foldSaid}${shown.fold && !shown.fold.refused ? `, ${onePath ? 'one straight line' : 'with a branch'}` : ''}; ${aligned} of ${everyCompared} aligned here`
  check('graph-line', lineWords, 'graph', lineSaid.length === (lineDue ? 1 : 0) && lineSaid.every(s => s.place === NOTE), [lineWhy], undefined, lineSaid)
  // and never the other words, which would say the wrong thing of the window
  const lineWrong = strings.filter(s => s.text === (lineWords === NOTHING_TO_PLOT ? SOME_UNKNOWN : NOTHING_TO_PLOT))
  check('graph-line-words', lineWords, 'graph', lineWrong.length === 0, [lineWhy], undefined, lineWrong)
  if (lineSaid.length > 0) check('graph-line-alone', lineWords, 'graph', graphed.length === 0, [`${graphed.length} strings of a graph beside it${graphed[0] ? `, "${graphed[0].text}"` : ''}`], undefined, lineSaid)
  // the caption of the graph that it stands for: its sentences, held below as they are under a graph
  if (lineDue) check('graph-fold', lineWords, 'graph', notes.filter(s => /^Changes under /.test(s.text)).length === (shown.foldedBelowBp > 0 ? 1 : 0), [`the drawing folded under ${shown.foldedBelowBp ?? 'nothing'} bp, which it says once`])
  for (const s of notes.filter(x => !said.includes(x.text) && x.text !== lineWords && !(lineDue && CAPTION.test(x.raw ?? x.text)))) check('note-words', s.text, 'region', false, [...why, `"${s.text}" is no sentence of this window's note`], undefined, [s])
  if (rowsRefused) {
    const graphSaid = notes.some(s => s.text === COMPLEX_GRAPH)
    // a drawing that failed unrefused (a lost fetch, a timeout) leaves the
    // graph's rule unjudged: the page may show the graph's frame with its
    // error, and the message alone
    const unjudged = shown.fold?.unknown !== undefined
    if (!unjudged) check('complex-graph', COMPLEX_GRAPH, 'region', graphSaid === (graphed.length > 0) && (drawable || graphed.length === 0), [...why, `the fold ${drawable ? 'drawable' : 'not drawable'}; ${graphed.length} graph strings shown, the graph ${graphSaid ? '' : 'not '}said shown`], undefined, graphed.slice(0, 1))
    else if (graphSaid) check('complex-graph', COMPLEX_GRAPH, 'region', false, [...why, `the page's drawing failed: ${shown.fold.unknown}, yet the graph is said shown`])
    // the allele card is not of the map (see 'card or note without rows')
    for (const s of strings.filter(x => MAP.test(x.place) && !ofCard(x))) check('complex-rows', s.text, 'region', false, [...why, `"${s.text}" of the map beside the message`], undefined, [s])
    if (graphed.length > 0) {
      const lit = [...(shown.request?.lit ?? []), ...(shown.swatches ?? [])]
      check('complex-lit', COMPLEX_GRAPH, 'graph', lit.length === 0, [...why, `${lit.length} rows lit in the graph`])
      const cut = [...new Set([...(shown.request?.haplotypes ?? []), ...(shown.request?.placed ?? [])])].filter(h => cutShort.has(h))
      check('complex-whole', COMPLEX_GRAPH, 'graph', cut.length === 0, [...why, `${cut.length} drawn not read whole here${cut.length ? `: ${cut.slice(0, 3).join(', ')}` : ''}`])
      check('complex-picks', COMPLEX_GRAPH, 'graph', shown.request?.haplotype === picks[0], [...why, `the graph opens on ${shown.request?.haplotype}; the first by name of ${picks.length} placed and read whole is ${picks[0]}`])
    }
    // no lanes beside the message: their ribbons pair haplotypes by graph
    // node, not by any row; a locus' own lanes are alignments
    const own = ownLanes(strings)
    const link = (shown.links ?? []).find(l => l.text.startsWith(SYNTENY_LINK))
    if (link && !(own && opensOwnTrack(link))) check('complex-link', link.text, 'link', false, [...why, `a ${SYNTENY_LINK} link beside the message`])
    const failure = s => unjudged && s.place === 'p.ui-error'
    const more = strings.filter(s => s.place !== NOTE && !MAP.test(s.place) && !ofCard(s) && !failure(s) && !(own && ownText(s)) && !(shown.graphWrong && (onLanes(s) || s.text === WRONG_COPY)) && !(s.place === 'p.ui-hint' && s.text === NO_LAUNCH) && (!BESIDE.test(s.place) || counts(s)) && (!GRAPH.test(s.place) || counts(s)))
    for (const s of more) check('complex-alone', s.text, 'region', false, [...why, `"${s.text}" beside the message`], undefined, [s])
    // the window a locus opened by name says beside its title, and a graph's
    for (const s of strings.filter(x => (x.place === 'img@alt' && /^Graph of /.test(x.text)) || (x.place === 'span.ui-sub' && /:[\d,]+-[\d,]+$/.test(x.text)))) {
      const m = /[\w.-]+:([\d,]+)-([\d,]+)/.exec(s.text)
      check('region', s.text, 'region', !!m && number(m[1]) - 1 === read.window.start && number(m[2]) === read.window.end, [`read ${read.window.start}-${read.window.end}`], undefined, [s])
    }
  }
  if (messageDue || shown.lanesAlone) {
    genesNamedTruth(strings, shown, check)
    return [...out, ...limitTruth(strings, read.window)]
  }
  // rows sound: a map wherever a row besides the reference's would be drawn,
  // whatever the drawing did, a drawing that failed unrefused included
  const lists = rowsRefused ? [] : drawnLists(L)
  check('rows-shown', `${model.rows.length} rows`, 'rows', lists.length === 0 || model.rows.length > 0, [`${lists.length} lists besides the reference's of ${L.minCarriers} or more; ${model.rows.length} rows drawn; the fold ${foldSaid}`])
  // rows are buttons, and the hint to light one shows, only beside a graph
  // drawn: not where it is refused, not asked for or failed
  const drawnGraph = strings.some(s => s.place === 'img@alt')
  const lighting = drawnGraph ? [] : strings.filter(x => /^button\.ui-lane|^li\.ui-legend-hint$/.test(x.place))
  for (const s of lighting) check('graph-unlit', s.text, 'rows', false, [`the fold ${foldSaid}; no graph drawn`, `"${s.text}" lights a graph not drawn`], undefined, [s])
  // nor does the hint show where no row can be clicked: each holds no haplotype the graph draws, or no call and no change
  const lights = r => (r.members ?? []).some(h => !shown.fold?.held || shown.fold.held.includes(h)) && (r.marks.length === 0 || r.marks.some(m => m.kind !== 'uncalled'))
  if (drawnGraph && !(shown.rows ?? []).some(lights)) for (const s of strings.filter(x => x.place === 'li.ui-legend-hint')) check('graph-unlit', s.text, 'rows', false, ['no row here lights a thread of the graph'], undefined, [s])
  // rows are drawn, so something is
  if (model.rows.length > 0) for (const s of strings.filter(x => x.text === NO_LAUNCH)) check('rows-shown', s.text, 'rows', false, [`${model.rows.length} rows drawn beside it`], undefined, [s])
  // a page that lists no rows and withholds none asks for its graph, which alone says whether it is a line, wherever it
  // opens JBrowse and reads a haplotype whole
  const opens = (shown.links ?? []).some(l => /^Open in JBrowse/.test(l.text))
  if (!rowsRefused && lists.length === 0 && opens && picks.length > 0) check('graph-alone', 'the graph', 'graph', shown.fold !== undefined, [`no list besides the reference's of ${L.minCarriers} or more; ${picks.length} haplotypes read whole; the graph ${shown.fold ? '' : 'not '}asked for`])
  // the graph's own rule, unjudged where the page's drawing failed unrefused
  if (!rowsRefused && !shown.fold?.unknown) {
    const refusedSaid = notes.filter(s => s.text === GRAPH_REFUSED)
    // the graph drawn wherever the page asked for one and its fold is not
    // refused, however many nodes it has, but where it is a line and no row stands over it; under rows without one the
    // page says so
    const asked = shown.fold !== undefined
    check('graph-refused', GRAPH_REFUSED, 'graph', refusedSaid.length === (undrawn ? 1 : 0) && (undrawn ? graphed.length === 0 : !asked || lineDue || graphed.length > 0), [`the fold ${foldSaid}; ${graphed.length} graph strings shown`], undefined, refusedSaid)
  }
  // the widened note only beside rows: its words speak of what the map draws.
  // The allele card is not of the map: it was drawn inside the bars until 30
  // December 2026 and is now told wherever the window holds a cited allele,
  // GSTM1's and dog's RSPO2's among them
  if (!strings.some(s => s.place === 'span.ui-lane-name@title')) for (const s of strings.filter(x => / so the map reads on /.test(x.text))) check('removed', s.text, 'card or note without rows', false, ['no row drawn'], undefined, [s])
  // those not read whole: a run past an edge of the window the read stops
  // short of, by the lists' own test, or gfa-tabix's unplaced with a change
  // past an edge
  const unreadWhole = new Set([...L.notWhole, ...(read.reader.pastEdge ?? [])])
  // where a map is drawn: each row held exactly to the walk file's lists
  if (model.rows.length > 0) rowsTruth(model, shown, read, check, L)
  // the lanes the page opens off the walks, in its fold and behind its link into JBrowse, each of one haplotype of a row.
  // None is of one with no call up to the window's first or last base: such a lane ends short of it, as NPHP1's of
  // HG00097#1 after 15 of 130 kb, or is another copy, as DEFB's of HG00097#2, 4 Mb away. Each row whose haplotypes all have
  // a call at both bases has its lane, up to MOST_LANES of them
  const unknownToEdge = h => (L.noCalls.get(h) ?? [[window.start, window.end]]).filter(([a, b]) => a <= window.start || b >= window.end)
  const walkLanes = (shown.lanes ?? []).filter(l => l.track === shown.walkLanes)
  const laned = (shown.rows ?? []).filter(r => r.members.every(h => unknownToEdge(h).length === 0))
  const floorSaid = floor >= 1e6 ? `${Number((floor / 1e6).toPrecision(2))} Mb` : floor >= 1000 ? `${Number((floor / 1000).toPrecision(2))} kb` : `${floor} bp`
  // the row a haplotype is in, by the walk file, and its name as the map prints it, or, where the page has lanes and no
  // rows, as a heading says it, if that is what the walk file has of the row
  const rowWith = (h, heading) => {
    const group = L.groups.find(g => g.haplotypes.includes(h))
    const i = (shown.rows ?? []).findIndex(r => r.members.includes(h))
    const headed = /^(.*?)(?: · [\d,]+ haplotypes)? · \S+$/.exec(heading)?.[1] ?? ''
    const holds = !!group && (group.key === '' ? headed === `No change of ${floorSaid} or more` : nameHolds(headed, { ...group, places: L.places }, window, rulerDigits(window.end - window.start)))
    return { name: !rowsRefused ? model.rows[i]?.nameRaw : holds ? headed : group?.key || `No change of ${floorSaid} or more`, held: (group?.haplotypes ?? []).filter(x => group.key !== '' || !L.leftOut.has(x)).length }
  }
  for (const { where, lanes, called, headings, launched } of walkLanes) {
    // each lane is called by the group its haplotype is in on the map, and in JBrowse, which has no hover of the page's, by the haplotype too
    const placeOf = h => (shown.rows ?? []).findIndex(r => r.members.includes(h))
    const groupOf = h => rowCalled(placeOf(h), (shown.rows ?? [])[placeOf(h)]?.members ?? [], shown.memberNames)
    const calledOf = h => calledBy(groupOf(h), L.groups.find(g => g.haplotypes.includes(h)))
    for (const [i, h] of lanes.entries()) check('lane-group', called?.[i] ?? 'no name', h, called?.[i] === (launched ? `${calledOf(h)} · ${h}` : calledOf(h)), [`${where}: ${h} is in "${calledOf(h)}"`])
    // each lane's hover: its group, its row's name, how many haplotypes are in the row where there is more than one, and the one drawn
    for (const [i, heading] of (headings ?? []).entries()) {
      const h = lanes[i]
      const all = heading.replace(/\s+/g, ' ')
      const placed = `${groupOf(h)}: `
      const said = all.startsWith(placed) ? all.slice(placed.length) : all
      const { name, held } = rowWith(h, said)
      const count = /· ([\d,]+) haplotypes ·/.exec(said)?.[1]
      check('row-lane', all, h, said !== all && said === [name, ...(held > 1 ? [`${held} haplotypes`] : []), h].join(' · '), [`${where}: ${held} haplotypes in the row "${name}" of ${h}`], count && [number(count), held, held], strings.filter(s => s.place === LANE && s.raw === all))
    }
    const short = lanes.filter(h => unknownToEdge(h).length > 0)
    check('lanes-edge', where, 'lanes', short.length === 0, [`${short.length} of its ${lanes.length} of a haplotype unknown up to an edge of ${window.start}-${window.end}${short.length ? `: ${short.slice(0, 3).map(h => `${h} over ${unknownToEdge(h).map(s => s.join('-')).join(', ')}`).join('; ')}` : ''}`])
    const bare = laned.filter(r => lanes.filter(h => r.members.includes(h)).length !== 1)
    check('lanes-rows', where, 'lanes', lanes.length === Math.min(laned.length, MOST_LANES) && (bare.length === 0 || laned.length > MOST_LANES), [`${lanes.length} lanes for the ${laned.length} rows whose haplotypes are known at both edges${bare.length ? `; not one each of ${bare.slice(0, 3).map(r => r.label || 'those with no change').join(', ')}` : ''}`])
  }
  // where the graph alone is wrong and the rows are withheld, the fold carries
  // the one heading every page's does. It read "Genes on N haplotypes" until 30
  // December 2026, which counted the rows drawn, not the haplotypes they stand
  // for: GSTM1's two rows hold 70 haplotypes and 305. Since the heading no
  // longer tells that case from any other, this holds the case alone, by the
  // page having no map; a page with one is held by `lanes-rows` below
  const titles = strings.filter(s => s.place === 'summary' && (s.raw ?? s.text) === WALK_LANES)
  const titleDue = rowsRefused && shown.graphWrong && laned.length > 0 && !wrongCopies ? 1 : 0
  if (model.rows.length === 0 && (titleDue > 0 || titles.length > 0)) {
    const opened = walkLanes[0]?.lanes.length ?? 0
    check('row-lanes', titles[0]?.text ?? 'no lanes', 'lanes', titles.length === titleDue, [`${laned.length} rows whose haplotypes are known at both edges, of which it opens ${opened}`], undefined, titles)
  }
  // and where such a row is drawn there is the fold, unless the walks pair the wrong copies
  if (shown.walkLanes && model.rows.length > 0) check('lanes-rows', WALK_LANES, 'lanes', walkLanes.some(l => l.where === WALK_LANES) === (laned.length > 0 && !wrongCopies), [`${laned.length} rows whose haplotypes are known at both edges${wrongCopies ? ', where the walks pair the wrong copies' : ''}; the fold ${walkLanes.some(l => l.where === WALK_LANES) ? 'shown' : 'not shown'}`])
  allelesText(strings, shown, check)
  // each size the page states as its floor ("under 1 kb", "1 kb or more") is
  // the read's floor, written as the page writes sizes, to two figures
  const floorTexts = [...model.rows.flatMap(r => [{ text: r.about }, ...(r.name === undefined ? [] : [{ text: r.name }])]), ...model.live.map(text => ({ text })), ...model.hints.map(text => ({ text })), ...strings.filter(s => s.place === LANE).map(s => ({ text: s.text, on: [s] }))]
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
  const runsPast = is => !!asked && all.some(h => stretches((read.departures.get(h) ?? []).filter(d => !d.gap && is(d))).some(r => (r.refStart < asked.start && r.refEnd > asked.start) || (r.refStart < asked.end && r.refEnd > asked.end)))
  const crossesAsked = runsPast(() => true)
  // a change of 50 bp or more past the edge is told. The reader reads on too for a stretch that is unknown, which is
  // no change, and small ones in a row are told or not
  const largePast = runsPast(d => Math.max(d.refEnd - d.refStart, d.altLength, d.invertedBp ?? 0) >= STRUCTURAL_BP)
  const readOn = model.hints.filter(t => / run past .* so the map reads on /.test(t))
  const widerThanAsked = !!asked && (window.start < asked.start || window.end > asked.end)
  if (widerThanAsked && model.rows.length > 0) check('region-widened', readOn[0] ?? 'the map reads on', 'the note', largePast ? readOn.length === 1 : readOn.length <= (crossesAsked ? 1 : 0), [`asked ${asked.start}-${asked.end}, read ${window.start}-${window.end}, ${largePast ? 'a change of 50 bp or more crosses its edge' : crossesAsked ? 'small changes alone cross its edge' : 'no run crosses its edge'}, and ${readOn.length} notes say so`])
  for (const text of readOn) {
    check('region-widened', text, 'region', isWindow(regionOf(text), asked) && (window.start < asked.start || window.end > asked.end) && crossesAsked, [`asked ${asked?.start}-${asked?.end}, read ${window.start}-${window.end}, ${crossesAsked ? 'a run crosses its edge' : 'no run crosses its edge'}`])
  }
  // a gene the drawing holds some but under 98% of is labelled "{gene} (partly
  // in view)" (bandage-core 29.0.0 to 32.0.0) or "{gene} (part shown)"
  // (28.4.0); from 32.1.0 every gene is labelled by its name alone, which says
  // the gene is on the page and nothing of how much of it is drawn, the hover
  // saying that. What a suffix claims it holds is the stretch the drawn
  // reference walks, at least the gene within the window drawn and at most
  // within the cut's 1 kb either side and a node of up to 1,024 bp past that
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
    const ok = !!gene && (!suffix || (span[0] < WHOLE * length && (suffix === PART || span[1] > 0)))
    check('gene-coverage', s.text, name, ok, [gene ? `${name} ${gene.start}-${gene.end}, ${amount(length)}; drawn ${drawn?.start}-${drawn?.end} holds ${span[0]}–${span[1]} bp` : `no gene ${name} on the page`], [suffix ? 0 : 1, span[0] / length >= WHOLE ? 1 : 0, span[1] / length >= WHOLE ? 1 : 0])
  }
  genesNamedTruth(strings, shown, check)
  // a lit row's inverted line is lifted off the others, and the key then says
  // "direction each line runs": only where a haplotype lit turns a stretch of
  // the reference the fold can draw, and always where one turns a plain stretch
  // the drawing gives room to
  if (shown.drawn && graphed.length > 0) {
    const lit = new Set((shown.request?.lit ?? []).flatMap(r => [r.haplotype, ...(r.members ?? [])]))
    // the fold draws no change under its threshold; half of it allows for an
    // inversion the departure writes in parts
    const drawable = (shown.foldedBelowBp ?? 0) / 2 || floor
    const turned = [...lit].flatMap(h => (read.departures.get(h) ?? []).filter(d => d.invertedBp >= drawable && d.refEnd > window.start && d.refStart < window.end).map(d => ({ h, d })))
    const plain = turned.filter(({ d }) => {
      const ref = d.refEnd - d.refStart
      return d.refStart > window.start && d.refEnd < window.end && d.invertedBp >= 0.95 * ref && Math.abs(d.altLength - ref) < 0.05 * ref && ref >= STEP_SHARE * (window.end - window.start)
    })
    const keyed = strings.filter(s => s.place === 'svg text' && s.raw === STEP_KEY)
    if (keyed.length > 0 || plain.length > 0) {
      const { h, d } = plain[0] ?? turned[0] ?? {}
      check('graph-step', STEP_KEY, 'graph', keyed.length === 1 && turned.length > 0, [d ? `${h}, lit, turns ${d.refStart}-${d.refEnd}${plain.length > 0 ? '' : ', not plainly'}` : `no haplotype of the ${lit.size} lit turns any stretch`, `${keyed.length} key lines`], undefined, keyed)
    }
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
    const m = /^([\d,]+) read here, ([\d,]+) not read whole here and ([\d,]+) unknown here$/.exec(s.text)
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
  for (const s of strings.filter(x => (x.place === 'figcaption.ui-hint' || x.place === NOTE) && /^Changes under .* are left out\.$/.test(x.raw ?? x.text))) {
    check('graph-fold', s.text, 'graph', shown.foldedBelowBp > 0 && (s.raw ?? s.text) === `Changes under ${sizeWords(shown.foldedBelowBp)} are left out.`, [`the drawing folded under ${shown.foldedBelowBp ?? 'nothing'} bp`], undefined, [s])
  }
  for (const s of strings.filter(x => (x.place === 'figcaption.ui-hint' || x.place === 'img@alt' || x.place === NOTE) && /^Drawn from the /.test(x.raw ?? x.text))) {
    const m = /^Drawn from the ([\d,]+) haplotypes? read here; with all ([\d,]+) the graph is too large to draw\.$/.exec(s.raw ?? s.text)
    check('graph-rows-only', s.text, 'graph', !!m && number(m[1]) === calledHere.size && number(m[2]) === all.length, [`${calledHere.size} placed and read whole of ${all.length}`], undefined, [s])
  }
  return out
}

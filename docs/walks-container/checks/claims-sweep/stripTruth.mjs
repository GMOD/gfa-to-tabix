// stripTruth.mjs: the strip that jb2hubs' page has where it lists no rows, "Haplotypes that differ from GRCh38", counted
// again from each haplotype's path as the walk file has it (walkPaths.mjs). Nothing here is the page's code or gfa-tabix's.
//
// What the strip says, in its words:
//   counted      every haplotype with some of the window on just one contig, but for the second reference
//   differs      at a base of the reference where the path has something else there, or nothing. Sequence that it adds
//                between two bases counts at the one after it
//   a change     what the path has between leaving the reference and coming back to it. Two that gain or lose bases under
//                50 bp apart are one, those under 50 bp on both sides with each other and the rest with each other
//   skips, adds  a change that leaves 50 bases or more fewer, or more, wherever in it a base lies
//   inversion    one that turns 50 bases or more round and does neither
//   unknown      no contig there, or two, over 50 bp or more; what the walk file or the list of moved copies has no call for;
//                and 50 bp or more replaced by about as many, since a path has no bases to tell them apart
//   under 50 bp  everything else
// One whose contig turns round there or goes back, as over an inversion or a copy beside another, is counted as gfa-tabix
// reads it. No haplotype does at the genes of gate-windows.jsonl that a reader would type.
// A base counts a haplotype once, as the last of small, inversion, skips, adds and unknown that it has there.
// The strip is as tall as all that are counted, "all 462" at its top, or "all 122 aligned here" where the file has more. A pixel shows the base of its own at which most differ, the coloured kinds
// from its foot at the base where most have one of them, drawn 3 px wide and 2 px tall at the least, and from its top down
// those unknown. An allele has its name and how many have it, and a repeat the fewest and most copies.
import { readFileSync } from 'node:fs'

import { joinedOf } from './hubsTruth.mjs'

const LARGE_BP = 50
const PX = 100
const KINDS = ['small', 'inversion', 'skips', 'adds', 'unknown']
// each kind by the class of its marks, and the key's words for it
const LOOKS = { small: 'small', inversion: 'inversion', deletion: 'skips', insertion: 'adds', uncalled: 'unknown' }
const WORDS = { small: 'changes under 50 bp', inversion: 'inversion', skips: 'skips', adds: 'adds', unknown: 'unknown' }

// The alleles that the human page names, from outside the page: named-alleles.tsv
const NAMED = readFileSync(new URL('named-alleles.tsv', import.meta.url), 'utf8')
  .split('\n')
  .filter(l => l && !l.startsWith('#'))
  .map(l => l.split('\t'))
  .map(([label, sequence, from, to, own, not]) => {
    const [, copies, unit] = /^(\d+)x([ACGT]+)$/.exec(own) ?? []
    return { label, sequence, start: Number(from) - 1, end: Number(to), ...(unit ? { copies: Number(copies), unit: unit.length } : { own: Number(own) }), not: new Set(not?.split(',')) }
  })

// ---- one haplotype's path as its changes

// The places of the reference that a contig is on over the tiles read, in the order it is on them, each with where that is
// on the contig: what it walks, and the two ends of each jump. One that runs against the reference is read from its far end
function placesOf({ visits, jumps }) {
  const places = [
    ...visits.filter(v => v.from !== undefined).map(v => ({ from: v.from, to: v.to, back: v.back, at: v.at, end: v.at + v.to - v.from })),
    ...jumps.flatMap(j => [
      { from: j.leave, to: j.leave, back: j.leaveBack, at: j.at, end: j.at, jump: j, side: 0 },
      { from: j.rejoin, to: j.rejoin, back: j.rejoinBack, at: j.at + j.own, end: j.at + j.own, jump: j, side: 1 },
    ]),
  ].toSorted((a, b) => a.at - b.at || a.end - b.end || (a.side ?? 2) - (b.side ?? 2))
  return places[0]?.back ? places.toReversed().map(p => ({ ...p, back: !p.back, at: -p.end, end: -p.at })) : places
}

// A contig's changes, each what it has between two places of the reference that are not next to each other there, or that
// it has sequence between, and the stretch of the reference that it is on. A run of N is no sequence. Undefined for a contig
// that turns round or goes back: which of its ways is its own is for a reader to choose
function changesOf(places) {
  const changes = []
  for (const [i, p] of places.entries()) {
    const last = places[i - 1]
    if (p.back || (last && p.from < last.to)) return undefined
    const n = p.jump && p.jump === last?.jump ? p.jump.n : 0
    if (last && (p.from > last.to || p.at > last.end)) changes.push({ refStart: last.to, refEnd: p.from, altLength: p.at - last.end - n, invertedBp: 0, repeatedBp: 0 })
  }
  return { changes, stretch: [places[0].from, places.at(-1).to] }
}

// Where just one of a haplotype's contigs is
function onOne(stretches) {
  const ends = [...new Set(stretches.flat())].toSorted((a, b) => a - b)
  return ends.slice(0, -1).flatMap((a, i) => (stretches.filter(([s, e]) => s <= a && e >= ends[i + 1]).length === 1 ? [[a, ends[i + 1]]] : []))
}

// Each haplotype whose contigs all go one way, in the form that the gate marks what isn't known in (hubs.mjs `marked`)
export const pathHaplotypes = paths =>
  [...paths].flatMap(([haplotype, contigs]) => {
    const read = contigs
      .map(placesOf)
      .filter(places => places.length > 0)
      .map(changesOf)
    return read.every(Boolean) ? [{ haplotype, departures: read.flatMap(r => r.changes).toSorted((a, b) => a.refStart - b.refStart || a.refEnd - b.refEnd), covered: onOne(read.map(r => r.stretch)) }] : []
  })

// ---- the counts

const same = d => d.altLength === d.refEnd - d.refStart && !d.invertedBp && !d.repeatedBp
const sum = (ds, of) => ds.reduce((n, d) => n + of(d), 0)

// What a haplotype has at the bases of a window, one kind to a base
function kindsOf({ departures, covered }, { start, end }) {
  const own = new Uint8Array(end - start)
  const lay = (from, to, kind) => {
    const code = 1 + KINDS.indexOf(kind)
    for (let i = Math.max(0, from - start); i < Math.min(end, to) - start; i++) own[i] = Math.max(own[i], code)
  }
  const here = d => (d.refStart === d.refEnd ? d.refStart >= start && d.refStart <= end : d.refEnd > start && d.refStart < end)
  const changes = [...joinedOf(departures), ...departures.filter(d => same(d) && !d.gap).map(d => ({ parts: [d] }))]
  for (const { parts } of changes) {
    const [skipped, added, turned] = [d => d.refEnd - d.refStart, d => d.altLength, d => d.invertedBp].map(of => sum(parts, of))
    const [from, to] = [Math.min(...parts.map(d => d.refStart)), Math.max(...parts.map(d => d.refEnd))]
    if (!here({ refStart: from, refEnd: to })) continue
    const large = skipped - added >= LARGE_BP ? 'skips' : added - skipped >= LARGE_BP ? 'adds' : undefined
    // of a contig that gfa-tabix read in part it has no count of the changes between
    if (parts.some(d => d.loaded === false)) lay(from, Math.max(to, from + 1), 'unknown')
    else if (!large && turned >= LARGE_BP) lay(from, to, 'inversion')
    else {
      for (const d of parts) {
        const long = Math.max(d.refEnd - d.refStart, d.altLength) >= LARGE_BP
        lay(d.refStart, Math.max(d.refEnd, d.refStart + 1), large ?? (long && Math.min(skipped, added) >= LARGE_BP ? 'unknown' : 'small'))
      }
    }
  }
  for (const d of departures.filter(x => x.gap && here(x) && Math.max(x.refEnd - x.refStart, x.altLength) >= LARGE_BP)) {
    // one at the window's end is at its last base
    const from = Math.min(d.refStart, end - 1)
    lay(from, Math.max(d.refEnd, from + 1), 'unknown')
  }
  let at = start
  for (const [a, b] of [...covered, [end, end]]) {
    const to = Math.min(a, end)
    if (to - at >= LARGE_BP) lay(at, to, 'unknown')
    at = Math.max(at, b)
  }
  return own
}

// known somewhere in the window: on one contig there, and not all of that over what isn't known
const isHere = ({ departures, covered }, { start, end }) => {
  const gaps = departures.filter(d => d.gap).map(d => [d.refStart, Math.max(d.refEnd, d.refStart + 1)])
  const left = gaps.reduce((spans, [a, b]) => spans.flatMap(([s, e]) => [[s, Math.min(e, a)], [Math.max(s, b), e]].filter(([x, y]) => x < y)), covered)
  return left.some(([a, b]) => a < end && b > start)
}

// How many haplotypes have what at each base of a window, and those that have each named allele. `read` says how many of
// them are as gfa-tabix reads them
export function countStrip(haplotypes, window, refName, read, panel) {
  const width = window.end - window.start
  const counted = haplotypes.filter(h => !h.haplotype.startsWith('CHM13#') && isHere(h, window))
  const counts = Object.fromEntries(KINDS.map(k => [k, new Uint16Array(width)]))
  for (const h of counted) for (const [i, code] of kindsOf(h, window).entries()) if (code > 0) counts[KINDS[code - 1]][i]++
  const named = NAMED.filter(n => n.sequence === refName && n.start >= window.start && n.end <= window.end).map(n => ({ ...n, ...holdersOf(n, counted) }))
  return { all: counted.length, panel, counts, named, read: counted.filter(h => read.has(h.haplotype)).length }
}

function holdersOf({ start, end, own, copies, unit, not }, counted) {
  if (unit === undefined) return { holders: counted.filter(h => !not.has(h.haplotype) && h.departures.some(d => !d.gap && d.refStart === start && d.refEnd === end && d.altLength === own)).length }
  const read = counted
    .filter(h => h.covered.some(([a, b]) => a <= start && b >= end))
    .map(h => h.departures.filter(d => d.refStart <= end && d.refEnd >= start))
    .filter(ds => ds.every(d => !d.gap))
    .map(ds => copies + sum(ds, d => d.altLength - (d.refEnd - d.refStart)) / unit)
    .filter(Number.isInteger)
  return { holders: read.filter(n => n !== copies).length, range: [Math.min(...read), Math.max(...read)] }
}

// ---- what the page draws

const RECT = /M(-?[\d.e-]+) (-?[\d.e-]+)h(-?[\d.e-]+)v(-?[\d.e-]+)h-?[\d.e-]+z/g
const rectsOf = d => [...d.matchAll(RECT)].map(([, x, y, width, height]) => ({ x: Number(x), width: Number(width), from: PX - Number(y) - Number(height), to: PX - Number(y) }))
const decoded = s => s.replace(/&#x27;/g, "'").replace(/&amp;/g, '&')

// The strip of a page as rendered: its width in px, the marks of each kind and each name with its bar
export function stripDrawn(markup) {
  const [, strip] = /<div class="ui-lane ui-differs">([\s\S]*?)<\/svg>/.exec(markup) ?? []
  if (strip === undefined) return undefined
  const width = Number(/viewBox="0 0 (\d+) /.exec(strip)?.[1])
  const paths = [...strip.matchAll(/<path class="([\w-]+)" d="([^"]*)"/g)].map(([, look, d]) => ({ look, rects: rectsOf(d) }))
  const names = [...markup.matchAll(/<span class="ui-differs-name"[^>]*>([^<]*)</g)].map(([, text]) => decoded(text))
  const bars = paths.filter(p => p.look === 'named').map(p => p.rects[0])
  return { width, marks: Object.fromEntries(paths.filter(p => p.look !== 'named').map(p => [LOOKS[p.look] ?? p.look, p.rects])), names: names.map((text, i) => ({ text, bar: bars[i] })) }
}

// ---- the one held to the other

// a height that the page rounds to a tenth of a pixel. Where those of a base come to under two pixels it scales them up to
// that by what it has rounded, which is off by as much again. One haplotype of 462 is a fifth of a pixel
const ROUNDED = 0.06
const near = (a, b, slack = ROUNDED) => Math.abs(a - b) <= slack
const COLOURS = ['inversion', 'skips', 'adds']

// what stands at each pixel of a kind's marks, as [from, to]
const perPixel = (rects = [], width) => {
  const at = Array.from({ length: width }, () => undefined)
  for (const { x, width: wide, from, to } of rects) for (let i = x; i < x + wide; i++) if (i >= 0 && i < width) at[i] = [from, to]
  return at
}

// The pixels at which each kind stands otherwise than the paths have it, with the first of them
function wrongHeights({ width, marks }, { all, counts }, window) {
  const perPx = (window.end - window.start) / width
  const large = i => counts.inversion[i] + counts.skips[i] + counts.adds[i]
  const tall = n => (PX * n) / all
  const [first, past] = [i => Math.floor(i / perPx + 1e-6), i => Math.ceil((i + 1) / perPx - 1e-6)]
  // of the bases a pixel holds: the most that differ, that are unknown and that have a coloured change
  const most = new Float64Array(width)
  const unknown = new Float64Array(width)
  const coloured = new Float64Array(width)
  const spots = Array.from({ length: width }, () => new Map())
  for (let i = 0; i < window.end - window.start; i++) {
    const n = large(i)
    if (n + counts.small[i] + counts.unknown[i] === 0) continue
    const [from, to] = [Math.min(width - 1, first(i)), Math.max(Math.min(width - 1, first(i)) + 1, Math.min(width, past(i)))]
    for (let x = from; x < to; x++) {
      most[x] = Math.max(most[x], n + counts.small[i])
      unknown[x] = Math.max(unknown[x], counts.unknown[i])
      coloured[x] = Math.max(coloured[x], n)
    }
    // one drawn wider than it is stands on its neighbours' pixels too
    const base = COLOURS.map(k => counts[k][i])
    if (n > 0) for (let x = Math.max(0, from - 2); x < Math.min(width, to + 2); x++) spots[x].set(base.join(), base)
  }
  const drawn = Object.fromEntries(KINDS.map(k => [k, perPixel(marks[k], width)]))
  const wrong = Object.fromEntries(KINDS.map(k => [k, []]))
  for (let x = 0; x < width; x++) {
    const stack = COLOURS.map(k => drawn[k][x])
    const top = Math.max(0, ...stack.map(s => s?.[1] ?? 0))
    // the coloured marks are those of one base there, each from the top of the one under it, and no base of the pixel's own has more
    const fits = c => {
      const height = tall(sum(c, n => n))
      const up = height < 2 ? 2 / height : 1
      const slack = up > 1 ? 2 * ROUNDED * up : ROUNDED
      let under = 0
      return c.every((n, k) => {
        const [from, to] = [up * tall(under), up * tall((under += n))]
        return n === 0 ? !stack[k] : !!stack[k] && near(stack[k][0], from, slack) && near(stack[k][1], to, slack)
      })
    }
    const ok = top === 0 ? coloured[x] === 0 : [...spots[x].values()].some(fits) && top >= tall(coloured[x]) - ROUNDED
    if (!ok) for (const [k, kind] of COLOURS.entries()) if (stack[k] || coloured[x] > 0) wrong[kind].push([x, `${stack[k] ? (stack[k][1] - stack[k][0]).toFixed(1) : 0} px, where ${coloured[x]} of ${all} have a change of 50 bp or more`])
    const grey = drawn.small[x]
    if (!near(Math.max(top, grey?.[1] ?? 0), Math.max(top, tall(most[x]))) || (grey && !near(grey[0], top))) wrong.small.push([x, `up to ${(grey?.[1] ?? top).toFixed(1)} px, where ${most[x]} of ${all} differ`])
    const hanging = drawn.unknown[x]
    if (!near(hanging ? PX - hanging[0] : 0, tall(unknown[x])) && !(tall(unknown[x]) < ROUNDED && !hanging)) wrong.unknown.push([x, `${hanging ? (PX - hanging[0]).toFixed(1) : 0} px, where ${unknown[x]} of ${all} are unknown`])
  }
  return wrong
}

// `check` is pageTruth's: part, text, what of, whether it holds, what the paths have, bounds, the page's strings judged
export function stripClaims(strip, counted, window, strings, check) {
  const { width } = strip
  const { all, panel, named, read } = counted
  const wrong = wrongHeights(strip, counted, window)
  const baseAt = x => Math.round(window.start + (x * (window.end - window.start)) / width) + 1
  for (const kind of KINDS) {
    const [bad] = wrong[kind]
    check('strip-height', WORDS[kind], kind, !bad, [bad ? `${wrong[kind].length} of ${width} px wrong, the first at base ${baseAt(bad[0])}: ${bad[1]}` : `each of ${width} px as tall as the paths of ${all} haplotypes have it${read > 0 ? `, ${read} of them as gfa-tabix reads them` : ''}`])
  }
  // the key has the words of each kind to be seen, a pixel or more of it, and no other's
  const key = strings.filter(s => s.place === 'li' && s.looks)
  for (const kind of KINDS) {
    const seen = (strip.marks[kind] ?? []).some(r => r.to - r.from >= 1)
    const lines = key.filter(s => s.looks.some(l => LOOKS[l] === kind))
    check('strip-key', WORDS[kind], kind, lines.length === (seen ? 1 : 0) && lines.every(s => (s.raw ?? s.text) === WORDS[kind]), [`${seen ? 'a pixel or more' : 'nothing to be seen'} of it; the key says ${lines.map(s => s.raw ?? s.text).join(', ') || 'nothing'}`], undefined, lines)
  }
  const scales = strings.filter(s => s.place === 'span' && /^all [\d,]+(?: aligned here)?$/.test(s.text))
  const [, top, some] = /^all ([\d,]+)( aligned here)?$/.exec(scales[0]?.text ?? '') ?? []
  const said = Number(top?.replaceAll(',', ''))
  check('strip-number', scales[0]?.text ?? 'all', 'the scale', scales.length === 1 && said === all && !!some === all < panel, [`the paths have ${all} of the file's ${panel} to count here`], [said, all, all], scales)
  // a bar stands for many bases, and the key says for how many, in two digits
  const bases = Number(((window.end - window.start) / width).toPrecision(2))
  const hints = strings.filter(s => s.place === 'li.ui-legend-hint')
  const wanted = bases >= 2 ? [`Each bar is the most changed of about ${bases.toLocaleString('en-US')} bases`] : []
  check('strip-bases', hints[0]?.raw ?? 'the most changed', 'the bars', hints.length === wanted.length && hints.every((s, i) => (s.raw ?? s.text) === wanted[i]), [`${window.end - window.start} bases over ${width} px`], undefined, hints)
  for (const { text, bar } of strip.names) {
    const [, label, number, least, most] = /^(.+) · (?:([\d,]+) haplotypes?|(\d+) to (\d+) copies)$/.exec(text) ?? []
    const allele = named.find(n => n.label === label)
    const on = strings.filter(s => s.place === 'span.ui-differs-name' && (s.raw ?? s.text) === text)
    const n = number && Number(number.replaceAll(',', ''))
    const says = allele && (allele.range ? `${allele.range.join(' to ')} copies` : `${allele.holders} haplotypes`)
    const right = !!allele && (allele.range ? Number(least) === allele.range[0] && Number(most) === allele.range[1] : n === allele.holders) && text.endsWith(n === 1 ? 'haplotype' : allele.range ? 'copies' : 'haplotypes')
    check('strip-number', text, label ?? text, right, [allele ? `the paths give ${label} to ${says}` : `named-alleles.tsv has no ${label ?? text} here`], n === undefined ? undefined : [n, allele?.holders ?? NaN, allele?.holders ?? NaN], on)
    if (!allele) continue
    // over its own bases, three pixels at the least
    const [from, to] = [allele.start, allele.end].map(b => ((b - window.start) / (window.end - window.start)) * width)
    check('strip-place', text, label, !!bar && bar.x <= from + 1e-6 && bar.x + bar.width >= to - 1e-6 && bar.width <= Math.max(3, Math.ceil(to - from) + 1), [`${label} is at ${allele.start + 1}-${allele.end}; its bar over ${bar ? `${baseAt(bar.x)}-${baseAt(bar.x + bar.width) - 1}` : 'nothing'}`], undefined, on)
    check('strip-height', text, label, !!bar && near(bar.to, Math.max(2, (PX * allele.holders) / all)), [`${bar?.to.toFixed(1)} px, for ${allele.holders} of ${all}`], undefined, on)
  }
  const unnamed = named.filter(a => a.holders > 0 && !strip.names.some(n => n.text.startsWith(`${a.label} · `)))
  check('strip-named', 'the alleles it names', 'names', unnamed.length === 0, [unnamed.length > 0 ? `${unnamed.map(a => `${a.label}, which ${a.holders} have`).join('; ')} without a name` : `each of ${named.length} that someone has`])
}

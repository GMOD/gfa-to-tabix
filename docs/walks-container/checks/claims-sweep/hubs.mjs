// hubs.mjs: jb2hubs' pangenome page, read from a checkout of its website
// (src/pangenome and its node_modules), as two routes.
//   forms  the page's rows: each row's haplotypes carry each of its changes,
//          as its hover names them, each hover in its row label's words, and
//          a row with no change holds no haplotype the reference rule finds a
//          change in; each change's count of carriers; the headline
//   graph  the drawn graph's fold and the caption under it
// and the page as rendered for each read (hubsPage.mjs), whose every string
// the forms route lists
import { hubsPage } from './hubsPage.mjs'
import { foldScope, inside } from './zoom.mjs'

export async function hubs(dir, walksPath) {
  const src = f => import(`${dir}/src/pangenome/${f}.ts`)
  const core = p => import(`${dir}/node_modules/@jbrowse/bandage-core/dist/${p}.js`)
  const gt = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/index.js`)
  const { autoFloor } = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/structuralForms.js`)
  const [walkForms, panels, prose, marks, windows] = await Promise.all(['pangenomeWalkForms', 'pangenomePanels', 'pangenomeProse', 'pangenomeMarks', 'pangenomeWindow'].map(src))
  const file = new gt.WalkFile({ walksPath })
  const page = await hubsPage(dir, walksPath)

  // the walk rows each read of the page was made from, as departures by
  // haplotype; before getWholeFormsForRange the page read the asked window
  // alone
  const readForms = async w => {
    const region = { chrom: w.refName, start: w.start, end: w.end }
    const read = { haplotypes: [] }
    const seen = {
      getWholeFormsForRange: async (chrom, start, end, opts) => Object.assign(read, await file.getWholeFormsForRange(chrom, start, end, opts)),
      getHeader: opts => file.getHeader(opts),
    }
    const forms = walkForms.walkFileForms
      ? await walkForms.walkFileForms(seen, region)
      : walkForms.formsOfWalks((read.haplotypes = await file.getFormsForRange(w.refName, w.start, w.end)), { start: w.start, end: w.end })
    // the window as the reader answered it, not the page's forms.widened
    const window = read.start === undefined ? (forms.widened ?? { start: w.start, end: w.end }) : { start: read.start, end: read.end }
    return { forms, window, asked: { start: w.start, end: w.end }, departures: new Map(read.haplotypes.map(h => [h.haplotype, h.departures])), covered: new Map(read.haplotypes.map(h => [h.haplotype, h.covered])) }
  }

  const NAMED_BY_SIDES = new Set(['deletion', 'insertion', 'replacement'])
  const lengthChanging = d => d.refEnd - d.refStart !== d.altLength || d.invertedBp > 0 || d.repeatedBp > 0
  // a change's sides as the haplotype's own departures make it, each way the
  // page may read them: at a site up to 1 kb wide each that changes length
  // there summed, as gfa-tabix sums a site, or over the change's own span
  // where the row shows another change at that site; at a wider one its one
  // joined change of the floor or over within 50 bp of the change; or one
  // departure over the change's span with a side of 1 kb or the floor, as
  // the page states a change gfa-tabix marks as nothing, only where the
  // change's departures under that size sum to under the floor
  const ownSides = (panel, departures, h, m, alone, floorBp) => {
    const site = alone ? panel.siteSpans?.[m.site] : undefined
    const own = departures.get(h) ?? []
    const near = joined(own).filter(r => r.refEnd >= m.refStart - 50 && r.refStart <= m.refEnd + 50 && r.largest >= floorBp)
    const lo = Math.min(site?.start ?? m.refStart, m.refStart)
    const hi = Math.max(site?.end ?? m.refEnd, m.refEnd)
    const parts = own.filter(d => lengthChanging(d) && d.refEnd >= lo && d.refStart <= hi)
    const wide = panel.siteSpans?.[m.site]
    const over = own.filter(d => lengthChanging(d) && d.refEnd >= m.refStart && d.refStart <= m.refEnd)
    const stated = d => Math.max(d.refEnd - d.refStart, d.altLength) >= Math.max(floorBp, 1000)
    const restNet = Math.abs(over.filter(d => !stated(d)).reduce((n, d) => n + d.altLength - (d.refEnd - d.refStart), 0))
    return [
      ...(wide && wide.end - wide.start > 1000 && near.length === 1 ? [{ ref: near[0].ref, alt: near[0].alt }] : []),
      { ref: parts.reduce((n, d) => n + d.refEnd - d.refStart, 0), alt: parts.reduce((n, d) => n + d.altLength, 0) },
      ...(restNet < floorBp ? over.filter(stated).map(d => ({ ref: d.refEnd - d.refStart, alt: d.altLength })) : []),
    ]
  }

  const forms = async w => {
    if (windows.isWide(w)) throw new Refused(`the page reads no rows past ${windows.MAX_DETAIL_WINDOW_BP} bp`)
    const { forms: result, window, asked, departures, covered } = await readForms(w)
    const panel = panels.structuralPanel(result, { windowBp: window.end - window.start, exact: true })
    const shownOf = new Map()
    const claims = []
    const labels = []
    const ranges = []
    for (const row of panel?.rows ?? []) {
      const hovers = row.titles ?? row.marks.map(m => panels.plainName(m))
      const changes = row.marks.flatMap((m, i) => (marks.isChange(m) ? [{ span: [m.refStart, m.refEnd], mark: m.kind, size: sizeOf(m), text: hovers[i], plain: hovers[i], m }] : []))
      if (changes.length > 0) labels.push({ label: row.label, hovers: changes.map(c => c.plain) })
      ranges.push(...changes.map(c => ({ text: c.plain, mark: c.mark, own: NAMED_BY_SIDES.has(c.mark) ? row.members.map(h => ownSides(panel, departures, h, c.m, changes.filter(o => o.m.site === c.m.site).length === 1, result.floorBp ?? 50)) : undefined })))
      for (const h of row.members) {
        shownOf.set(h, changes)
        if (row.marks.length === 0) claims.push({ kind: 'reference', h, text: 'reference structure' })
        for (const c of changes) {
          const alone = changes.filter(o => o.m.site === c.m.site).length === 1
          claims.push({ kind: 'change', h, ...c, own: NAMED_BY_SIDES.has(c.mark) ? ownSides(panel, departures, h, c.m, alone, result.floorBp ?? 50) : undefined })
        }
      }
    }
    const counts = (panel?.changes ?? []).filter(c => marks.isChange(c.mark)).map(c => ({ span: [c.mark.refStart, c.mark.refEnd], mark: c.mark.kind, sides: [c.mark.refLength, c.mark.altLength], name: panels.nameChange(panel, c.mark), carriers: c.carriers }))
    const said = panel ? [prose.headline(panel, 'GRCh38')] : []
    const reference = panel?.rows.find(r => r.marks.length === 0)
    const leadSaid = /^(?:Largest common|Commonest) change: (.*), in (Under 1%|\d+%) of haplotypes aligned there\./.exec(said[0] ?? '')
    const named = c => panels.nameChange(panel, c.mark) === leadSaid[1]
    const lead = leadSaid ? (panel.changes.find(c => c.mark.kind !== 'shift' && named(c)) ?? panel.changes.find(named)) : undefined
    const floor = result.floorBp ?? 50
    const headlineLead =
      lead && NAMED_BY_SIDES.has(lead.mark.kind)
        ? {
            text: leadSaid[0],
            said: leadSaid[2],
            sides: { ref: lead.mark.refLength, alt: lead.mark.altLength },
            aligned: panels.alignedAt(panel, lead.mark),
            own: [...shownOf.keys()].map(h => ownSides(panel, departures, h, lead.mark, panel.changes.filter(c => c.mark.site === lead.mark.site).length === 1, floor)),
          }
        : undefined
    const leftOut = (result.leftOut ?? []).map(l => (typeof l === 'string' ? { haplotype: l, why: 'past' } : l))
    return {
      window,
      walkForms: result,
      claims,
      counts,
      said,
      labels,
      departures,
      covered,
      changesOf: shownOf,
      placed: new Set(shownOf.keys()),
      // gfa-tabix's floor for the read's width, not the page's result.floorBp
      floorBp: autoFloor?.(window.end - window.start) ?? result.floorBp ?? 0,
      asked,
      haplotypes: result.forms.flatMap(f => f.members),
      shares: panel ? { reference: reference?.members.length ?? 0, placed: panel.placed } : undefined,
      headlineLead,
      ranges,
      leftOut,
      leftOutTitle: panel && prose.leftOutTitle ? prose.leftOutTitle(panel) : undefined,
      leftOutName: panel && panel.leftOut > 0 && prose.leftOutRowName ? prose.leftOutRowName(panel.leftOutWhy, panel.floorBp ?? 0) : undefined,
      pastEdgeRow: result.pastEdge ?? [],
    }
  }

  const graph = async (w, haplotypes) => {
    const cut = await src('pangenomeWalkCut')
    const { FOLD_BELOW_BP } = await src('pangenomeGraphLayout')
    const [{ foldThreads }, { foldThreadRuns }, { loadGraph }] = await Promise.all(['threadFold', 'threadFoldRuns', 'pipeline'].map(core))
    const region = { chrom: w.refName, start: w.start, end: w.end }
    const { tables, runs } = await cut.readWindow(file, region, [], haplotypes)
    const name = `${region.chrom}:${region.start}-${region.end}`
    const fold = tables ? foldThreads(loadGraph(tables, name), FOLD_BELOW_BP) : foldThreadRuns(runs, FOLD_BELOW_BP, { name })
    const belowBp = fold.folded ? FOLD_BELOW_BP : 0
    const caption = prose.foldCaption(belowBp)
    return { belowBp, claims: caption ? [{ text: caption }] : [] }
  }

  return { forms, graph, page, foldScope, maxBp: windows.MAX_DETAIL_WINDOW_BP }
}

// a read the page refuses by its own stated limit, which the sweep expects
export class Refused extends Error {}

// a change stated past the window the page read is a claim about bp it did
// not read
export const pastEdge = read =>
  read.claims
    .filter(c => c.kind === 'change')
    .map(c => ({ c: { surface: 'row', part: 'past-edge', text: c.text, h: c.h }, verdict: c.span[0] >= read.window.start && c.span[1] <= read.window.end ? 'same' : 'differs', there: [`read ${read.window.start}-${read.window.end}, change ${c.span[0]}-${c.span[1]}`] }))

const UNITS = { bp: 1, kb: 1e3, Mb: 1e6 }
const written = n => Number(n.toPrecision(3))
// "29.6–31.3 kb", "950 bp–1.2 kb" or "1.2 kb" as the least and most it says
const rangeOf = text => {
  const m = /^([\d.]+)(?: (bp|kb|Mb))?(?:–([\d.]+) (bp|kb|Mb))?$/.exec(text) ?? /^([\d.]+) (bp|kb|Mb)$/.exec(text)
  const high = m?.[3] !== undefined ? Number(m[3]) * UNITS[m[4]] : undefined
  const lowUnit = m?.[2] ?? m?.[4]
  return m && lowUnit ? [written(Number(m[1]) * UNITS[lowUnit]), written(high ?? Number(m[1]) * UNITS[lowUnit])] : undefined
}
const within = (n, range) => !!range && written(n) >= range[0] && written(n) <= range[1]
// what a hover says of a change's sides: both where one replaces the other,
// else the bp an insertion runs or gains, or a deletion leaves out or loses
const sidesSaid = text => {
  const words = text.replace(/^.* \((.*)\)$/, '$1')
  const replaced = /^(.+) replaced by (.+)$/.exec(words)
  const alone = /^(.+) (insertion|deletion)$/.exec(words)
  return replaced ? { ref: rangeOf(replaced[1]), alt: rangeOf(replaced[2]) } : alone ? { [alone[2]]: rangeOf(alone[1]) } : undefined
}
const holds = (said, own) =>
  !!said &&
  (said.insertion
    ? own.ref === 0 && within(own.alt, said.insertion)
    : said.deletion
      ? own.alt === 0 && within(own.ref, said.deletion)
      : within(own.ref, said.ref) && within(own.alt, said.alt))

const meet = (a, b) => !!a && !!b && a[0] <= b[1] && b[0] <= a[1]
// two rows naming one haplotype's change by the ranges of their own members:
// both true of it only where each side's ranges meet
const rangesMeet = (a, b) => {
  const [x, y] = [sidesSaid(a), sidesSaid(b)]
  return !!x && !!y && ['ref', 'alt', 'insertion', 'deletion'].every(k => (x[k] === undefined) === (y[k] === undefined) && (x[k] === undefined || meet(x[k], y[k])))
}

// a row's change, as its hover names it, held to each of the row's haplotypes:
// the sides its own departures at the change's site sum to lie in the range
// the hover states
export const ownSizes = read =>
  read.claims
    .filter(c => c.kind === 'change' && c.own !== undefined && inside(c.span, read.window, read.window))
    .map(c => {
      const said = sidesSaid(c.plain)
      return { c: { surface: 'row', part: 'size', text: c.plain, h: c.h }, verdict: c.own.some(own => holds(said, own)) ? 'same' : 'differs', there: c.own.map(own => `${c.h}'s own: ${own.ref} bp replaced by ${own.alt} bp`) }
    })

// each end of a row's stated range is some member's own size: a range wider
// than its members, true of each of them, still states a size none has
export const rangeEnds = read =>
  read.ranges
    .filter(r => r.own !== undefined)
    .map(r => {
      const said = sidesSaid(r.text)
      const held = r.own.map(options => options.filter(own => holds(said, own)))
      const sizes = side => held.flatMap(options => options.map(own => written(side === 'deletion' || side === 'ref' ? own.ref : own.alt)))
      const ends = said ? Object.entries(said).filter(([, range]) => range) : []
      const met = held.every(options => options.length > 0) && ends.length > 0 && ends.every(([side, [low, high]]) => sizes(side).includes(low) && sizes(side).includes(high))
      return { c: { surface: 'row', part: 'size-ends', text: r.text, h: r.mark }, verdict: met ? 'same' : 'differs', there: ends.map(([side]) => `${side}: ${[...new Set(sizes(side))].sort((a, b) => a - b).slice(0, 6).join(', ')}`) }
    })

// the headline's share of haplotypes in the reference row, as the row counts
// them over the same haplotypes
export const headlineShare = read => {
  const text = read.said[0]
  const shares = read.shares
  const want = !shares ? undefined : shares.reference === 0 ? 'none' : shares.reference < shares.placed / 100 ? 'under 1%' : `${Math.round((100 * shares.reference) / shares.placed)}%`
  const got = !text ? undefined : /\b(?:In no|No) haplotype here\b/.test(text) ? 'none' : /(?:^|\. )(?:In )?([Uu]nder 1%|\d+%) of haplotypes here\b/.exec(text)?.[1]?.toLowerCase()
  return text === undefined || want === undefined ? [] : [{ c: { surface: 'row', part: 'headline-share', text, h: 'headline' }, verdict: got === want ? 'same' : 'differs', there: [`reference row ${shares.reference} of ${shares.placed}: ${want}; headline says ${got}`] }]
}

// the headline's share of its lead change at most the share of haplotypes
// aligned there whose own sides are the named change's, each within 10% or 2 bp
export const headlineCarriers = read => {
  const lead = read.headlineLead
  if (!lead) return []
  const near = (a, b) => Math.abs(a - b) <= Math.max(2, 0.1 * Math.max(a, b))
  const carry = lead.own.filter(options => options.some(o => near(o.ref, lead.sides.ref) && near(o.alt, lead.sides.alt))).length
  const most = (100 * carry) / lead.aligned
  const said = /^under/i.test(lead.said) ? 0.5 : parseInt(lead.said)
  return [{ c: { surface: 'row', part: 'headline-carriers', text: lead.text, h: 'headline' }, verdict: said <= Math.max(1, Math.round(most)) ? 'same' : 'differs', there: [`${carry} of ${lead.aligned} aligned have its sides: ${Math.round(most)}%; headline says ${lead.said}`] }]
}

// each haplotype the rows leave out has the reason the page gives it, and the
// row's hover counts each reason as the page assigns them, and the row's name
// holds for every one of them: "change of" only where each has such a change,
// "only part of" only where each is so aligned; each haplotype in "not read
// whole here" has a change touching the read that runs past one of its edges
const joinedAll = departures => {
  const runs = []
  for (const d of departures) {
    const last = runs.at(-1)
    if (last && d.refStart - last.refEnd < 50) last.refEnd = Math.max(last.refEnd, d.refEnd)
    else runs.push({ refStart: d.refStart, refEnd: d.refEnd })
  }
  return runs
}
const REASON_WORDS = [
  ['past', /running past this window/],
  ['inside', /inside this window/],
  ['partly', /only part of this window/],
]
export const leftOutRow = read => {
  const { start, end } = read.window
  const floor = read.floorBp
  const most = mostWalked(read)
  const reason = (h, why) => {
    const runs = joined(read.departures.get(h) ?? []).filter(r => r.refEnd >= start && r.refStart <= end)
    const within = r => r.refStart >= start && r.refEnd <= end
    return why === 'inside'
      ? runs.some(r => within(r) && (Math.abs(r.delta) >= floor || r.inverted >= floor))
      : why === 'past'
        ? runs.some(r => !within(r) && (r.ref >= floor || r.alt >= floor))
        : why === 'partly'
          ? most.some(([a, b]) => !walkedBy(read.covered.get(h) ?? [], a, b))
          : false
  }
  const members = read.leftOut.map(({ haplotype, why }) => ({ c: { surface: 'row', part: 'left-out', text: why, h: haplotype }, verdict: reason(haplotype, why) ? 'same' : 'differs', there: [] }))
  const counted = read.leftOutTitle
    ? REASON_WORDS.map(([why, words]) => {
        const said = read.leftOutTitle.split('. ')[0].split(/, | and |: /).find(part => words.test(part))
        const n = Number(/^(\d+) /.exec(said ?? '')?.[1] ?? 0)
        const want = read.leftOut.filter(l => l.why === why).length
        return { c: { surface: 'row', part: 'left-out-count', text: read.leftOutTitle, h: why }, verdict: n === want ? 'same' : 'differs', there: [`${want} left out ${why}, hover says ${n}`] }
      })
    : []
  const name = read.leftOutName
  const named = name === undefined ? [] : [{ c: { surface: 'row', part: 'left-out-name', text: name, h: 'left-out' }, verdict: read.leftOut.every(({ why }) => (/^change of /.test(name) ? why !== 'partly' : /only part of/.test(name) ? why === 'partly' : true)) ? 'same' : 'differs', there: [REASON_WORDS.map(([why]) => `${read.leftOut.filter(l => l.why === why).length} ${why}`).join(', ')] }]
  const pastEdge = read.pastEdgeRow.map(h => ({ c: { surface: 'row', part: 'past-edge-row', text: 'not read whole here', h }, verdict: joinedAll(read.departures.get(h) ?? []).some(r => r.refEnd >= start && r.refStart <= end && (r.refStart < start || r.refEnd > end)) ? 'same' : 'differs', there: [] }))
  return [...members, ...counted, ...named, ...pastEdge]
}

const STATE_WORDS = new Set(['not aligned', 'another change', 'another route'])
// each change a row's label names, in the words of that change's hover: the
// label's head, and its second change where it names two
export const labelHovers = read =>
  read.labels.flatMap(({ label, hovers }) =>
    label
      .replace(/ \+\d+ more$/, '')
      .split(', ')
      .filter(named => !STATE_WORDS.has(named))
      .map(named => ({ c: { surface: 'row', part: 'label-hover', text: named, h: label }, verdict: hovers.some(t => t === named || t.startsWith(`${named} (`)) ? 'same' : 'differs', there: hovers.slice(0, 3) })),
  )

// The reference rule: a haplotype the page counts as the reference's
// structure, or as having no change at the floor or over it, makes no joined
// change inside the read whose net length or turned stretch reaches the
// floor, no change crossing the read's edge with a side that reaches it, and
// leaves out no stretch most of the read's placed haplotypes walk
const joined = departures => {
  const runs = []
  for (const d of departures) {
    const ref = d.refEnd - d.refStart
    if ((d.altLength !== ref || d.invertedBp > 0 || d.repeatedBp > 0) && (ref >= 50 || d.altLength >= 50)) {
      const last = runs.at(-1)
      if (last && d.refStart - last.refEnd < 50) Object.assign(last, { refEnd: Math.max(last.refEnd, d.refEnd), delta: last.delta + d.altLength - ref, inverted: last.inverted + d.invertedBp, ref: last.ref + ref, alt: last.alt + d.altLength, largest: Math.max(last.largest, ref, d.altLength) })
      else runs.push({ refStart: d.refStart, refEnd: d.refEnd, delta: d.altLength - ref, inverted: d.invertedBp, ref, alt: d.altLength, largest: Math.max(ref, d.altLength) })
    }
  }
  return runs
}
const walkedBy = (covered, a, b) => covered.some(([s, e]) => s <= a && e >= b)
const mostWalked = read => {
  const { start, end } = read.window
  const cuts = [...new Set([start, end, ...read.haplotypes.flatMap(h => (read.covered.get(h) ?? []).flat())])].filter(x => x >= start && x <= end).sort((a, b) => a - b)
  return cuts.slice(0, -1).flatMap((a, i) => (2 * read.haplotypes.filter(h => walkedBy(read.covered.get(h) ?? [], a, cuts[i + 1])).length > read.haplotypes.length ? [[a, cuts[i + 1]]] : []))
}
export const referenceRule = read => {
  const { start, end } = read.window
  const floor = read.floorBp
  const most = mostWalked(read)
  const found = h => {
    const run = joined(read.departures.get(h) ?? []).find(r =>
      r.refEnd >= start && r.refStart <= end ? (r.refStart >= start && r.refEnd <= end ? Math.abs(r.delta) >= floor || r.inverted >= floor : r.ref >= floor || r.alt >= floor) : false,
    )
    const hole = most.find(([a, b]) => !walkedBy(read.covered.get(h) ?? [], a, b))
    return run ? `${run.refStart}-${run.refEnd}: ${run.ref} bp replaced by ${run.alt} bp` : hole ? `leaves out ${hole[0]}-${hole[1]}, which most walk` : undefined
  }
  return read.claims
    .filter(c => c.kind === 'reference')
    .map(c => {
      const why = found(c.h)
      return { c: { surface: 'row', part: 'reference-rule', text: c.text, h: c.h }, verdict: why ? 'differs' : 'same', there: why ? [`${why} (floor ${floor} bp)`] : [] }
    })
}

const UNIT = { bp: 1, kb: 1e3, Mb: 1e6 }
const statesFloor = (texts, floorBp) =>
  texts.some(t =>
    [...t.matchAll(/\b(?:under|below|smaller than) ([\d.,]+) ?(bp|kb|Mb)\b|\b([\d.,]+) ?(bp|kb|Mb) or more\b/g)].some(
      m => Math.abs(Number((m[1] ?? m[3]).replaceAll(',', '')) * UNIT[m[2] ?? m[4]] - floorBp) <= 0.05 * floorBp,
    ),
  )

const sizeOf = m => Math.max(Math.abs(m.delta ?? 0), m.refEnd - m.refStart, m.altLength ?? 0)
const sameSpan = (a, b) => a[0] === b[0] && a[1] === b[1]

// a's claims about objects inside both windows held to what b's rows show of
// each haplotype. A change of the same kind over the same span in both is one
// object and keeps its name; one at another span is another object, true or
// false of its own span (ownSizes holds each to the walk). A haplotype a row
// gives the reference's structure must have no change b shows inside both
// windows, or, where a states its floor, none its own joined departures make
// at the floor or over it: reference-floor where the haplotype's own net
// change at each is under a's unstated floor, reference where one is not.
export function compareForms(a, b) {
  const scoped = statesFloor(a.said, a.floorBp)
  const rows = a.claims.flatMap(c => {
    const surface = { surface: 'row', part: c.kind, text: c.text, h: c.h }
    const shown = b.changesOf.get(c.h) ?? []
    return !b.placed.has(c.h)
      ? [{ c: surface, verdict: 'unheld', there: [] }]
      : c.kind === 'change'
        ? inside(c.span, a.window, b.window)
          ? (() => {
              const twin = shown.filter(m => m.mark === c.mark && sameSpan(m.span, c.span))
              return [{ c: surface, verdict: twin.length === 0 ? 'unheld' : twin.some(m => m.text === c.text || rangesMeet(m.text, c.text)) ? 'same' : 'differs', there: twin.map(m => m.text).slice(0, 3) }]
            })()
          : []
        : (() => {
            const atFloor = m => joined(b.departures?.get(c.h) ?? []).some(r => r.refEnd >= m.span[0] && r.refStart <= m.span[1] && (Math.abs(r.delta) >= a.floorBp || r.inverted >= a.floorBp))
            const there = shown.filter(m => inside(m.span, a.window, b.window) && (!scoped || atFloor(m)))
            const ownNet = m => (b.departures?.get(c.h) ?? []).filter(d => d.refEnd >= m.span[0] && d.refStart <= m.span[1]).reduce((n, d) => n + d.altLength - (d.refEnd - d.refStart), 0)
            const part = there.length > 0 && there.every(m => Math.abs(ownNet(m)) < a.floorBp) ? 'reference-floor' : 'reference'
            return [{ c: { ...surface, part }, verdict: there.length === 0 ? 'same' : 'differs', there: there.slice(0, 3).map(m => `${m.mark} ${m.span.join('-')} (${m.size} bp, floor ${a.floorBp} bp)`) }]
          })()
  })
  const key = n => `${n.mark}:${n.span.join('-')}:${n.sides.join('>')}`
  const theirs = new Map()
  for (const n of b.counts) theirs.set(key(n), [...(theirs.get(key(n)) ?? []), n.carriers])
  const counts = a.counts
    .filter(n => inside(n.span, a.window, b.window))
    .map(n => {
      const there = theirs.get(key(n)) ?? []
      return { c: { surface: 'row', part: 'carriers', text: `${n.name}: ${n.carriers}`, h: `${n.mark} ${n.span.join('-')}` }, verdict: there.length === 0 ? 'unheld' : there.includes(n.carriers) ? 'same' : 'differs', there: there.map(String) }
    })
  return [...rows, ...counts]
}

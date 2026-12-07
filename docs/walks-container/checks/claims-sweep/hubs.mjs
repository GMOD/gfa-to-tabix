// hubs.mjs: jb2hubs' pangenome page, read from a checkout of its website
// (src/pangenome and its node_modules), as two routes.
//   forms  the page's rows: each row's haplotypes carry each of its changes,
//          as its hover names them, and a row with no change says its
//          haplotypes have the reference's structure; each change's count of
//          carriers; the headline
//   graph  the drawn graph's fold and the caption under it
import { foldScope, inside } from './zoom.mjs'

export async function hubs(dir, walksPath) {
  const src = f => import(`${dir}/src/pangenome/${f}.ts`)
  const core = p => import(`${dir}/node_modules/@jbrowse/bandage-core/dist/${p}.js`)
  const gt = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/index.js`)
  const { autoFloor } = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/structuralForms.js`)
  const [walkForms, panels, prose, marks, windows] = await Promise.all(['pangenomeWalkForms', 'pangenomePanels', 'pangenomeProse', 'pangenomeMarks', 'pangenomeWindow'].map(src))
  const file = new gt.WalkFile({ walksPath })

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
    return { forms, window: forms.widened ?? { start: w.start, end: w.end }, departures: new Map(read.haplotypes.map(h => [h.haplotype, h.departures])) }
  }

  const NAMED_BY_SIDES = new Set(['deletion', 'insertion', 'replacement'])
  const lengthChanging = d => d.refEnd - d.refStart !== d.altLength || d.invertedBp > 0 || d.repeatedBp > 0
  // a change named as the haplotype's own departures make it: the sides summed
  // over each that changes length at its site, as gfa-tabix sums a site, or
  // over its own span where the row shows another change at that site
  const ownName = (panel, departures, h, m, alone) => {
    const site = alone ? panel.siteSpans?.[m.site] : undefined
    const lo = Math.min(site?.start ?? m.refStart, m.refStart)
    const hi = Math.max(site?.end ?? m.refEnd, m.refEnd)
    const parts = (departures.get(h) ?? []).filter(d => lengthChanging(d) && d.refEnd >= lo && d.refStart <= hi)
    const refLength = parts.reduce((n, d) => n + d.refEnd - d.refStart, 0)
    const altLength = parts.reduce((n, d) => n + d.altLength, 0)
    return panels.plainName({ ...m, refLength, altLength, delta: altLength - refLength, spread: undefined })
  }

  const forms = async w => {
    if (windows.isWide(w)) throw new Error(`the page reads no rows past ${windows.MAX_DETAIL_WINDOW_BP} bp`)
    const { forms: result, window, departures } = await readForms(w)
    const panel = panels.structuralPanel(result, { windowBp: window.end - window.start, exact: true })
    const shownOf = new Map()
    const claims = []
    for (const row of panel?.rows ?? []) {
      const changes = row.marks.filter(marks.isChange).map(m => ({ span: [m.refStart, m.refEnd], mark: m.kind, size: sizeOf(m), text: panels.nameChange(panel, m), plain: panels.plainName(m), m }))
      for (const h of row.members) {
        shownOf.set(h, changes)
        if (row.marks.length === 0) claims.push({ kind: 'reference', h, text: 'reference structure' })
        for (const c of changes) {
          const alone = changes.filter(o => o.m.site === c.m.site).length === 1
          claims.push({ kind: 'change', h, ...c, own: NAMED_BY_SIDES.has(c.mark) ? ownName(panel, departures, h, c.m, alone) : undefined })
        }
      }
    }
    const counts = (panel?.changes ?? []).filter(c => marks.isChange(c.mark)).map(c => ({ span: [c.mark.refStart, c.mark.refEnd], mark: c.mark.kind, state: c.mark.state, name: panels.nameChange(panel, c.mark), carriers: c.carriers }))
    const said = panel ? [prose.headline(panel, 'GRCh38')] : []
    return { window, claims, counts, said, departures, changesOf: shownOf, placed: new Set(shownOf.keys()), floorBp: result.floorBp ?? autoFloor?.(window.end - window.start) ?? 0, haplotypes: result.forms.flatMap(f => f.members) }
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

  return { forms, graph, foldScope }
}

// a change stated past the window the page read is a claim about bp it did
// not read
export const pastEdge = read =>
  read.claims
    .filter(c => c.kind === 'change')
    .map(c => ({ c: { surface: 'row', part: 'past-edge', text: c.text, h: c.h }, verdict: c.span[0] >= read.window.start && c.span[1] <= read.window.end ? 'same' : 'differs', there: [`read ${read.window.start}-${read.window.end}, change ${c.span[0]}-${c.span[1]}`] }))

// a row's change, as its hover names it, held to each of the row's haplotypes:
// the sides its own departures at the change's site sum to, in the same words
export const ownSizes = read =>
  read.claims
    .filter(c => c.kind === 'change' && c.own !== undefined && inside(c.span, read.window, read.window))
    .map(c => ({ c: { surface: 'row', part: 'size', text: c.plain, h: c.h }, verdict: c.own === c.plain ? 'same' : 'differs', there: [`${c.h}'s own: ${c.own}`] }))

const UNIT = { bp: 1, kb: 1e3, Mb: 1e6 }
const statesFloor = (texts, floorBp) =>
  texts.some(t => [...t.matchAll(/\b(?:under|below|smaller than) ([\d.,]+) ?(bp|kb|Mb)\b/g)].some(m => Math.abs(Number(m[1].replaceAll(',', '')) * UNIT[m[2]] - floorBp) <= 0.05 * floorBp))

const sizeOf = m => Math.max(Math.abs(m.delta ?? 0), m.refEnd - m.refStart, m.altLength ?? 0)
const sameSpan = (a, b) => a[0] === b[0] && a[1] === b[1]

// a's claims about objects inside both windows held to what b's rows show of
// each haplotype. A change of the same kind over the same span in both is one
// object and keeps its name; one at another span is another object, true or
// false of its own span (ownSizes holds each to the walk). A haplotype a row
// gives the reference's structure must have no change b shows inside both
// windows, or none under the floor a states: reference-floor where the
// haplotype's own net change at each is under a's unstated floor, reference
// where one is not.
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
              return [{ c: surface, verdict: twin.length === 0 ? 'unheld' : twin.some(m => m.text === c.text) ? 'same' : 'differs', there: twin.map(m => m.text).slice(0, 3) }]
            })()
          : []
        : (() => {
            const there = shown.filter(m => inside(m.span, a.window, b.window) && (!scoped || m.size >= a.floorBp))
            const ownNet = m => (b.departures?.get(c.h) ?? []).filter(d => d.refEnd >= m.span[0] && d.refStart <= m.span[1]).reduce((n, d) => n + d.altLength - (d.refEnd - d.refStart), 0)
            const part = there.length > 0 && there.every(m => Math.abs(ownNet(m)) < a.floorBp) ? 'reference-floor' : 'reference'
            return [{ c: { ...surface, part }, verdict: there.length === 0 ? 'same' : 'differs', there: there.slice(0, 3).map(m => `${m.mark} ${m.span.join('-')} (${m.size} bp, floor ${a.floorBp} bp)`) }]
          })()
  })
  const key = n => `${n.mark}:${n.span.join('-')}:${n.state}:${n.name}`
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

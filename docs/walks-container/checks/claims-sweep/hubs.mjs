// hubs.mjs: jb2hubs' pangenome page, read from a checkout of its website
// (src/pangenome and its node_modules), as two routes.
//   forms  the walk file's read the page made its rows of, with second reads
//          over the changes running past the window and the haplotypes
//          gfa-tabix's haplotypeMarks marks at the floor, which hubsTruth.mjs
//          holds the page's rendered strings and rows to
//   graph  the drawn graph's fold and the caption under it
// and the page as rendered for each read (hubsPage.mjs), whose every string
// the forms route lists
import { hubsPage } from './hubsPage.mjs'
import { STRUCTURAL_BP, joinedOf, reachOf, spansAtMost, wholeRun } from './hubsTruth.mjs'
import { foldScope } from './zoom.mjs'

export async function hubs(dir, walksPath) {
  const src = f => import(`${dir}/src/pangenome/${f}.ts`)
  const core = p => import(`${dir}/node_modules/@jbrowse/bandage-core/dist/${p}.js`)
  const gt = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/index.js`)
  const { autoFloor, haplotypeMarks } = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/structuralForms.js`)
  const [walkForms, prose, windows] = await Promise.all(['pangenomeWalkForms', 'pangenomeProse', 'pangenomeWindow'].map(src))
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
      // the page's own second reads past the window's edges, which the
      // checker's do not use
      getFormsForRange: (chrom, start, end, opts) => file.getFormsForRange(chrom, start, end, opts),
    }
    const forms = walkForms.walkFileForms
      ? await walkForms.walkFileForms(seen, region)
      : walkForms.formsOfWalks((read.haplotypes = await file.getFormsForRange(w.refName, w.start, w.end)), { start: w.start, end: w.end })
    // the window as the reader answered it, not the page's forms.widened
    const window = read.start === undefined ? (forms.widened ?? { start: w.start, end: w.end }) : { start: read.start, end: read.end }
    // who gfa-tabix places, as the reader's own structuralForms says
    const placing = gt.structuralForms(read.haplotypes, { window, exclude: ['CHM13'] })
    const reader = { placed: new Set(placing.forms.flatMap(f => f.members)), pastEdge: placing.pastEdge, minCarriers: placing.minCarriers }
    return { forms, window, reader, asked: { start: w.start, end: w.end }, departures: new Map(read.haplotypes.map(h => [h.haplotype, h.departures])), covered: new Map(read.haplotypes.map(h => [h.haplotype, h.covered])), passedTwice: new Map(read.haplotypes.map(h => [h.haplotype, h.passedTwice ?? []])) }
  }

  // each haplotype's passes over the window counted off its own steps, in a
  // read of the window with no budget and every walk unabridged, never from
  // the reader's `passes`: a pass runs along GRCh38 one way round, any
  // sequence of its own between its steps on it, and ends where the walk
  // turns round, steps back along GRCh38, skips STRUCTURAL_BP of it or more,
  // or leaves the read and comes back; `unread` where the read did not load a
  // step of it
  const rawPasses = async (refName, window) => {
    const cut = await file.getCutForRange(refName, window.start, window.end, { links: 'none', unabridged: 'all', stepBudget: Infinity, byteBudget: Infinity, departureByteBudget: Infinity })
    const length = id => {
      const n = cut.graph.nodes.get(id)
      return n ? n.end - n.start : 0
    }
    const byPath = Map.groupBy(cut.fragments, f => f.name)
    const passes = new Map()
    for (const [path, fragments] of byPath) {
      const h = path.split('#').slice(0, 2).join('#')
      const out = passes.get(h) ?? []
      passes.set(h, out)
      let open
      let reach
      for (const f of fragments.toSorted((a, b) => a.hapStart - b.hapStart)) {
        if (f.hapStart !== reach) open = undefined
        reach = f.hapEnd
        for (let i = 0; i < f.ids.length; i++) {
          const lo = f.refStarts[i]
          if (!Number.isNaN(lo)) {
            const hi = lo + length(f.ids[i])
            const against = f.against[i] === 1
            const skipped = open ? (against ? open.last - hi : lo - open.last) : Number.NaN
            if (open && open.against === against && skipped >= 0 && skipped < STRUCTURAL_BP) {
              open.lo = Math.min(open.lo, lo)
              open.hi = Math.max(open.hi, hi)
            } else {
              open = { path, against, lo, hi }
              out.push(open)
            }
            open.last = against ? lo : hi
          }
        }
        if ((f.unloadedSteps ?? 0) > 0) out.push({ path, unread: true, lo: window.start, hi: window.end })
      }
    }
    return passes
  }

  const forms = async w => {
    if (windows.isWide(w)) throw new Refused(`the page reads no rows past ${windows.MAX_DETAIL_WINDOW_BP} bp`)
    const { forms: result, window, asked, departures, covered, passedTwice, reader } = await readForms(w)
    const floorBp = autoFloor(window.end - window.start)
    const crosses = r => r.refEnd > window.start && r.refStart < window.end && (r.refStart < window.start || r.refEnd > window.end)
    const crossing = [...departures.entries()].flatMap(([h, ds]) => joinedOf(ds).filter(crosses).map(r => ({ h, r, held: wholeRun({ window, covered }, h, r) !== undefined })))
    // every change running past an edge that the window's read holds whole,
    // read again over its whole extent and 1 kb beyond, to size it by a read
    // of its own
    const held = crossing.filter(c => c.held)
    const reach = held.reduce((s, { r }) => ({ start: Math.min(s.start, r.refStart - 1000), end: Math.max(s.end, r.refEnd + 1000) }), { start: window.start, end: window.end })
    const wideRead = held.length === 0 ? undefined : await file.getFormsForRange(w.refName, Math.max(0, reach.start), reach.end).catch(() => undefined)
    // the second reads the page states it makes, made here by this file's own
    // rule of them: of the placed haplotypes' runs past an edge that the
    // window's read stops short of, each short enough to read again
    // (spansAtMost), one read over those past the window's start and one over
    // those past its end alone, each from the first of their reaches to the
    // last, or one read where the two overlap
    const unread = crossing.filter(c => !c.held && reader.placed.has(c.h) && spansAtMost(c.r)).map(c => c.r)
    const over = runs => (runs.length === 0 ? [] : [runs.map(reachOf).reduce((s, [a, b]) => ({ start: Math.min(s.start, a), end: Math.max(s.end, b) }), { start: Infinity, end: -Infinity })])
    const [before, after] = [over(unread.filter(r => r.refStart < window.start)), over(unread.filter(r => r.refStart >= window.start))]
    const spans = before[0] && after[0] && after[0].start <= before[0].end ? [{ start: before[0].start, end: Math.max(before[0].end, after[0].end) }] : [...before, ...after]
    const edges = (
      await Promise.all(
        spans.map(span =>
          file
            .getFormsForRange(w.refName, span.start, span.end)
            .then(hs => [{ ...span, departures: new Map(hs.map(h => [h.haplotype, h.departures])), covered: new Map(hs.map(h => [h.haplotype, h.covered])) }])
            .catch(() => []),
        ),
      )
    ).flat()
    const marked = new Set([...reader.placed].filter(h => haplotypeMarks(departures.get(h) ?? [], { floorBp, window }).length > 0))
    const raw = await rawPasses(w.refName, window)
    return {
      window,
      reader: { ...reader, marked },
      walkForms: result,
      departures,
      covered,
      passedTwice,
      rawPasses: raw,
      edges,
      wide: wideRead && new Map(wideRead.map(h => [h.haplotype, h.departures])),
      floorBp,
      asked,
      haplotypes: result.forms.flatMap(f => f.members),
      leftOutTitle: undefined,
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

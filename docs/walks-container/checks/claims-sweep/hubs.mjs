// hubs.mjs: jb2hubs' pangenome page, read from a checkout of its website
// (src/pangenome and its node_modules), as two routes.
//   forms  the walk file's read the page made its rows of, with a wider read
//          over every change running past the window and the haplotypes
//          gfa-tabix's haplotypeMarks marks at the floor, which hubsTruth.mjs
//          holds the page's rendered strings and rows to
//   graph  the drawn graph's fold and the caption under it
// and the page as rendered for each read (hubsPage.mjs), whose every string
// the forms route lists
import { hubsPage } from './hubsPage.mjs'
import { EDGE_READ_BP, joinedOf, wholeRun } from './hubsTruth.mjs'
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
    return { forms, window, reader, asked: { start: w.start, end: w.end }, departures: new Map(read.haplotypes.map(h => [h.haplotype, h.departures])), covered: new Map(read.haplotypes.map(h => [h.haplotype, h.covered])) }
  }

  const forms = async w => {
    if (windows.isWide(w)) throw new Refused(`the page reads no rows past ${windows.MAX_DETAIL_WINDOW_BP} bp`)
    const { forms: result, window, asked, departures, covered, reader } = await readForms(w)
    const floorBp = autoFloor(window.end - window.start)
    // every change touching the window that runs past an edge, read again over
    // its whole extent and 1 kb beyond, to size it by a read of its own: those
    // the window's read holds whole, and those short enough for the page to
    // read again (EDGE_READ_BP)
    const crosses = r => r.refEnd > window.start && r.refStart < window.end && (r.refStart < window.start || r.refEnd > window.end)
    const crossing = [...departures.entries()].flatMap(([h, ds]) => joinedOf(ds).filter(r => crosses(r) && (wholeRun({ window, covered }, h, r) !== undefined || r.refEnd - r.refStart + 100 <= EDGE_READ_BP)))
    const reach = crossing.reduce((s, r) => ({ start: Math.min(s.start, r.refStart - 1000), end: Math.max(s.end, r.refEnd + 1000) }), { start: window.start, end: window.end })
    const wideRead = crossing.length === 0 ? undefined : await file.getFormsForRange(w.refName, Math.max(0, reach.start), reach.end).catch(() => undefined)
    const marked = new Set([...reader.placed].filter(h => haplotypeMarks(departures.get(h) ?? [], { floorBp, window }).length > 0))
    return {
      window,
      reader: { ...reader, marked },
      walkForms: result,
      departures,
      covered,
      wide: wideRead && new Map(wideRead.map(h => [h.haplotype, h.departures])),
      wideCovered: wideRead && new Map(wideRead.map(h => [h.haplotype, h.covered])),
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

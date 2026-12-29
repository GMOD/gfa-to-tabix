// hubs.mjs: jb2hubs' pangenome page, read from a checkout of its website
// (src/pangenome and its node_modules), as two routes.
//   forms  the walk file's read the page made its rows of, with second reads
//          over the changes running past the window and the haplotypes
//          gfa-tabix's haplotypeMarks marks at the floor, which hubsTruth.mjs
//          holds the page's rendered strings and rows to
//   graph  the drawn graph's fold and the caption under it
// and the page as rendered for each read (hubsPage.mjs), whose every string
// the forms route lists. Which copies the graph moved, so that a haplotype has
// no call where it seems to have lost or gained one, the dataset's hosted list
// says (moved.mjs), or moved-copies.tsv where it has none
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { hubsPage } from './hubsPage.mjs'
import { askForms, movedLines, movedUnknown } from './moved.mjs'
import { joinedOf, movedMarked, movedPieces, reachOf, spansAtMost, unknownMarked, wholeRun } from './hubsTruth.mjs'
import { countStrip, pathHaplotypes } from './stripTruth.mjs'
import { walkPaths } from './walkPaths.mjs'
import { foldScope } from './zoom.mjs'

// A list of stretches of a walk file's reference, by its sample and sequence
const listed = file =>
  Map.groupBy(
    readFileSync(new URL(file, import.meta.url), 'utf8')
      .split('\n')
      .filter(l => l && !l.startsWith('#'))
      .map(l => l.split('\t')),
    ([sample, sequence]) => `${sample} ${sequence}`,
  )
// The runs of 10 N or more: read off the references' own 2bit files, and off the
// graph where its reference is masked further
const REFERENCE_GAPS = listed('reference-gaps.tsv')
// The copies the graph moved, of a dataset with no hosted list of them
const MOVED_COPIES = listed('moved-copies.tsv')

// The bytes of a dataset's hosted list, or of the file of its name in LISTS
const listBytes = async url => {
  if (process.env.LISTS) return readFileSync(join(process.env.LISTS, url.split('/').at(-1)))
  const answer = await fetch(url)
  return answer.ok ? Buffer.from(await answer.arrayBuffer()) : Promise.reject(new Error(`${url} answers ${answer.status}`))
}

export async function hubs(dir, walksPath) {
  const src = f => import(`${dir}/src/pangenome/${f}.ts`)
  const core = p => import(`${dir}/node_modules/@jbrowse/bandage-core/dist/${p}.js`)
  const gt = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/index.js`)
  const { autoFloor, haplotypeMarks } = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/structuralForms.js`)
  const [walkForms, prose, windows, { namedPlaces }] = await Promise.all(['pangenomeWalkForms', 'pangenomeProse', 'pangenomeWindow', 'pangenomeKnownAlleles'].map(src))
  const file = new gt.WalkFile({ walksPath })
  const page = await hubsPage(dir, walksPath)
  const pathsOver = walkPaths(walksPath)

  // The dataset's hosted list of moved copies, where it has one: read here by
  // moved.mjs, and by the page's own reader from the same bytes. `unread` says
  // why this file refuses it
  const { movedCopiesUrl, knownAlleles = [] } = (await src('pangenomeDataset')).PANGENOME_DATASETS.find(d => d.id === (process.env.HUBS_DATASET ?? 'hprc')) ?? {}
  const bytes = movedCopiesUrl && listBytes(movedCopiesUrl)
  const listOf = async () => {
    const list = await bytes
    const { graph, references, haplotypes } = await file.getHeader()
    const names = await file.getReferenceSequences()
    return { lines: movedLines(list, { graph, reference: references[0], sequences: new Set(names.map(n => n.split('#').at(-1))), haplotypes: new Set(haplotypes) }) }
  }
  const list = movedCopiesUrl && (await listOf().catch(e => ({ unread: e.message })))
  const pageList = movedCopiesUrl && new gt.MovedCopiesFile({ file: { readFile: () => bytes }, walks: file })
  const linesOn = refName => list?.lines?.get(refName.split('#').at(-1)) ?? []

  // Where what a haplotype has is not known over a window, by this file's own
  // reading of the walk file and of the reference: its departure records with
  // contig the graph lacks (`missingBp`, a run of N or not), read off the
  // file's rows apart from gfa-tabix's cut, and the reference's runs of N.
  // unknownMarked sets the departures over either as no call, whatever the
  // reader the page is built on says of them
  const unknownOver = async (refName, start, end) => {
    const names = await file.getReferenceSequences()
    const sequence = names.find(n => n === refName || n.split('#').at(-1) === refName.split('#').at(-1))
    const units = sequence ? (await file.getUnits(sequence)).filter(u => u.kind === 'departures' && u.start <= end && u.end >= start) : []
    const rows = [...new Set((await file.container.read(units)).flat())].map(l => l.split('\t')).filter(c => c[3] === 'departure' && Number(c[7]) > 0)
    const [sample, , contig] = (sequence ?? '').split('#')
    return {
      lacking: Map.groupBy(
        rows.map(c => ({ h: gt.panSNHaplotypeOrSample(c[4]), leave: { pos: Number(c[8]), reversed: c[9] === '-' }, rejoin: { pos: Number(c[11]), reversed: c[12] === '-' } })),
        r => r.h,
      ),
      ...Object.fromEntries(
        Object.entries({ referenceN: REFERENCE_GAPS, moved: MOVED_COPIES }).map(([k, list]) => [k, (list.get(`${sample} ${contig}`) ?? []).map(g => [Number(g[2]), Number(g[3])])]),
      ),
    }
  }
  const unknownOf = (haplotypes, { lacking, referenceN }) => new Map(haplotypes.map(h => [h.haplotype, unknownMarked(h.departures, lacking.get(h.haplotype) ?? [], referenceN)]))
  // whose copy the graph moved at a stretch, read there with the stretch's own
  // length on either side whatever a window shows, which can end between the skip
  // and the copy
  const movedAt = async (refName, [a, b]) => {
    const [from, to] = [Math.max(0, a - (b - a)), b + (b - a)]
    const there = unknownOf(await file.getFormsForRange(refName, from, to), await unknownOver(refName, from, to))
    return new Map([...there].map(([h, departures]) => [h, movedPieces(departures, [a, b])]))
  }
  const marked = async (refName, haplotypes, start, end) => {
    const unknown = await unknownOver(refName, start, end)
    const out = unknownOf(haplotypes, unknown)
    if (list) {
      const lines = linesOn(refName)
      return new Map([...out].map(([h, departures]) => [h, movedUnknown(departures, lines.filter(l => l.haplotypes.has(h)))]))
    }
    for (const [a, b] of unknown.moved.filter(([a, b]) => a - (b - a) < end && b + (b - a) > start)) {
      for (const [h, pieces] of await movedAt(refName, [a, b])) {
        if (out.has(h)) out.set(h, movedMarked(out.get(h), pieces))
      }
    }
    return out
  }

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
    // what the page asks its reader for its strip with, which hubsPage.mjs holds it to
    const stripAsked = { misread: [], named: namedPlaces(knownAlleles, w.refName.split('#').at(-1)) }
    const forms = { ...(await askForms(walkForms.walkFileForms, seen, pageList, region, stripAsked)), stripAsked }
    // the window as the reader answered it, not the page's forms.widened
    const window = read.start === undefined ? (forms.widened ?? { start: w.start, end: w.end }) : { start: read.start, end: read.end }
    const departures = await marked(w.refName, read.haplotypes, window.start, window.end)
    // who gfa-tabix places, as the reader's own structuralForms says of the departures as marked here
    const placing = gt.structuralForms(read.haplotypes.map(h => ({ ...h, departures: departures.get(h.haplotype) })), { window, exclude: ['CHM13'] })
    const reader = { placed: new Set(placing.forms.flatMap(f => f.members)), pastEdge: placing.pastEdge, minCarriers: placing.minCarriers }
    return { forms, window, reader, asked: { start: w.start, end: w.end }, departures, covered: new Map(read.haplotypes.map(h => [h.haplotype, h.covered])), passedTwice: new Map(read.haplotypes.map(h => [h.haplotype, h.passedTwice ?? []])) }
  }

  const forms = async w => {
    if (windows.isUnread(w)) throw new Refused(`the page reads nothing past ${windows.MAX_READ_BP} bp`)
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
            .then(async hs => [{ ...span, departures: await marked(w.refName, hs, span.start, span.end), covered: new Map(hs.map(h => [h.haplotype, h.covered])) }])
            .catch(() => []),
        ),
      )
    ).flat()
    const changing = new Set([...reader.placed].filter(h => haplotypeMarks(departures.get(h) ?? [], { floorBp, window }).length > 0))
    return {
      window,
      reader: { ...reader, marked: changing },
      walkForms: result,
      departures,
      covered,
      passedTwice,
      edges,
      wide: wideRead && (await marked(w.refName, wideRead, Math.max(0, reach.start), reach.end)),
      floorBp,
      asked,
      listUnread: list?.unread,
      listed: linesOn(w.refName),
      haplotypes: result.forms.flatMap(f => f.members),
      leftOutTitle: undefined,
      pastEdgeRow: result.pastEdge ?? [],
      // what the page's strip has to be, counted from each haplotype's path, where it shows one
      countStrip: async () => {
        const { paths } = await pathsOver(w.refName, window.start, window.end)
        const { haplotypes: everybody } = await file.getHeader()
        const own = pathHaplotypes(paths)
        const known = await marked(w.refName, own, window.start, window.end)
        // the haplotypes whose contigs turn round or go back there, as gfa-tabix reads them
        const rest = [...departures.keys()].filter(h => paths.has(h) && !known.has(h))
        return countStrip([...own.map(h => ({ ...h, departures: known.get(h.haplotype) })), ...rest.map(h => ({ haplotype: h, departures: departures.get(h), covered: covered.get(h) }))], window, w.refName, new Set(rest), everybody.filter(h => !h.startsWith('CHM13#')).length)
      },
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

  return { forms, graph, page, foldScope, maxBp: windows.MAX_READ_BP }
}

// a read the page refuses by its own stated limit, which the sweep expects
export class Refused extends Error {}

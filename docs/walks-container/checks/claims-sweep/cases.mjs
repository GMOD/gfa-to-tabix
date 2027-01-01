// cases.mjs <jb2hubs website dir>: hand-built haplotypes the page reads and hubsTruth.mjs holds, each of which
// must be green: a true page the checker once called false, or a false one the page once printed. The page's
// strings are rebuilt from its own modules (pangenomeWalkForms, pangenomePanels, pangenomeProse, pangenomeComplex, pangenomeMapLayout) as
// PangenomeMap.tsx and PangenomeRegionBox.tsx lay them out, the page reading a case as a walk file whose window read
// is `haplotypes` and whose every other read is `wide` (else the same), which the checker takes as its own wider
// read. A case with `figure`, the texts of a graph drawn beside its rows, and the page's `genes` draws that; no other
// draws a graph. A case with `list` reads a hosted list of moved copies too, made here as bgzip writes it;
// those run where the page reads hosted lists. A case with `red` is a false page, red on that check alone. Exits 1 where any case has a red, and prints each red as "  red <check> ...".
import { gzipSync } from 'node:zlib'
import { OWN_LANES, pageTruth } from './hubsTruth.mjs'
import { LAST_BLOCK, askForms, movedLines, movedUnknown } from './moved.mjs'

const dir = process.argv[2]
const src = f => import(`${dir}/src/pangenome/${f}.ts`)
const [wf, panels, prose, { answerParts, tooManyUnplaced }, { placement }] = await Promise.all(['pangenomeWalkForms', 'pangenomePanels', 'pangenomeProse', 'pangenomeComplex', 'pangenomeMapLayout'].map(src))
const gt = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/index.js`)
const { autoFloor, haplotypeMarks } = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/structuralForms.js`)

const change = (refStart, refEnd, altLength) => ({ refStart, refEnd, altLength, invertedBp: 0, repeatedBp: 0 })
const unloaded = (refStart, refEnd, altLength) => ({ ...change(refStart, refEnd, altLength), loaded: false })
const unknown = (refStart, refEnd, altLength) => ({ ...unloaded(refStart, refEnd, altLength), gap: true })
// n haplotypes alike, with the places where their walks stop at a gap as the reader lists them (`gaps`)
const many = (n, prefix, departures = [], covered = [[-100_000, 10_000_000]]) => {
  const gaps = departures.filter(d => d.gap).flatMap(d => [d.refStart, d.refEnd])
  return Array.from({ length: n }, (_, i) => ({ haplotype: `${prefix}${i}#1`, covered, departures, ...(gaps.length > 0 ? { gaps } : {}) }))
}
const look = m => (panels.asMuchReplaced?.(m) ? 'replacement.even' : m.kind === 'replacement' || m.kind === 'net' ? 'replacement' : m.kind)
const STATE_TITLES = { uncalled: 'Unknown here' }

// a list of moved copies as bgzip writes it: rows of the stretch, the copies and the haplotypes that `many` made
const listOf = (rows, graph = 'g') => Buffer.concat([gzipSync(`# graph:Z:${graph} reference:Z:GRCh38\n${rows.map(([stretch, copies, names]) => ['c', ...stretch.split('-'), stretch, copies, names.map(h => h.haplotype).join(' ')].join('\t')).join('\n')}\n`), LAST_BLOCK])

async function strings({ haplotypes: raw, window, wide: rawWide = raw, list, named = false, alone = false, alleles = [], fold = [], links = [], figure, genes = [] }) {
  const header = { graph: 'g', references: ['GRCh38'], haplotypes: raw.map(h => h.haplotype) }
  const walks = {
    getWholeFormsForRange: async () => ({ ...window, whole: false, haplotypes: raw }),
    getFormsForRange: async () => rawWide,
    getHeader: async () => header,
    getReferenceSequences: async () => ['GRCh38#0#c'],
  }
  let listed = []
  let listUnread
  try {
    listed = list ? (movedLines(list, { graph: 'g', reference: 'GRCh38', sequences: new Set(['c']), haplotypes: new Set(header.haplotypes) }).get('c') ?? []) : []
  } catch (e) {
    listUnread = e.message
  }
  const marked = hs => hs.map(h => ({ ...h, departures: movedUnknown(h.departures, listed.filter(l => l.haplotypes.has(h.haplotype))) }))
  const [haplotypes, wide] = [marked(raw), marked(rawWide)]
  const pageList = list && new gt.MovedCopiesFile({ file: { readFile: async () => list }, walks })
  const forms = await askForms(wf.walkFileForms, walks, pageList, { chrom: 'c', ...window }).catch(e => (listUnread ? undefined : Promise.reject(e)))
  if (!forms) return { strings: [] }
  const structural = panels.structuralPanel(forms, { windowBp: window.end - window.start, alleles })
  // `named`: opened by the name of a locus with lanes of its own, where the page reads no walks and lists nothing
  // `alone`: and where those lanes are all it shows, with no message
  const complex = named || alone || tooManyUnplaced(forms.aligned, structural?.rows ?? forms.forms)
  const panel = complex ? undefined : structural
  const out = []
  const say = (place, text, at) => text && out.push({ place, text: String(text), raw: String(text), ...(at ? { at } : {}) })
  // where the map draws a mark, in percent of its track
  const drawnAt = m => {
    const { left, width } = placement(m, { chrom: 'c', ...window })
    return { left: 100 * left, width: 100 * width }
  }
  // rows with no graph asked for, as where a window has no launch, but where the case has a figure
  const note = alone ? undefined : answerParts({ unplaced: complex, asked: !panel || !!figure, pending: false }).note
  if (note) for (const sentence of note.split(/(?<=\.) (?=[A-Z0-9])/)) say('p.ui-note', sentence)
  if (panel) {
    for (const [i, row] of panel.rows.entries()) {
      const label = row.label || prose.referenceRowLabel(panel, 'GRCh38')
      say('span.ui-lane-name@title', [label, ...(row.haplotype ? [`${row.haplotype} among them`] : [])].join(', '))
      say('span.ui-lane-name', prose.groupName(i, row.cited))
      row.marks.forEach((m, i) => say(`span.ui-mark.${look(m)}@title`, STATE_TITLES[m.kind] ?? row.titles[i], drawnAt(m)))
    }
    if (panel.rows.some(r => r.marks.some(m => look(m) === 'replacement.even'))) say('li', 'about the same length here, sequence not compared')
  }
  for (const [place, text] of fold) say(place, text)
  for (const text of figure ?? []) say('svg text', text)
  // the card the page tells for each allele its window holds (allele-told),
  // by the sentence that names it, as the page prints the name
  for (const a of alleles) say('p.ui-allele', `${a.name}.`)
  const shown = { links, lanesAlone: alone, rows: (panel?.rows ?? []).map(r => ({ label: r.label, members: r.members, marks: r.marks.map(k => ({ kind: k.kind, start: k.start, end: k.end, state: k.state })) })), alleles, genes: genes.map(symbol => ({ symbol, ...window })), ...(figure ? { fold: { refused: false, nodes: 4, branches: true } } : {}) }
  const placing = gt.structuralForms(haplotypes, { window, exclude: ['CHM13'] })
  const floorBp = autoFloor(window.end - window.start)
  const placedSet = new Set(placing.forms.flatMap(f => f.members))
  const read = {
    window,
    asked: window,
    floorBp,
    listed,
    listUnread,
    walkForms: forms,
    reader: { placed: placedSet, pastEdge: placing.pastEdge, minCarriers: placing.minCarriers, marked: new Set([...placedSet].filter(h => haplotypeMarks(haplotypes.find(x => x.haplotype === h).departures, { floorBp, window }).length > 0)) },
    departures: new Map(haplotypes.map(h => [h.haplotype, h.departures])),
    covered: new Map(haplotypes.map(h => [h.haplotype, h.covered])),
    passedTwice: new Map(haplotypes.map(h => [h.haplotype, h.passedTwice ?? []])),
    wide: new Map(wide.map(h => [h.haplotype, h.departures])),
    edges: [{ start: -Infinity, end: Infinity, departures: new Map(wide.map(h => [h.haplotype, h.departures])), covered: new Map(wide.map(h => [h.haplotype, h.covered])) }],
  }
  return { strings: out, read, shown, panel }
}

// an allele like GSTM1's: an 18 kb deletion, and an 18 kb insertion of a copy at its end
const NULL = { id: 'null', name: 'X deletion', chrom: 'c', start: 30_000, end: 48_445, about: '', inPanel: '', drawn: [], told: [{ gain: false, bp: 18_445, label: 'the deletion', without: 'the deletion without a copy beside it' }, { gain: true, bp: 18_447, label: 'an insertion of a copy beside it', at: 48_505 }], citations: [] }
const NEAR = [[9000, 61_000]]
const WIDE = [[7490, 37_590]]
const EDGE_DELETION = change(8540, 36_540, 0)
const AROUND = [[9000, 61_000]]
const ALL = { start: 10_000, end: 60_000 }
const FAR_ALLELE = { ...NULL, start: 130_000, end: 148_445, drawn: [{ gain: false, bp: 18_445, label: 'X deletion' }], told: [] }

const OWN_FOLD = [['summary', OWN_LANES], ['p.ui-hint', 'Not every match is drawn.']]
const OWN_LINK = { text: 'Multiway synteny ↗', href: 'https://x/?session=spec-{"track":"hprc_amy1_ribbons"}' }
const WALK_LINK = { text: 'Multiway synteny ↗', href: 'https://x/?session=spec-{"track":"hprc_v2_1_walk_lanes"}' }

// a tandem copy: a point after which the haplotype walks 5 kb again
const TANDEM = { ...change(45_000, 45_000, 5000), repeatedBp: 5000, copied: [40_000, 45_000] }

// 5 kb that the graph has 40 haplotypes skip, with 5 kb of their own 1 kb on: 20 of them have those 5 kb, and 20 lack them
// and have others. And 5 kb that all have and the graph took out of line with the reference, among them 5 with no other change
const SKIP = [change(20_000, 25_000, 0), change(26_000, 26_000, 5000)]
const [HAVE, LACK] = ['HAVE', 'LACK'].map(name => many(20, name, SKIP))
const SKIPPING = { window: { start: 0, end: 100_000 }, haplotypes: [...many(300, 'REF'), ...HAVE, ...LACK] }
const [ONE, OTHER, BARE] = [[120, 'ONE', [change(6000, 6300, 0)]], [75, 'OTHER', [change(15_000, 15_400, 0)]], [5, 'BARE', []]].map(([n, name, more]) => many(n, name, [change(10_000, 10_000, 5000), ...more]))
const LISTED = [
  { name: 'a skip and a copy of haplotypes that the list names, and of others', ...SKIPPING, list: listOf([['20000-25000', '26000-26000', HAVE]]), says: 'skips 5 kb, adds 5 kb' },
  // the haplotypes named have 3 kb more where no copy stands, a gain, and every other one 40 bp where one does, too short
  // to be it
  { name: 'gains of haplotypes that the list names, beside their copy', window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(20, 'CUT', [change(40_000, 42_000, 0)]), ...HAVE.map((h, i) => ({ ...h, departures: [...SKIP, ...(i % 2 ? [change(40_050, 40_050, 40)] : []), change(60_000, 60_000, 3000)] }))], list: listOf([['20000-25000', '26000-26000 40000-40100', HAVE]]), says: 'adds 3 kb' },
  { name: 'a stretch a base too narrow for the skip, with a small one inside', window: { start: 0, end: 100_000 }, haplotypes: [...many(300, 'REF'), ...HAVE.map(h => ({ ...h, departures: [...SKIP, change(28_000, 28_040, 0)] }))], list: listOf([['20001-30000', '26000-26000', HAVE]]), red: 'list-holds' },
  // named for the 5 kb, and lacking 10 kb that reach into the same stretch, which is as wide as others' skips
  { name: 'a loss that reaches into a stretch which another skip is named for', window: { start: 0, end: 100_000 }, haplotypes: [...many(300, 'REF'), ...HAVE.map(h => ({ ...h, departures: [...SKIP, change(35_000, 45_000, 0)] }))], list: listOf([['20000-40000', '26000-26000', HAVE]]), says: 'skips 10 kb' },
  { name: 'a line that names one who skips nothing in this read', ...SKIPPING, list: listOf([['20000-25000', '26000-26000', [...HAVE, ...many(1, 'REF')]]]), says: 'skips 5 kb, adds 5 kb' },
  { name: 'a list made for another graph', ...SKIPPING, list: listOf([['20000-25000', '26000-26000', HAVE]], 'other') },
  // the list takes in each base that differs inside a stretch: of one where others have a change nothing is said
  { name: 'a single base that differs inside a listed stretch, where others have a change', window: { start: 0, end: 100_000 }, haplotypes: [...many(250, 'REF'), ...many(20, 'DEL', [change(28_000, 29_900, 0)]), ...many(20, 'SITE', [change(60_000, 62_000, 0)]), ...HAVE.map(h => ({ ...h, departures: [...SKIP, change(29_000, 29_001, 1)] }))], list: listOf([['20000-30000', '26000-26000', HAVE]]), says: 'unknown at 0.02 and 0.03 Mb' },
  { name: 'a copy that all have, some with no other change', window: { start: 5000, end: 25_000 }, haplotypes: [...ONE, ...OTHER, ...BARE], list: listOf([['1000-2000', '10000-10000', [...ONE, ...OTHER, ...BARE]]]), says: 'skips ~300 bp' },
]
const CASES = [
  // 5 bp skipped across the start, the second read also holding 300 bp added and joined to the 2 kb skipped after
  // them: the page took that larger run, of the other size class, for the 5 bp one and stated the 2 kb twice
  { name: 'a small run across the edge spanned by a large one in the second read', window: ALL, haplotypes: [...many(100, 'REF', [], NEAR), ...many(30, 'X', [change(9998, 10_003, 0), change(10_020, 12_020, 0)], [[9998, 61_000]])], wide: [...many(100, 'REF', [], AROUND), ...many(30, 'X', [change(9980, 9980, 300), change(9998, 10_003, 0), change(10_020, 12_020, 0)], AROUND)], says: 'skips 2 kb' },
  // its mirror: 5 kb replacing 15 bp across the start, small indels 40 bp apart either side of it
  { name: 'a large run across the edge spanned by a small one in the second read', window: ALL, haplotypes: [...many(100, 'REF', [], NEAR), ...many(30, 'INS', [change(9990, 10_005, 5000), change(10_020, 10_025, 0)], [[9990, 61_000]])], wide: [...many(100, 'REF', [], AROUND), ...many(30, 'INS', [change(9975, 9980, 0), change(9990, 10_005, 5000), change(10_020, 10_025, 0)], AROUND)], says: '15 bp replaced by 5 kb, starting before this window' },
  // 700 bp skipped across the start, under the floor, that the second read joins to 770 bp more 30 bp out: the
  // checker held the floor to the window's run and called this true row false
  { name: 'a run across the edge reaching the floor as the second read joins it', window: ALL, haplotypes: [...many(100, 'REF', [], NEAR), ...many(30, 'G', [change(9500, 10_200, 0)], [[9500, 61_000]])], wide: [...many(100, 'REF', [], [[8000, 61_000]]), ...many(30, 'G', [change(8700, 9470, 0), change(9500, 10_200, 0)], [[8000, 61_000]])], says: 'skips 1.5 kb, starting before this window' },
  // the second read joins a piece 30 bp out that its walk does not run 50 bp past: not read whole
  { name: 'a run the second read joins on past what its walk covers', window: ALL, haplotypes: [...many(300, 'REF', [], NEAR), ...many(30, 'PAST', [EDGE_DELETION], NEAR)], wide: [...many(300, 'REF', [], WIDE), ...many(30, 'PAST', [change(8000, 8510, 0), EDGE_DELETION], [[8000, 37_590]])], },
  // GSTM1 at chr1:109.69 Mb: a deletion and the copy beside it, joined and netting under the floor, read "18 kb replaced
  // by 18 kb, starting before this window" where the allele's own window reads them as two, and the card dropped them
  { name: 'a run past the edge netting under the floor, read as its parts', window: { start: 40_000, end: 100_000 }, haplotypes: [...many(150, 'REF'), ...many(30, 'NULL', [change(30_000, 48_445, 0)]), ...many(20, 'COPY', [change(30_000, 48_445, 0), change(48_505, 48_505, 18_447)])], alleles: [NULL], says: 'skips 18 kb, starting before this window' },
  // chr7:73.08 Mb: a skip of 28 kb starting 1.5 kb before the window, past what the window's read reaches, put 386 of
  // 462 among those not read whole; a second read over it holds it whole, and sizes it as it joins there
  { name: 'a skip of 28 kb starting before the window, read whole by a second read, 20 joined to 1 kb more there', window: { start: 10_000, end: 60_000 }, haplotypes: [...many(100, 'REF', [], NEAR), ...many(30, 'PAST', [EDGE_DELETION], NEAR), ...many(20, 'MORE', [EDGE_DELETION], NEAR)], wide: [...many(100, 'REF', [], WIDE), ...many(30, 'PAST', [EDGE_DELETION], WIDE), ...many(20, 'MORE', [change(7600, 8520, 0), EDGE_DELETION], WIDE)], says: 'skips 29 kb, starting before this window' },
  // the page once dropped every row here for a name the ruler could not tell apart, and called the rest GRCh38's
  { name: '200 bp added at two places 300 bp apart', window: { start: 0, end: 20_000 }, haplotypes: [...many(80, 'REF'), ...many(40, 'A', [change(5000, 5000, 200)]), ...many(40, 'B', [change(5300, 5300, 200)]), ...many(1, 'S', [change(9000, 9300, 0)])], says: 'adds ~200 bp at 0.0053 Mb' },
  // a stretch replaced by one as long, 1.2 kb for 1.2 kb: the page once listed none, and named a row of them "No
  // change of 1 kb or more"
  { name: 'a stretch replaced by one as long', window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(6, 'SWAP', [change(5000, 6200, 1200)]), ...many(5, 'SHORT', [change(7000, 7900, 900)]), ...many(20, 'DEL', [change(20_000, 22_000, 0)])], says: '1.2 kb replaced by 1.2 kb' },
  // a skip and added sequence under 50 bp apart are one run, one change of its summed sides
  { name: 'a skip and a like copy 20 bp past it as one change', window: { start: 0, end: 100_000 }, haplotypes: [...many(150, 'REF'), ...many(30, 'NULL', [change(30_000, 48_445, 0)]), ...many(20, 'COPY', [change(30_000, 48_445, 0), change(48_465, 48_465, 18_447)])], alleles: [NULL], says: '18 kb replaced by 18 kb' },
  { name: 'a joined run across the window\'s start, written with its edge', window: { start: 40_000, end: 100_000 }, haplotypes: [...many(150, 'REF'), ...many(30, 'NULL', [change(30_000, 48_445, 0)]), ...many(20, 'COPY', [change(30_000, 48_445, 0), change(48_465, 48_465, 18_447)])], alleles: [NULL], says: '18 kb replaced by 18 kb, starting before this window' },
  // GSTM1's departures read in three windows: its own, one whose end cuts the deletion (chr1:109,550,001-109,695,000)
  // and one starting past it (chr1:109,702,366-109,850,000); the 82's deletion and copy are one change in each. Past
  // it the 30 deleting it alone end 9 bp short of the window, in the 1 kb the graph is cut past its start, so they are
  // in no row, and with 30 of 206 so the window's changes are not listed
  ...[{ start: 0, end: 100_000 }, { start: 0, end: 40_000 }, { start: 48_454, end: 150_000 }].map((window, k) => ({
    name: `GSTM1's departures in its ${['own window', 'window ending in the deletion', 'window starting past the deletion'][k]}`,
    window,
    haplotypes: [...many(150, 'REF'), ...many(30, 'NULL', [change(30_000, 48_445, 0)]), ...many(20, 'COPY', [change(30_000, 48_445, 0), change(48_465, 48_465, 18_447)]), ...many(6, 'ONLY', [change(48_465, 48_465, 18_447)])],
    alleles: [NULL],
    says: ['18 kb replaced by 18 kb', '18 kb replaced by 18 kb, ending after this window', 'Changes here are not listed.'][k],
  })),
  // in the 1 kb the graph is cut past the window's end, 5 insert 1.2 kb, which the graph draws on their thread, and 5
  // insert 214 bp, which it folds into the reference, as do 14 of 25 dogs past FGF4's window: the 1.2 kb are in no
  // row, the 214 bp in the reference's
  { name: 'changes past the window in the 1 kb the graph is cut past it', window: { start: 10_000, end: 30_000 }, haplotypes: [...many(100, 'REF'), ...many(20, 'DEL', [change(15_000, 17_000, 0)]), ...many(5, 'NEAR', [change(30_726, 30_726, 214)]), ...many(5, 'FAR', [change(30_500, 30_500, 1200)])], says: 'No change of 50 bp or more' },
  // one name over a skip with its copy beside it and over one replacement of the same sizes
  { name: 'joined runs and single replacements under one name', window: { start: 0, end: 100_000 }, haplotypes: [...many(150, 'REF'), ...many(20, 'PAIR', [change(30_000, 48_445, 0), change(48_465, 48_465, 18_447)]), ...many(10, 'ONE', [change(30_000, 48_445, 18_447)])], says: '18,445 bp replaced by 18,447 bp' },
  // two tandem copies, each skipped by some, the stretches overlapping by 2 kb: once one row and one mark
  { name: 'skips of two overlapping tandem copies', window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(30, 'FIRST', [change(1000, 20_000, 0)]), ...many(20, 'SECOND', [change(18_000, 37_000, 0)]), ...many(10, 'NEAR', [change(1030, 20_040, 0)])], says: 'skips 19 kb at 0.02 Mb' },
  // one skip whose start jitters by 190 bp between assemblies, as chr7:73.05 Mb's 28 kb in a segmental duplication:
  // once two rows told apart by their starts
  { name: 'one skip with jittering breakpoints', window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(30, 'HERE', [change(1000, 20_000, 0)]), ...many(20, 'JITTER', [change(1190, 20_190, 0)])], says: 'skips 19 kb' },
  // ten rows besides the reference's, few enough to draw them all: PGA's ten once drew 7
  { name: 'ten rows, all drawn', window: { start: 0, end: 20_000 }, haplotypes: [...many(100, 'REF'), ...Array.from({ length: 10 }, (_, k) => many(5 + k, `R${k}_`, [change(1000 + 1500 * k, 1000 + 1500 * k, 1000)])).flat()], says: 'adds 1 kb at 0.001 Mb' },
  // two that the ruler cannot tell apart, named by their first bases to one figure more
  { name: 'two skips of ~300 bp 50 bp apart', window: { start: 0, end: 20_000 }, haplotypes: [...many(80, 'REF'), ...many(40, 'A', [change(5000, 5300, 0)]), ...many(40, 'B', [change(5350, 5650, 0)])], says: 'skips ~300 bp at 0.0050 Mb' },
  // 600 bp, under the floor: in the first row, no row of their own
  { name: 'a skip under the floor beside one over it', window: { start: 10_000, end: 110_000 }, haplotypes: [...many(100, 'REF'), ...many(20, 'DEL', [change(50_000, 52_000, 0)]), ...many(10, 'MID', [change(30_000, 30_600, 0)])], says: 'No change of 1 kb or more' },
  // nobody is without a change, so no row says so: the page drew that one first with nobody in it
  { name: 'every haplotype with a change', window: { start: 0, end: 100_000 }, haplotypes: [...many(60, 'DEL', [change(50_000, 52_000, 0)]), ...many(30, 'INS', [change(20_000, 20_000, 3000)])], says: 'skips 2 kb' },
  // rice qSW5's "no deletion": the checker took an allele's name apart at the comma it holds, and called it false
  { name: 'a row named by an allele whose name holds a comma', window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(30, 'NULL', [change(30_000, 48_445, 0)]), ...many(20, 'BOTH', [change(30_000, 48_445, 0), change(80_000, 82_000, 0)])], alleles: [{ ...NULL, drawn: [{ gain: false, bp: 18_445, label: 'X, no copy' }], told: [] }], says: 'X, no copy, skips 2 kb' },
  // chr16:14.93 Mb: 64 haplotypes walk the window twice, a copy 115 kb or more long, and the checker read the one
  // covered span of each as a call at every place, so the page's rows of them were "no list"
  { name: 'a stretch passed twice over a place others change', window: { start: 0, end: 20_000 }, haplotypes: [...many(100, 'REF'), ...many(30, 'INS', [change(5000, 5000, 200)]), ...many(30, 'FIRST', [change(1000, 1000, 300)]), ...many(20, 'TWICE').map(h => ({ ...h, passedTwice: [[4000, 30_000]] }))], says: 'unknown at' },
  // chr1:108.38 Mb: the 14 kb that HG00280#1 adds lie in a stretch it has no call over; the page sets it apart for
  // the place it has no call at, and the checker held that count to those with no change at all
  { name: 'a change at a place its haplotype has no call over', window: { start: 0, end: 100_000 }, haplotypes: [...many(460, 'REF'), ...many(1, 'DEL', [change(20_000, 22_880, 0)]), ...many(1, 'REPL', [change(30_000, 31_500, 1400)]), ...many(3, 'GAP', [change(50_000, 50_000, 14_000)], [[-100_000, 40_000], [60_000, 10_000_000]])] },
  // chr1:108.38 Mb: a departure over contig the read did not load (gfa-tabix 14.2.0's `loaded: false`) states no
  // change, so its haplotypes are not read whole; the checker once wrote its summed sides as a change
  { name: 'a departure over contig the read did not load', window: { start: 0, end: 100_000 }, haplotypes: [...many(250, 'REF'), ...many(20, 'DEL', [change(50_000, 52_000, 0)]), ...many(10, 'HOLE', [unloaded(20_000, 25_000, 3000)])], says: 'skips 2 kb' },
  // chr2:88.81 Mb: 10 kb of contig that the graph lacks is no change, whatever its length, and its haplotypes have no
  // call where others skip those 10 kb; the page once said "10 kb replaced by 10 kb" of 339
  { name: 'contig the graph lacks beside skips of the same stretch', window: { start: 0, end: 100_000 }, haplotypes: [...many(250, 'REF'), ...many(20, 'DEL', [change(20_000, 30_000, 0), change(50_000, 52_000, 0)]), ...many(10, 'LEFT', [unknown(20_000, 30_000, 10_000), change(50_000, 52_000, 0)])], says: 'skips 10 kb, skips 2 kb' },
  // a stretch without a call, of the floor or more, is in its haplotype's list whoever else changes there: beside a
  // change of its own, and alone, across a gap or past where the contig ends
  { name: 'stretches without a call where nobody has a change', window: { start: 0, end: 100_000 }, haplotypes: [...many(250, 'REF'), ...many(20, 'DEL', [change(50_000, 52_000, 0)]), ...many(12, 'BOTH', [unknown(20_000, 25_000, 0), change(50_000, 52_000, 0)]), ...many(10, 'GAP', [unknown(20_000, 25_000, 9000)]), ...many(8, 'ENDS', [], [[-100_000, 80_000]])], says: 'unknown at 0.08 Mb' },
  // two that start and end within the floor of each other lie at one spot, from the first start to the last end; one
  // that starts further on lies at its own, as one more figure than the ruler's tells, and one from there to further on is
  // told from it to the bp
  { name: 'stretches without a call that start or end apart', window: { start: 0, end: 100_000 }, haplotypes: [...many(250, 'REF'), ...many(12, 'ONE', [unknown(20_000, 25_000, 0)]), ...many(10, 'NEAR', [unknown(20_900, 25_800, 0)]), ...many(8, 'FAR', [unknown(22_500, 25_000, 0)]), ...many(6, 'LONG', [unknown(22_500, 28_000, 0)])], says: 'unknown at 22,501–28,000' },
  // one of the floor or more of which the window holds less, and one that is over the floor by what the haplotype has
  { name: 'a stretch without a call cut by the window, and one with more of its own', window: { start: 10_000, end: 60_000 }, haplotypes: [...many(250, 'REF'), ...many(12, 'CUT', [unknown(8700, 10_300, 0)]), ...many(10, 'OWN', [unknown(30_000, 30_200, 5000)]), ...many(8, 'SHORT', [unknown(40_000, 40_900, 900)])], says: 'unknown at 0.03 Mb' },
  // under the floor it is in the list at a place where others change, by itself: the place's other bases have a call
  { name: 'a stretch without a call under the floor where others have a change', window: { start: 0, end: 100_000 }, haplotypes: [...many(250, 'REF'), ...many(20, 'DEL', [change(50_000, 52_000, 0)]), ...many(12, 'HOLE', [change(70_000, 73_000, 0)], [[-100_000, 50_500], [50_900, 10_000_000]])], says: 'skips 3 kb' },
  // as at KIR: others' changes make one place of 80 kb, and 12 haplotypes have no call over 15 kb of it and skip the 15 kb
  // before them. They have a call over the other 65 kb, skip and all
  { name: "a stretch without a call and a change of its own in others' wide place", window: { start: 0, end: 100_000 }, haplotypes: [...many(250, 'REF'), ...many(20, 'WIDE', [change(10_000, 90_000, 0)]), ...many(20, 'DEL', [change(95_000, 97_000, 0)]), ...many(12, 'KIR', [change(20_000, 34_700, 0), unknown(34_715, 49_500, 0)])], says: 'skips 15 kb' },
  // 60 bp that some skip inside 30 kb that others walk twice: these have no call over the 60 bp
  { name: 'a small change of others inside a stretch walked twice', window: { start: 0, end: 20_000 }, haplotypes: [...many(100, 'REF'), ...many(30, 'SMALL', [change(5000, 5060, 0)]), ...many(30, 'FIRST', [change(1000, 1000, 300)]), ...many(20, 'TWICE').map(h => ({ ...h, passedTwice: [[2000, 32_000]] }))], says: 'unknown at' },
  // 5 kb walked twice inside others' place of 80 kb. Those who only add the copy have a call over all of the place. Those
  // with a gap there too have none, and nothing says which pass of the 5 kb to compare
  { name: 'a tandem copy in a place with a call, and in one without', window: { start: 0, end: 100_000 }, haplotypes: [...many(250, 'REF'), ...many(20, 'WIDE', [change(10_000, 90_000, 0)]), ...many(20, 'DEL', [change(95_000, 97_000, 0)]), ...many(12, 'COPY', [TANDEM]).map(h => ({ ...h, passedTwice: [TANDEM.copied] })), ...many(10, 'GAP', [TANDEM, unknown(60_000, 62_000, 0)]).map(h => ({ ...h, passedTwice: [TANDEM.copied] }))], says: 'adds 5 kb' },
  // one contig ends where the next starts, inside a place that others change: no call crosses the point
  { name: "two contigs that meet inside others' place", window: { start: 0, end: 100_000 }, haplotypes: [...many(250, 'REF'), ...many(20, 'DEL', [change(50_000, 60_000, 0)]), ...many(20, 'SITE', [change(80_000, 82_000, 0)]), ...many(12, 'MEET', [], [[-100_000, 55_000], [55_000, 10_000_000]])], says: 'unknown at 0.06 Mb' },
  // a second contig starts inside what the first skips, so both reach the rest of the skip: it is in no list, and all of it
  // is grey
  { name: 'a change that a stretch without a call overlaps', window: { start: 0, end: 100_000 }, haplotypes: [...many(250, 'REF'), ...many(20, 'DEL', [change(70_000, 72_000, 0)]), ...many(12, 'BOTH', [change(20_000, 30_000, 0)], [[-100_000, 25_000], [40_000, 10_000_000]])], says: 'unknown at 0.02 Mb' },
  // a form with an inversion has its row, named by the stretch it turns
  { name: 'an inversion beside a skip', window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(20, 'DEL', [change(50_000, 52_000, 0)]), ...many(20, 'INV', [{ ...change(20_000, 23_000, 3000), invertedBp: 3000 }])], says: '3 kb inversion' },
  { name: "a locus' own lanes, where its walks would give rows", window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(20, 'DEL', [change(50_000, 52_000, 0)])], named: true, fold: OWN_FOLD, links: [OWN_LINK], says: 'Changes here are not listed.' },
  // as at AMY1 since 1 January 2027: the lanes are the page. A sentence of theirs that no one has listed fails there too,
  // and so does the message
  ...[
    { name: "a locus' own lanes alone", says: 'Not every match is drawn.' },
    { name: "an unlisted sentence of a locus' own lanes alone", fold: [...OWN_FOLD, ['p.ui-hint', 'Blue marks an inversion.']], red: 'complex-alone' },
    { name: "a map's mark beside a locus' own lanes alone", fold: [...OWN_FOLD, ['span.ui-mark.deletion@title', 'skips 2 kb']], red: 'complex-rows' },
  ].map(c => ({ window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(20, 'DEL', [change(50_000, 52_000, 0)])], alone: true, fold: OWN_FOLD, ...c })),
  // genes whose places are one, each named in one label (bandage-core 43): fly's CG13175, CG33964 and SmF beside Cyp6g1, at
  // chr2R:12.18 Mb, where the key counted nine and the checker took the label for no gene and counted six. A symbol holds
  // a comma, a space or parentheses of its own. Then a label naming a gene that the page has not, and counts one off
  ...[
    { name: 'three genes in one label', figure: ['CG1, CG2, SmF', 'Cyp1', '4 of 5 genes named'] },
    { name: 'symbols that hold a comma, a space and parentheses in one label', figure: ['CG1, l(2)a, b, Su(var)3-9, x y', 'SmF', 'Cyp1', '5 of 7 genes named'], genes: ['CG1', 'l(2)a, b', 'Su(var)3-9, x', 'Su(var)3-9, x y', 'SmF', 'Cyp1', 'CG2'], says: 'l(2)a, b' },
    { name: 'two genes in one label and two piled under another', figure: ['CG1, CG2', 'Cyp1 (partly in view) +2', '5 of 6 genes named'], genes: ['CG1', 'CG2', 'SmF', 'Cyp1', 'Cyp2', 'Cyp3'] },
    { name: 'a label that names a gene the page has not', figure: ['CG1, CG9, SmF', 'Cyp1'], red: 'gene-named' },
    { name: 'a label that names a gene the page has not, last', figure: ['CG1, CG2, SmFx', 'Cyp1'], red: 'gene-named' },
    { name: 'a count one under the names of its labels', figure: ['CG1, CG2, SmF', 'Cyp1', '3 of 5 genes named'], red: 'gene-named' },
    { name: 'a count one over the names of its labels', figure: ['CG1, CG2', 'Cyp1', '4 of 5 genes named'], red: 'gene-named' },
    { name: 'a count that takes a label of three for one', figure: ['CG1, CG2, SmF', 'Cyp1', '2 of 5 genes named'], red: 'gene-named' },
  ].map(c => ({ window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(20, 'DEL', [change(50_000, 52_000, 0)])], genes: ['CG1', 'CG2', 'SmF', 'Cyp1', 'Cyp2'], ...c })),
  // a window whose changes the page does not list, here 30 haplotypes with a change each alone has, and lanes of its
  // own, as at AMY1: those lanes and their link stand beside the message; a link to any other lanes, or a sentence of theirs no one has listed, fails
  ...[
    { name: "a locus' own lanes beside the message", links: [OWN_LINK] },
    { name: "the walk lanes' link beside the message", links: [WALK_LINK], fold: [], red: 'complex-link' },
    { name: "the walk lanes' link beside a locus' own lanes", links: [WALK_LINK], red: 'complex-link' },
    { name: "an unlisted sentence beside a locus' own lanes", links: [OWN_LINK], fold: [...OWN_FOLD, ['p.ui-hint', 'Blue marks an inversion.']], red: 'complex-alone' },
  ].map(c => ({ window: { start: 0, end: 20_000 }, haplotypes: [...many(100, 'REF'), ...Array.from({ length: 30 }, (_, k) => many(1, `ALONE${k}_`, [change(500 + 600 * k, 500 + 600 * k, 1000)])).flat()], fold: OWN_FOLD, says: 'Changes here are not listed.', ...c })),
]
let reds = 0
const hosted = wf.walkFileForms.length > 4
for (const c of [...CASES, ...(hosted ? LISTED : [])]) {
  const { strings: said, read, shown } = await strings(c)
  const held = read ? pageTruth(said, read, shown) : []
  const differing = held.filter(h => h.verdict !== 'same')
  // a case with `red` must fail that check and no other
  const red = c.red === undefined ? differing : differing.length > 0 && differing.every(h => h.c.part === c.red) ? [] : [...differing, { c: { part: 'case', text: c.name }, there: `expected only ${c.red} red` }]
  const found = c.says === undefined || said.some(s => s.text.includes(c.says))
  console.log(`case ${c.name}: ${held.length} verdicts, ${red.length} red${found ? '' : `, never says "${c.says}"`}`)
  for (const r of red) console.log(`  red ${r.c.part} ${JSON.stringify(r.c.text).slice(0, 120)} :: ${JSON.stringify(r.there).slice(0, 200)}`)
  reds += red.length + (found ? 0 : 1)
}
// lists that nobody may go by: this check refuses each, and so does the page's reader
if (hosted) {
  const text = '# graph:Z:g reference:Z:GRCh38\nc\t10\t30\t10-20\t30-30\tA#1 B#1\n'
  const zipped = (from, to) => Buffer.concat([gzipSync(text.replace(from, to)), LAST_BLOCK])
  const header = { graph: 'g', references: ['GRCh38'], haplotypes: ['A#1', 'B#1'] }
  const walks = { getHeader: async () => header, getReferenceSequences: async () => ['GRCh38#0#c'] }
  const LISTS = [
    ['whole and of this graph', zipped('', ''), true],
    ['of another graph', zipped('Z:g', 'Z:h')],
    ['on another reference', zipped('Z:GRCh38', 'Z:CHM13')],
    ['with no header', zipped(/^#.*\n/, '')],
    ['on a sequence the walk file lacks', zipped('\nc\t', '\nd\t')],
    ['of a haplotype the walk file lacks', zipped('B#1', 'C#1')],
    ['of no haplotype', zipped('A#1 B#1', '')],
    ['with a stretch that ends where it starts', zipped('10-20', '10-10')],
    ['with a copy that ends before it starts', zipped('30-30', '30-29')],
    ['with a column missing', zipped('\t30-30', '')],
    ['with a column too many', zipped('B#1', 'B#1\tx')],
    ['ending within a line', zipped(/\n$/, '')],
    ['without its last block', gzipSync(text)],
    ['cut within a block', zipped('', '').subarray(0, 40)],
  ]
  for (const [what, bytes, good] of LISTS) {
    const own = async () => movedLines(bytes, { graph: 'g', reference: 'GRCh38', sequences: new Set(['c']), haplotypes: new Set(header.haplotypes) })
    const pages = async () => new gt.MovedCopiesFile({ file: { readFile: async () => bytes }, walks }).getMovedCopies('c')
    const [ownReads, pageReads] = await Promise.all([own, pages].map(f => f().then(() => true, () => false)))
    const wrong = [ownReads !== !!good && 'this check', pageReads !== !!good && "the page's reader"].filter(Boolean)
    console.log(`case a list ${what}: ${good ? 'read' : 'refused'}${wrong.length > 0 ? `, not by ${wrong.join(' and ')}` : ''}`)
    if (wrong.length > 0) console.log(`  red list-refused ${what} :: ${wrong.join(' and ')}`)
    reds += wrong.length
  }
}
process.exit(reds > 0 ? 1 : 0)

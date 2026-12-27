// cases.mjs <jb2hubs website dir>: hand-built haplotypes the page reads and hubsTruth.mjs holds, each of which
// must be green: a true page the checker once called false, or a false one the page once printed. The page's
// strings are rebuilt from its own modules (pangenomeWalkForms, pangenomePanels, pangenomeProse, pangenomeComplex) as
// PangenomeMap.tsx and PangenomeRegionBox.tsx lay them out, the page reading a case as a walk file whose window read
// is `haplotypes` and whose every other read is `wide` (else the same), which the checker takes as its own wider
// read; no case draws a graph. A case with `list` reads a hosted list of moved copies too, made here as bgzip writes it;
// those run where the page reads hosted lists. A case with `red` is a false page, red on that check alone. Exits 1 where any case has a red, and prints each red as "  red <check> ...".
import { gzipSync } from 'node:zlib'
import { OWN_LANES, pageTruth } from './hubsTruth.mjs'
import { LAST_BLOCK, askForms, movedLines, movedUnknown } from './moved.mjs'

const dir = process.argv[2]
const src = f => import(`${dir}/src/pangenome/${f}.ts`)
const [wf, panels, prose, { answerParts, tooManyUnplaced }] = await Promise.all(['pangenomeWalkForms', 'pangenomePanels', 'pangenomeProse', 'pangenomeComplex'].map(src))
const gt = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/index.js`)
const { autoFloor, haplotypeMarks } = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/structuralForms.js`)

const change = (refStart, refEnd, altLength) => ({ refStart, refEnd, altLength, invertedBp: 0, repeatedBp: 0 })
const unloaded = (refStart, refEnd, altLength) => ({ ...change(refStart, refEnd, altLength), loaded: false })
const unknown = (refStart, refEnd, altLength) => ({ ...unloaded(refStart, refEnd, altLength), gap: true })
const many = (n, prefix, departures = [], covered = [[-100_000, 10_000_000]]) => Array.from({ length: n }, (_, i) => ({ haplotype: `${prefix}${i}#1`, covered, departures }))
const look = m => (panels.asMuchReplaced?.(m) ? 'replacement.even' : m.kind === 'replacement' || m.kind === 'net' ? 'replacement' : m.kind)
const STATE_TITLES = { uncalled: 'No call here' }

// a list of moved copies as bgzip writes it: rows of the stretch, the copies and the haplotypes that `many` made
const listOf = (rows, graph = 'g') => Buffer.concat([gzipSync(`# graph:Z:${graph} reference:Z:GRCh38\n${rows.map(([stretch, copies, names]) => ['c', ...stretch.split('-'), stretch, copies, names.map(h => h.haplotype).join(' ')].join('\t')).join('\n')}\n`), LAST_BLOCK])

async function strings({ haplotypes: raw, window, wide: rawWide = raw, list, named = false, alleles = [], fold = [], links = [] }) {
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
  const complex = named || tooManyUnplaced(forms.aligned, structural?.rows ?? forms.forms)
  const panel = complex ? undefined : structural
  const out = []
  const say = (place, text) => text && out.push({ place, text: String(text), raw: String(text) })
  const note = answerParts({ unplaced: complex, pending: false }).note
  if (note) for (const sentence of note.split(/(?<=\.) (?=[A-Z0-9])/)) say('p.ui-note', sentence)
  else if (panel) {
    for (const row of panel.rows) {
      const label = row.label || prose.referenceRowLabel(panel, 'GRCh38')
      say('span.ui-lane-name@title', [label, ...(row.haplotype ? [`${row.haplotype} among them`] : [])].join(', '))
      say('span.ui-lane-name', label)
      row.marks.forEach((m, i) => say(`span.ui-mark.${look(m)}@title`, STATE_TITLES[m.kind] ?? row.titles[i]))
    }
    if (panel.rows.some(r => r.marks.some(m => look(m) === 'replacement.even'))) say('li', 'about the same length here, sequence not compared')
  }
  for (const [place, text] of fold) say(place, text)
  const shown = { links, rows: (panel?.rows ?? []).map(r => ({ label: r.label, members: r.members, marks: r.marks.map(k => ({ kind: k.kind, start: k.start, end: k.end, state: k.state })) })), alleles }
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

// 5 kb that the graph has 40 haplotypes skip, with 5 kb of their own 1 kb on: 20 of them have those 5 kb, and 20 lack them
// and have others. And 5 kb that all have and the graph took out of line with the reference, among them 5 with no other change
const SKIP = [change(20_000, 25_000, 0), change(26_000, 26_000, 5000)]
const [HAVE, LACK] = ['HAVE', 'LACK'].map(name => many(20, name, SKIP))
const SKIPPING = { window: { start: 0, end: 100_000 }, haplotypes: [...many(300, 'REF'), ...HAVE, ...LACK] }
const [ONE, OTHER, BARE] = [[120, 'ONE', [change(6000, 6300, 0)]], [75, 'OTHER', [change(15_000, 15_400, 0)]], [5, 'BARE', []]].map(([n, name, more]) => many(n, name, [change(10_000, 10_000, 5000), ...more]))
const LISTED = [
  { name: 'a skip and a copy of haplotypes that the list names, and of others', ...SKIPPING, list: listOf([['20000-25000', '26000-26000', HAVE]]), says: '5 kb deletion, 5 kb insertion' },
  // the haplotypes named have 3 kb more where no copy stands, a gain, and every other one 40 bp where one does, too short
  // to be it
  { name: 'gains of haplotypes that the list names, beside their copy', window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(20, 'CUT', [change(40_000, 42_000, 0)]), ...HAVE.map((h, i) => ({ ...h, departures: [...SKIP, ...(i % 2 ? [change(40_050, 40_050, 40)] : []), change(60_000, 60_000, 3000)] }))], list: listOf([['20000-25000', '26000-26000 40000-40100', HAVE]]), says: '3 kb insertion' },
  { name: 'a stretch a base too narrow for the skip, with a small one inside', window: { start: 0, end: 100_000 }, haplotypes: [...many(300, 'REF'), ...HAVE.map(h => ({ ...h, departures: [...SKIP, change(28_000, 28_040, 0)] }))], list: listOf([['20001-30000', '26000-26000', HAVE]]), red: 'list-holds' },
  // named for the 5 kb, and lacking 10 kb that reach into the same stretch, which is as wide as others' skips
  { name: 'a loss that reaches into a stretch which another skip is named for', window: { start: 0, end: 100_000 }, haplotypes: [...many(300, 'REF'), ...HAVE.map(h => ({ ...h, departures: [...SKIP, change(35_000, 45_000, 0)] }))], list: listOf([['20000-40000', '26000-26000', HAVE]]), says: '10 kb deletion' },
  { name: 'a line that names one who skips nothing in this read', ...SKIPPING, list: listOf([['20000-25000', '26000-26000', [...HAVE, ...many(1, 'REF')]]]), says: '5 kb deletion, 5 kb insertion' },
  { name: 'a list made for another graph', ...SKIPPING, list: listOf([['20000-25000', '26000-26000', HAVE]], 'other') },
  { name: 'a copy that all have, some with no other change', window: { start: 5000, end: 25_000 }, haplotypes: [...ONE, ...OTHER, ...BARE], list: listOf([['1000-2000', '10000-10000', [...ONE, ...OTHER, ...BARE]]]), says: '~300 bp deletion' },
]
const CASES = [
  // a 5 bp deletion across the start, its second read also holding a 300 bp insertion joined to the 2 kb deletion after
  // it: the page took that larger run, of the other size class, for the 5 bp one and stated the 2 kb deletion twice
  { name: 'a small run across the edge spanned by a large one in the second read', window: ALL, haplotypes: [...many(100, 'REF', [], NEAR), ...many(30, 'X', [change(9998, 10_003, 0), change(10_020, 12_020, 0)], [[9998, 61_000]])], wide: [...many(100, 'REF', [], AROUND), ...many(30, 'X', [change(9980, 9980, 300), change(9998, 10_003, 0), change(10_020, 12_020, 0)], AROUND)], says: '2 kb deletion' },
  // its mirror: 5 kb replacing 15 bp across the start, small indels 40 bp apart either side of it
  { name: 'a large run across the edge spanned by a small one in the second read', window: ALL, haplotypes: [...many(100, 'REF', [], NEAR), ...many(30, 'INS', [change(9990, 10_005, 5000), change(10_020, 10_025, 0)], [[9990, 61_000]])], wide: [...many(100, 'REF', [], AROUND), ...many(30, 'INS', [change(9975, 9980, 0), change(9990, 10_005, 5000), change(10_020, 10_025, 0)], AROUND)], says: '15 bp replaced by 5 kb, starting before this window' },
  // a 700 bp deletion across the start, under the floor, that the second read joins to 770 bp more 30 bp out: the
  // checker held the floor to the window's run and called this true row false
  { name: 'a run across the edge reaching the floor as the second read joins it', window: ALL, haplotypes: [...many(100, 'REF', [], NEAR), ...many(30, 'G', [change(9500, 10_200, 0)], [[9500, 61_000]])], wide: [...many(100, 'REF', [], [[8000, 61_000]]), ...many(30, 'G', [change(8700, 9470, 0), change(9500, 10_200, 0)], [[8000, 61_000]])], says: '1.5 kb deletion, starting before this window' },
  // the second read joins a piece 30 bp out that its walk does not run 50 bp past: not read whole
  { name: 'a run the second read joins on past what its walk covers', window: ALL, haplotypes: [...many(300, 'REF', [], NEAR), ...many(30, 'PAST', [EDGE_DELETION], NEAR)], wide: [...many(300, 'REF', [], WIDE), ...many(30, 'PAST', [change(8000, 8510, 0), EDGE_DELETION], [[8000, 37_590]])], },
  // GSTM1 at chr1:109.69 Mb: a deletion and the copy beside it, joined and netting under the floor, read "18 kb replaced
  // by 18 kb, starting before this window" where the allele's own window reads them as two, and the card dropped them
  { name: 'a run past the edge netting under the floor, read as its parts', window: { start: 40_000, end: 100_000 }, haplotypes: [...many(150, 'REF'), ...many(30, 'NULL', [change(30_000, 48_445, 0)]), ...many(20, 'COPY', [change(30_000, 48_445, 0), change(48_505, 48_505, 18_447)])], alleles: [NULL], says: '18 kb deletion, starting before this window' },
  // chr7:73.08 Mb: a 28 kb deletion starting 1.5 kb before the window, past what the window's read reaches, put 386 of
  // 462 among those not read whole; a second read over it holds it whole, and sizes it as it joins there
  { name: 'a 28 kb deletion starting before the window, read whole by a second read, 20 joined to 1 kb more there', window: { start: 10_000, end: 60_000 }, haplotypes: [...many(100, 'REF', [], NEAR), ...many(30, 'PAST', [EDGE_DELETION], NEAR), ...many(20, 'MORE', [EDGE_DELETION], NEAR)], wide: [...many(100, 'REF', [], WIDE), ...many(30, 'PAST', [EDGE_DELETION], WIDE), ...many(20, 'MORE', [change(7600, 8520, 0), EDGE_DELETION], WIDE)], says: '29 kb deletion, starting before this window' },
  // the page once dropped every row here for a name the ruler could not tell apart, and called the rest GRCh38's
  { name: 'two 200 bp insertions 300 bp apart', window: { start: 0, end: 20_000 }, haplotypes: [...many(80, 'REF'), ...many(40, 'A', [change(5000, 5000, 200)]), ...many(40, 'B', [change(5300, 5300, 200)]), ...many(1, 'S', [change(9000, 9300, 0)])], says: '~200 bp insertion at 5,300' },
  // a stretch replaced by one as long, 1.2 kb for 1.2 kb: the page once listed none, and named a row of them "No
  // change of 1 kb or more"
  { name: 'a stretch replaced by one as long', window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(6, 'SWAP', [change(5000, 6200, 1200)]), ...many(5, 'SHORT', [change(7000, 7900, 900)]), ...many(20, 'DEL', [change(20_000, 22_000, 0)])], says: '1.2 kb replaced by 1.2 kb' },
  // 600 bp deletions, under the floor: in the first row, no row of their own
  // a deletion and an insertion under 50 bp apart are one run, one change of its summed sides
  { name: 'a deletion and a like copy 20 bp past it as one change', window: { start: 0, end: 100_000 }, haplotypes: [...many(150, 'REF'), ...many(30, 'NULL', [change(30_000, 48_445, 0)]), ...many(20, 'COPY', [change(30_000, 48_445, 0), change(48_465, 48_465, 18_447)])], alleles: [NULL], says: '18 kb replaced by 18 kb' },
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
  // one name over a deletion with its copy beside it and over one replacement of the same sizes
  { name: 'joined runs and single replacements under one name', window: { start: 0, end: 100_000 }, haplotypes: [...many(150, 'REF'), ...many(20, 'PAIR', [change(30_000, 48_445, 0), change(48_465, 48_465, 18_447)]), ...many(10, 'ONE', [change(30_000, 48_445, 18_447)])], says: '18,445 bp replaced by 18,447 bp' },
  // two ~300 bp deletions the ruler cannot tell apart, named to the bp by their first bases
  // two tandem copies, each deleted by some, the stretches overlapping by 2 kb: once one row and one mark
  { name: 'deletions of two overlapping tandem copies', window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(30, 'FIRST', [change(1000, 20_000, 0)]), ...many(20, 'SECOND', [change(18_000, 37_000, 0)]), ...many(10, 'NEAR', [change(1030, 20_040, 0)])], says: '19 kb deletion at 0.02 Mb' },
  // one deletion whose start jitters by 190 bp between assemblies, as chr7:73.05 Mb's 28 kb in a segmental duplication:
  // once two rows told apart by their starts
  { name: 'one deletion with jittering breakpoints', window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(30, 'HERE', [change(1000, 20_000, 0)]), ...many(20, 'JITTER', [change(1190, 20_190, 0)])], says: '19 kb deletion' },
  // ten rows besides the reference's, few enough to draw them all: PGA's ten once drew 7
  { name: 'ten rows, all drawn', window: { start: 0, end: 20_000 }, haplotypes: [...many(100, 'REF'), ...Array.from({ length: 10 }, (_, k) => many(5 + k, `R${k}_`, [change(1000 + 1500 * k, 1000 + 1500 * k, 1000)])).flat()], says: '1 kb insertion at 0.001 Mb' },
  { name: 'two ~300 bp deletions 50 bp apart', window: { start: 0, end: 20_000 }, haplotypes: [...many(80, 'REF'), ...many(40, 'A', [change(5000, 5300, 0)]), ...many(40, 'B', [change(5350, 5650, 0)])], says: '~300 bp deletion at 5,001' },
  { name: 'a deletion under the floor beside one over it', window: { start: 10_000, end: 110_000 }, haplotypes: [...many(100, 'REF'), ...many(20, 'DEL', [change(50_000, 52_000, 0)]), ...many(10, 'MID', [change(30_000, 30_600, 0)])], says: 'No change of 1 kb or more' },
  // chr16:14.93 Mb: 64 haplotypes walk the window twice, a copy 115 kb or more long, and the checker read the one
  // covered span of each as a call at every place, so the page's rows of them were "no list"
  { name: 'a stretch passed twice over a place others change', window: { start: 0, end: 20_000 }, haplotypes: [...many(100, 'REF'), ...many(30, 'INS', [change(5000, 5000, 200)]), ...many(30, 'FIRST', [change(1000, 1000, 300)]), ...many(20, 'TWICE').map(h => ({ ...h, passedTwice: [[4000, 30_000]] }))], says: 'no call at' },
  // chr1:108.38 Mb: HG00280#1's 14 kb insertion lies in a stretch it has no call over; the page sets it apart for
  // the place it has no call at, and the checker held that count to those with no change at all
  { name: 'a change at a place its haplotype has no call over', window: { start: 0, end: 100_000 }, haplotypes: [...many(460, 'REF'), ...many(1, 'DEL', [change(20_000, 22_880, 0)]), ...many(1, 'REPL', [change(30_000, 31_500, 1400)]), ...many(3, 'GAP', [change(50_000, 50_000, 14_000)], [[-100_000, 40_000], [60_000, 10_000_000]])] },
  // chr1:108.38 Mb: a departure over contig the read did not load (gfa-tabix 14.2.0's `loaded: false`) states no
  // change, so its haplotypes are not read whole; the checker once wrote its summed sides as a change
  { name: 'a departure over contig the read did not load', window: { start: 0, end: 100_000 }, haplotypes: [...many(250, 'REF'), ...many(20, 'DEL', [change(50_000, 52_000, 0)]), ...many(10, 'HOLE', [unloaded(20_000, 25_000, 3000)])], says: '2 kb deletion' },
  // chr2:88.81 Mb: 10 kb of contig that the graph lacks is no change, whatever its length, and its haplotypes have no
  // call at the deletion others make there; the page once said "10 kb replaced by 10 kb" of 339
  { name: 'contig the graph lacks beside a deletion of the same stretch', window: { start: 0, end: 100_000 }, haplotypes: [...many(250, 'REF'), ...many(20, 'DEL', [change(20_000, 30_000, 0), change(50_000, 52_000, 0)]), ...many(10, 'LEFT', [unknown(20_000, 30_000, 10_000), change(50_000, 52_000, 0)])], says: '10 kb deletion, 2 kb deletion' },
  // a form with an inversion has its row, named by the stretch it turns
  { name: 'an inversion beside a deletion', window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(20, 'DEL', [change(50_000, 52_000, 0)]), ...many(20, 'INV', [{ ...change(20_000, 23_000, 3000), invertedBp: 3000 }])], says: '3 kb inversion' },
  { name: "a locus' own lanes, where its walks would give rows", window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(20, 'DEL', [change(50_000, 52_000, 0)])], named: true, fold: OWN_FOLD, links: [OWN_LINK], says: 'Changes here are not listed.' },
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

// cases.mjs <jb2hubs website dir>: hand-built haplotypes the page reads and hubsTruth.mjs holds, each of which
// must be green: a true page the checker once called false, or a false one the page once printed. The page's
// strings are rebuilt from its own modules (pangenomeWalkForms, pangenomePanels, pangenomeProse) as PangenomeMap.tsx
// and PangenomeRegionBox.tsx lay them out, the page reading a case as a walk file whose window read is `haplotypes`
// and whose every other read is `wide` (else the same), which the checker takes as its own wider read; each of a
// case's `alleles` gets a card. Exits 1 where any case has a red, and prints each red as "  red <check> ...".
import { pageTruth } from './hubsTruth.mjs'

const dir = process.argv[2]
const src = f => import(`${dir}/src/pangenome/${f}.ts`)
const [wf, panels, prose] = await Promise.all(['pangenomeWalkForms', 'pangenomePanels', 'pangenomeProse'].map(src))
const gt = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/index.js`)
const { autoFloor, haplotypeMarks } = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/structuralForms.js`)

const change = (refStart, refEnd, altLength) => ({ refStart, refEnd, altLength, invertedBp: 0, repeatedBp: 0 })
const many = (n, prefix, departures = [], covered = [[-100_000, 10_000_000]]) => Array.from({ length: n }, (_, i) => ({ haplotype: `${prefix}${i}#1`, covered, departures }))
const look = m => (panels.asMuchReplaced?.(m) ? 'replacement.even' : m.kind === 'replacement' || m.kind === 'net' ? 'replacement' : m.kind)
const STATE_TITLES = { uncalled: 'Not aligned here' }

async function strings({ haplotypes, window, wide = haplotypes, alleles = [] }) {
  const walks = {
    getWholeFormsForRange: async () => ({ ...window, whole: false, haplotypes }),
    getFormsForRange: async () => wide,
    getHeader: async () => ({ haplotypes: haplotypes.map(h => h.haplotype) }),
  }
  const forms = await wf.walkFileForms(walks, { chrom: 'c', ...window })
  const panel = panels.structuralPanel(forms, { windowBp: window.end - window.start, alleles })
  const out = []
  const say = (place, text) => text && out.push({ place, text: String(text), raw: String(text) })
  if (panel) {
    say('span', 'haplotypes')
    for (const row of panel.rows) {
      const label = row.label || prose.referenceRowLabel(panel, 'GRCh38')
      say('span.ui-lane-name@title', [label, `${row.shares} of ${panel.placed} haplotypes`, ...(row.haplotype ? [`${row.haplotype} among them`] : [])].join(', '))
      say('span.ui-lane-name', label)
      row.marks.forEach((m, i) => say(`span.ui-mark.${look(m)}@title`, STATE_TITLES[m.kind] ?? row.titles[i]))
      say('span.ui-lane-count', row.shares)
      say('span.ui-lane-share', prose.percent(row.shares, panel.placed))
    }
    if (panel.rows.some(r => r.marks.some(m => look(m) === 'replacement.even'))) say('li', 'about the same length here, sequence not compared')
    const uncalled = panel.unplaced - panel.pastEdge
    const total = panel.placed + uncalled
    const shown = panel.rows.reduce((n, r) => n + r.shares, 0) + panel.leftOut + panel.pastEdge
    const rest = (name, count, share, title) => {
      if (title) say('div.ui-lane@title', title)
      say('span.ui-lane-name', name)
      if (count !== undefined) say('span.ui-lane-count', count)
      say('span.ui-lane-share', share ?? ' ')
    }
    if (panel.placed > shown) rest('in no row above', panel.placed - shown, prose.percent(panel.placed - shown, panel.placed))
    if (panel.leftOut > 0) rest(prose.leftOutRowName(panel.leftOutWhy, panel.floorBp ?? 0), panel.leftOut, prose.percent(panel.leftOut, panel.placed), prose.leftOutTitle(panel))
    if (panel.unplaced * 100 >= total && uncalled > 0) rest(`${uncalled} with no call here`, undefined, undefined, `No call for ${uncalled} of ${total} haplotypes in this window; shares are of the other ${panel.placed}`)
    if (panel.pastEdge > 0) rest('not read whole here', panel.pastEdge, prose.percent(panel.pastEdge, panel.placed), `${panel.pastEdge} of ${total} haplotypes have a change reaching beyond the window's edge that was not read whole`)
    for (const s of prose.headline(panel, 'GRCh38').split(/(?<=\.) (?=[A-Z0-9<])/)) say('p[aria-live]', s)
  } else {
    const placed = forms.forms.reduce((n, f) => n + f.members.length, 0)
    const leftOut = [...(forms.leftOut ?? []), ...(forms.otherLeftOut ?? [])]
    const said = new Set(leftOut.map(l => l.haplotype))
    const reading = {
      source: 'walks',
      haplotypes: placed + forms.unplaced.length,
      panel,
      pastEdge: forms.pastEdge.length,
      leftOut: panels.leftOutCounts(leftOut),
      setApart: leftOut.map(l => (l.change ? { haplotype: l.haplotype, change: panels.sidedName(l.change.refLength, l.change.altLength) } : { haplotype: l.haplotype })),
      floorBp: forms.floorBp,
      rareCarriers: forms.rareCarriers.filter(h => !said.has(h)),
      nonReferenceMajority: forms.nonReferenceMajority,
      matrixRows: { order: forms.forms.flatMap(f => f.members), omitted: forms.unplaced },
    }
    for (const s of prose.readingSentence(reading, 'GRCh38').split(/(?<=\.) (?=[A-Z0-9])/)) say('p.ui-hint', s)
  }
  for (const a of alleles) say('p.ui-allele', prose.carriersHere({}, a, panel, forms.forms.flatMap(f => f.members), forms.pastEdge.length))
  const shown = { rows: (panel?.rows ?? []).map(r => ({ label: r.label, members: r.members, marks: r.marks.map(k => ({ kind: k.kind, start: k.start, end: k.end, state: k.state })) })), alleles }
  const placing = gt.structuralForms(haplotypes, { window, exclude: ['CHM13'] })
  const floorBp = autoFloor(window.end - window.start)
  const placedSet = new Set(placing.forms.flatMap(f => f.members))
  const read = {
    window,
    asked: window,
    floorBp,
    reader: { placed: placedSet, pastEdge: placing.pastEdge, minCarriers: placing.minCarriers, marked: new Set([...placedSet].filter(h => haplotypeMarks(haplotypes.find(x => x.haplotype === h).departures, { floorBp, window }).length > 0)) },
    departures: new Map(haplotypes.map(h => [h.haplotype, h.departures])),
    covered: new Map(haplotypes.map(h => [h.haplotype, h.covered])),
    wide: new Map(wide.map(h => [h.haplotype, h.departures])),
    wideCovered: new Map(wide.map(h => [h.haplotype, h.covered])),
  }
  return { strings: out, read, shown, panel }
}

// an allele like GSTM1's: an 18 kb deletion, and an 18 kb insertion of a copy at its end
const NULL = { id: 'null', name: 'X deletion', chrom: 'c', start: 30_000, end: 48_445, about: '', inPanel: '', drawn: [], told: [{ gain: false, bp: 18_445, label: 'the deletion' }, { gain: true, bp: 18_447, label: 'an insertion of a copy beside it', at: 48_505 }], citations: [] }
const NEAR = [[9000, 61_000]]
const WIDE = [[7490, 37_590]]
const EDGE_DELETION = change(8540, 36_540, 0)
const AROUND = [[9000, 61_000]]
const ALL = { start: 10_000, end: 60_000 }
const FAR_ALLELE = { ...NULL, start: 130_000, end: 148_445, drawn: [{ gain: false, bp: 18_445, label: 'X deletion' }], told: [] }

const CASES = [
  // a 5 bp deletion across the start, its second read also holding a 300 bp insertion joined to the 2 kb deletion after
  // it: the page took that larger run, of the other size class, for the 5 bp one and stated the 2 kb deletion twice
  { name: 'a small run across the edge spanned by a large one in the second read', window: ALL, haplotypes: [...many(100, 'REF', [], NEAR), ...many(30, 'X', [change(9998, 10_003, 0), change(10_020, 12_020, 0)], [[9998, 61_000]])], wide: [...many(100, 'REF', [], AROUND), ...many(30, 'X', [change(9980, 9980, 300), change(9998, 10_003, 0), change(10_020, 12_020, 0)], AROUND)], says: '2 kb deletion, 30 of 130 haplotypes' },
  // its mirror: 5 kb replacing 15 bp across the start, small indels 40 bp apart either side of it
  { name: 'a large run across the edge spanned by a small one in the second read', window: ALL, haplotypes: [...many(100, 'REF', [], NEAR), ...many(30, 'INS', [change(9990, 10_005, 5000), change(10_020, 10_025, 0)], [[9990, 61_000]])], wide: [...many(100, 'REF', [], AROUND), ...many(30, 'INS', [change(9975, 9980, 0), change(9990, 10_005, 5000), change(10_020, 10_025, 0)], AROUND)], says: '15 bp replaced by 5 kb, starting before this window' },
  // a 700 bp deletion across the start, under the floor, that the second read joins to 770 bp more 30 bp out: the
  // checker held the floor to the window's run and called this true row false
  { name: 'a run across the edge reaching the floor as the second read joins it', window: ALL, haplotypes: [...many(100, 'REF', [], NEAR), ...many(30, 'G', [change(9500, 10_200, 0)], [[9500, 61_000]])], wide: [...many(100, 'REF', [], [[8000, 61_000]]), ...many(30, 'G', [change(8700, 9470, 0), change(9500, 10_200, 0)], [[8000, 61_000]])], says: '1.5 kb deletion, starting before this window' },
  // the second read joins a piece 30 bp out that its walk does not run 50 bp past: not read whole
  { name: 'a run the second read joins on past what its walk covers', window: ALL, haplotypes: [...many(100, 'REF', [], NEAR), ...many(30, 'PAST', [EDGE_DELETION], NEAR)], wide: [...many(100, 'REF', [], WIDE), ...many(30, 'PAST', [change(8000, 8510, 0), EDGE_DELETION], [[8000, 37_590]])], says: 'not read whole here' },
  // GSTM1 at chr1:109.69 Mb: a deletion and the copy beside it, joined and netting under the floor, read "18 kb replaced
  // by 18 kb, starting before this window" where the allele's own window reads them as two, and the card dropped them
  { name: 'a run past the edge netting under the floor, read as its parts', window: { start: 40_000, end: 100_000 }, haplotypes: [...many(150, 'REF'), ...many(30, 'NULL', [change(30_000, 48_445, 0)]), ...many(20, 'COPY', [change(30_000, 48_445, 0), change(48_505, 48_505, 18_447)])], alleles: [NULL], says: 'Here, the deletion alone: 30 of the 200 haplotypes (15%); the deletion with an insertion of a copy beside it: 20 of the 200 haplotypes (10%).' },
  // 40 carriers wholly inside, in a row of their own, while 25 others run past the bound: the card said their carriers
  // "are not counted here" beside the row counting them
  { name: 'carriers in a row while others are not read whole', window: { start: 110_000, end: 200_000 }, haplotypes: [...many(150, 'REF'), ...many(40, 'DEL', [change(130_000, 148_445, 0)]), ...many(25, 'FAR', [change(10_000, 112_000, 0)], [[10_000, 200_000]])], alleles: [FAR_ALLELE], says: 'Not every haplotype is read whole in this window, so no total of its carriers is given here.' },
  // chr7:73.08 Mb: a 28 kb deletion starting 1.5 kb before the window, past what the window's read reaches, put 386 of
  // 462 among those not read whole; a second read over it holds it whole, and sizes it as it joins there
  { name: 'a 28 kb deletion starting before the window, read whole by a second read, 20 joined to 1 kb more there', window: { start: 10_000, end: 60_000 }, haplotypes: [...many(100, 'REF', [], NEAR), ...many(30, 'PAST', [EDGE_DELETION], NEAR), ...many(20, 'MORE', [EDGE_DELETION], NEAR)], wide: [...many(100, 'REF', [], WIDE), ...many(30, 'PAST', [EDGE_DELETION], WIDE), ...many(20, 'MORE', [change(7600, 8520, 0), EDGE_DELETION], WIDE)], says: '29 kb deletion, starting before this window' },
  // a carrier whose deletion starts 200 bp before the window, read whole, is the allele's
  { name: 'carriers of an allele whose deletion starts before the window, read whole', window: { start: 30_200, end: 100_000 }, haplotypes: [...many(150, 'REF'), ...many(40, 'NULL', [change(30_000, 48_445, 0)])], alleles: [NULL], says: 'Here, the deletion alone: 40 of the 190 haplotypes (21%).' },
  // GSTM1: an insertion of the copy's size was "an insertion of a copy beside it" wherever in the allele's span it lay
  { name: "an insertion of the allele's size away from the place its entry states", window: { start: 0, end: 100_000 }, haplotypes: [...many(150, 'REF'), ...many(20, 'COPY', [change(48_505, 48_505, 18_447)]), ...many(10, 'ELSEWHERE', [change(35_000, 35_000, 18_447)])], alleles: [NULL], says: 'Here, an insertion of a copy beside it alone: 20 of the 180 haplotypes (11%).' },
  // the checker once read two 30 bp insertions 20 bp apart as no change, and called this true sentence false
  { name: 'one haplotype alone with two 30 bp insertions', window: { start: 0, end: 20_000 }, haplotypes: [...many(300, 'REF'), ...many(1, 'V', [change(5000, 5000, 30), change(5020, 5020, 30)])], says: 'The other, V0#1, has a 60 bp insertion.' },
  // chr7:73.08 Mb: the page once left the 380 not read whole out of its shares, "26 of 69, 38%"
  { name: '380 with a 28 kb deletion starting 20 kb before the window, not read whole', window: { start: 20_000, end: 120_000 }, haplotypes: [...many(380, 'PAST', [change(0, 28_000, 0)], [[10_000, 200_000]]), ...many(26, 'REF', [], [[10_000, 200_000]]), ...many(35, 'INS', [change(60_000, 60_000, 28_000)], [[10_000, 200_000]])], says: '26 of 441 haplotypes' },
  // the page once dropped every row here for a name the ruler could not tell apart, and called the rest GRCh38's
  { name: 'two 200 bp insertions 300 bp apart', window: { start: 0, end: 20_000 }, haplotypes: [...many(80, 'REF'), ...many(40, 'A', [change(5000, 5000, 200)]), ...many(40, 'B', [change(5300, 5300, 200)]), ...many(1, 'S', [change(9000, 9300, 0)])], says: '~200 bp insertion at 5,300' },
  // a stretch replaced by one as long, 1.2 kb for 1.2 kb: the page once listed none, and named a row of them "No
  // change of 1 kb or more"
  { name: 'a stretch replaced by one as long', window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(6, 'SWAP', [change(5000, 6200, 1200)]), ...many(5, 'SHORT', [change(7000, 7900, 900)]), ...many(20, 'DEL', [change(20_000, 22_000, 0)])], says: '1.2 kb replaced by 1.2 kb' },
  // the review's case: the reading sentence once set apart 1 for a change of 1 kb or more and 1, whose 1.5 kb replaced
  // by 1.4 kb is as much a change of 1 kb or more, as having "a structure here that fewer than 1% share"
  { name: 'two set apart for changes of 1 kb or more, one netting under it', window: { start: 10_000, end: 110_000 }, haplotypes: [...many(460, 'REF'), ...many(1, 'DEL', [change(20_000, 22_880, 0)]), ...many(1, 'REPL', [change(30_000, 31_500, 1400)])], says: 'The other 2 have a change of 1 kb or more inside this window.' },
  // a lone replacement once read "has a 2 kb replaced by 500 bp"
  { name: 'one set apart for a replacement', window: { start: 10_000, end: 110_000 }, haplotypes: [...many(461, 'REF'), ...many(1, 'C', [change(20_000, 22_000, 500)])], says: 'The other, C0#1, has 2 kb replaced by 500 bp.' },
  // 600 bp deletions, under the floor: in the first row, no row of their own
  // a deletion and an insertion written alike under 50 bp apart are one change, its hover to the bp with both places;
  // the card counts each by its two
  { name: "a deletion and a like copy 20 bp past it as one change, the card counting both", window: { start: 0, end: 100_000 }, haplotypes: [...many(150, 'REF'), ...many(30, 'NULL', [change(30_000, 48_445, 0)]), ...many(20, 'COPY', [change(30_000, 48_445, 0), change(48_465, 48_465, 18_447)])], alleles: [NULL], says: 'Here, the deletion alone: 30 of the 200 haplotypes (15%); the deletion with an insertion of a copy beside it: 20 of the 200 haplotypes (10%).' },
  { name: 'a pair across the window\'s start, written with its edge', window: { start: 40_000, end: 100_000 }, haplotypes: [...many(150, 'REF'), ...many(30, 'NULL', [change(30_000, 48_445, 0)]), ...many(20, 'COPY', [change(30_000, 48_445, 0), change(48_465, 48_465, 18_447)])], alleles: [NULL], says: '18 kb replaced by 18 kb, starting before this window' },
  // members whose pairs lie at different places say where each lies, least to most
  { name: 'pairs at two places in one row', window: { start: 0, end: 100_000 }, haplotypes: [...many(150, 'REF'), ...many(20, 'P', [change(30_000, 48_445, 0), change(48_465, 48_465, 18_447)]), ...many(10, 'Q', [change(30_010, 48_455, 0), change(48_480, 48_480, 18_450)])], says: ': deletions starting between 30,001 and 30,011, insertions between 48,465 and 48,480' },
  // of two insertions written alike, the nearer pairs, and each change pairs once
  { name: 'two deletions and two insertions of one size in one run', window: { start: 0, end: 20_000 }, haplotypes: [...many(100, 'REF'), ...many(30, 'TWO', [change(4000, 6000, 0), change(6010, 6010, 2000), change(6030, 6030, 2000), change(6050, 8050, 0)])], says: '2,000 bp replaced by 2,000 bp: a deletion at 4,001–6,000, an insertion at 6,010' },
  // a deletion and an insertion written apart stay two, though within a tenth
  { name: 'a 1.5 kb deletion and a 1.6 kb insertion beside it', window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(30, 'TWO', [change(5000, 6480, 0), change(6500, 6500, 1640)])], says: '1.6 kb insertion, 1.5 kb deletion' },
  // GSTM1's departures read in three windows: its own, one whose end cuts the deletion (chr1:109,550,001-109,695,000)
  // and one starting past it (chr1:109,702,366-109,850,000); the 82's deletion and copy are one change in each
  ...[{ start: 0, end: 100_000 }, { start: 0, end: 40_000 }, { start: 48_454, end: 150_000 }].map((window, k) => ({
    name: `GSTM1's departures in its ${['own window', 'window ending in the deletion', 'window starting past the deletion'][k]}`,
    window,
    haplotypes: [...many(150, 'REF'), ...many(30, 'NULL', [change(30_000, 48_445, 0)]), ...many(20, 'COPY', [change(30_000, 48_445, 0), change(48_465, 48_465, 18_447)]), ...many(6, 'ONLY', [change(48_465, 48_465, 18_447)])],
    alleles: [NULL],
    says: ['18 kb replaced by 18 kb', '18 kb replaced by 18 kb, ending after this window', '18 kb replaced by 18 kb, starting before this window'][k],
  })),
  // a third departure between a deletion and an insertion written alike: the stretch is replaced by 1,900 bp, and by
  // 1,940
  { name: 'a 1.2 kb deletion, a 700 bp insertion at its end and a 1.2 kb insertion 10 bp on', window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(30, 'X', [change(5000, 6200, 0), change(6200, 6200, 700), change(6210, 6210, 1200)])], says: '1.2 kb deletion, 1.2 kb insertion' },
  { name: 'a 1 kb deletion, a 900 bp insertion 10 bp on and a 1,040 bp insertion 10 bp past that', window: { start: 0, end: 100_000 }, haplotypes: [...many(100, 'REF'), ...many(30, 'X', [change(5000, 6000, 0), change(6010, 6010, 900), change(6020, 6020, 1040)])], says: '1 kb insertion, 1 kb deletion' },
  // one name over a deletion with its copy beside it and over one replacement of the same sizes
  { name: 'pairs and single replacements under one name', window: { start: 0, end: 100_000 }, haplotypes: [...many(150, 'REF'), ...many(20, 'PAIR', [change(30_000, 48_445, 0), change(48_465, 48_465, 18_447)]), ...many(10, 'ONE', [change(30_000, 48_445, 18_447)])], says: '18,445 bp replaced by 18,447 bp' },
  // the one set apart named by its pair
  { name: 'one set apart with a deletion and its copy beside it', window: { start: 0, end: 100_000 }, haplotypes: [...many(461, 'REF'), ...many(1, 'C', [change(30_000, 48_445, 0), change(48_465, 48_465, 18_447)])], says: 'The other, C0#1, has 18.4 kb replaced by 18.4 kb.' },
  // two ~300 bp deletions the ruler cannot tell apart, named to the bp by their first bases
  { name: 'two ~300 bp deletions 50 bp apart', window: { start: 0, end: 20_000 }, haplotypes: [...many(80, 'REF'), ...many(40, 'A', [change(5000, 5300, 0)]), ...many(40, 'B', [change(5350, 5650, 0)])], says: '~300 bp deletion at 5,001' },
  { name: 'a deletion under the floor beside one over it', window: { start: 10_000, end: 110_000 }, haplotypes: [...many(100, 'REF'), ...many(20, 'DEL', [change(50_000, 52_000, 0)]), ...many(10, 'MID', [change(30_000, 30_600, 0)])], says: 'No change of 1 kb or more' },
]
let reds = 0
for (const c of CASES) {
  const { strings: said, read, shown } = await strings(c)
  const held = pageTruth(said, read, shown)
  const red = held.filter(h => h.verdict !== 'same')
  const found = said.some(s => s.text.includes(c.says))
  console.log(`case ${c.name}: ${held.length} verdicts, ${red.length} red${found ? '' : `, never says "${c.says}"`}`)
  for (const r of red) console.log(`  red ${r.c.part} ${JSON.stringify(r.c.text).slice(0, 120)} :: ${JSON.stringify(r.there).slice(0, 200)}`)
  reds += red.length + (found ? 0 : 1)
}
process.exit(reds > 0 ? 1 : 0)

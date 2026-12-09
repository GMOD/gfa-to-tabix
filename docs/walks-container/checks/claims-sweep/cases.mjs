// cases.mjs <jb2hubs website dir>: hand-built haplotypes the page reads and hubsTruth.mjs holds, each of which
// must be green: a true page the checker once called false, or a false one the page once printed. The page's
// strings are rebuilt from its own modules (pangenomeWalkForms, pangenomePanels, pangenomeProse) as PangenomeMap.tsx
// and PangenomeRegionBox.tsx lay them out; exits 1 where any case has a red.
import { pageTruth } from './hubsTruth.mjs'

const dir = process.argv[2]
const src = f => import(`${dir}/src/pangenome/${f}.ts`)
const [wf, panels, prose] = await Promise.all(['pangenomeWalkForms', 'pangenomePanels', 'pangenomeProse'].map(src))
const gt = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/index.js`)
const { autoFloor, haplotypeMarks } = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/structuralForms.js`)

const change = (refStart, refEnd, altLength) => ({ refStart, refEnd, altLength, invertedBp: 0, repeatedBp: 0 })
const many = (n, prefix, departures = [], covered = [[-100_000, 10_000_000]]) => Array.from({ length: n }, (_, i) => ({ haplotype: `${prefix}${i}#1`, covered, departures }))
const look = m => (m.kind === 'replacement' || m.kind === 'net' ? 'replacement' : m.kind)
const STATE_TITLES = { uncalled: 'Not aligned here' }

function strings(haplotypes, window) {
  const forms = wf.formsOfWalks(haplotypes, window)
  const panel = panels.structuralPanel(forms, { windowBp: window.end - window.start })
  const out = []
  const say = (place, text) => text && out.push({ place, text: String(text), raw: String(text) })
  if (panel) {
    say('span', prose.countHeading(panel))
    for (const row of panel.rows) {
      const label = row.label || prose.referenceRowLabel(panel, 'GRCh38')
      say('span.ui-lane-name@title', [label, `${row.shares} of ${panel.placed} haplotypes`, ...(row.haplotype ? [`${row.haplotype} among them`] : [])].join(', '))
      say('span.ui-lane-name', label)
      row.marks.forEach((m, i) => say(`span.ui-mark.${look(m)}@title`, STATE_TITLES[m.kind] ?? row.titles[i]))
      say('span.ui-lane-count', row.shares)
      say('span.ui-lane-share', prose.percent(row.shares, panel.placed))
    }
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
  const shown = { rows: (panel?.rows ?? []).map(r => ({ label: r.label, members: r.members, marks: r.marks.map(k => ({ kind: k.kind, start: k.start, end: k.end, state: k.state })) })), alleles: [] }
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
  }
  return { strings: out, read, shown, panel }
}

const CASES = [
  // the checker once read two 30 bp insertions 20 bp apart as no change, and called this true sentence false
  { name: 'one haplotype alone with two 30 bp insertions', window: { start: 0, end: 20_000 }, haplotypes: [...many(300, 'REF'), ...many(1, 'V', [change(5000, 5000, 30), change(5020, 5020, 30)])], says: 'The other, V0#1, has a 60 bp insertion.' },
  // chr7:73.08 Mb: the page once left the 380 not read whole out of its shares, "26 of 69, 38%"
  { name: '380 with a 28 kb deletion starting 20 kb before the window, not read whole', window: { start: 20_000, end: 120_000 }, haplotypes: [...many(380, 'PAST', [change(0, 28_000, 0)], [[10_000, 200_000]]), ...many(26, 'REF', [], [[10_000, 200_000]]), ...many(35, 'INS', [change(60_000, 60_000, 28_000)], [[10_000, 200_000]])], says: '26 of 441 haplotypes' },
  // the page once dropped every row here for a name the ruler could not tell apart, and called the rest GRCh38's
  { name: 'two 200 bp insertions 300 bp apart', window: { start: 0, end: 20_000 }, haplotypes: [...many(80, 'REF'), ...many(40, 'A', [change(5000, 5000, 200)]), ...many(40, 'B', [change(5300, 5300, 200)]), ...many(1, 'S', [change(9000, 9300, 0)])], says: '~200 bp insertion at 5,300' },
]
let reds = 0
for (const c of CASES) {
  const { strings: said, read, shown } = strings(c.haplotypes, c.window)
  const held = pageTruth(said, read, shown)
  const red = held.filter(h => h.verdict !== 'same')
  const found = said.some(s => s.text.includes(c.says))
  console.log(`case ${c.name}: ${held.length} verdicts, ${red.length} red${found ? '' : `, never says "${c.says}"`}`)
  for (const r of red) console.log(`  red ${r.c.part} ${JSON.stringify(r.c.text).slice(0, 120)} :: ${JSON.stringify(r.there).slice(0, 200)}`)
  reds += red.length + (found ? 0 : 1)
}
process.exit(reds > 0 ? 1 : 0)

// times-walked.mjs <chr:start-end>...: jb2hubs' "times walked" band held to each haplotype's raw steps.
//   JB2HUBS  a jb2hubs website checkout with node_modules (the page's code)
//   GT       a @gmod/gfa-tabix package directory, the reader the page is given (default: the checkout's)
//   WALKS    the walk file
// For each window the page's walkFileForms gives `timesWalked` or none. From a full, unbudgeted cut (rawPasses.mjs,
// as the claims sweep counts passes) every haplotype but GRCh38's and CHM13's walks each stretch as many times as its
// passes cover it. Red: the band is drawn where over a tenth of them walk no stretch twice or more (or the reverse), its
// total differs, a stretch's tally of 0, 1, 2 and 3+ differs, or a pass is unread.
import { rawPasses } from './rawPasses.mjs'

const { JB2HUBS: dir, WALKS: walksPath } = process.env
const gtDir = process.env.GT ?? `${dir}/node_modules/@gmod/gfa-tabix`
const gt = await import(`${gtDir}/esm/index.js`)
const { walkFileForms } = await import(`${dir}/src/pangenome/pangenomeWalkForms.ts`)
const { structuralPanel } = await import(`${dir}/src/pangenome/pangenomePanels.ts`)
const file = new gt.WalkFile({ walksPath })
const left = h => h.startsWith('GRCh38#') || h.startsWith('CHM13#') || h === 'GRCh38' || h === 'CHM13'

const timesAt = (spans, x) => spans.filter(([lo, hi]) => lo <= x && hi > x).length

let red = 0
for (const arg of process.argv.slice(2)) {
  const m = /^(.*):(\d+)-(\d+)$/.exec(arg)
  const window = { start: Number(m[2]), end: Number(m[3]) }
  const forms = await walkFileForms(file, { chrom: m[1], start: window.start, end: window.end })
  const band = forms.timesWalked
  const raw = await rawPasses(file, `GRCh38#0#${m[1]}`, window)
  const haplotypes = (await file.getHeader()).haplotypes.filter(h => !left(h))
  const spans = new Map(haplotypes.map(h => [h, (raw.get(h) ?? []).filter(p => p.lo < window.end && p.hi > window.start)]))
  const faults = []
  const unread = haplotypes.filter(h => spans.get(h).some(p => p.unread))
  if (unread.length > 0) faults.push(`${unread.length} haplotypes with a pass the raw read did not load`)
  const cuts = new Set([window.start])
  for (const ps of spans.values()) for (const p of ps) for (const x of [p.lo, p.hi]) if (x > window.start && x < window.end) cuts.add(x)
  for (const s of band?.stretches ?? []) cuts.add(s.start)
  const xs = [...cuts].sort((a, b) => a - b)
  const timesOf = new Map(haplotypes.map(h => [h, xs.map(x => timesAt(spans.get(h).map(p => [p.lo, p.hi]), x))]))
  const again = haplotypes.filter(h => timesOf.get(h).some(n => n >= 2)).length
  const shown = again * 10 > haplotypes.length
  if (shown !== (band !== undefined)) faults.push(`band ${band ? 'drawn' : 'not drawn'} where ${again} of ${haplotypes.length} walk some stretch twice or more`)
  if (band) {
    if (band.total !== haplotypes.length) faults.push(`band of ${band.total} haplotypes, the file holds ${haplotypes.length}`)
    let wrong = 0
    xs.forEach((x, i) => {
      const truth = [0, 0, 0, 0]
      for (const h of haplotypes) truth[Math.min(timesOf.get(h)[i], 3)]++
      const said = band.stretches.find(s => s.start <= x && x < s.end)?.haplotypes ?? []
      if (truth.some((n, k) => n !== said[k])) {
        if (wrong++ < 3) faults.push(`at ${x}: band ${said.join(',')}, raw steps ${truth.join(',')}`)
      }
    })
    if (wrong > 3) faults.push(`and ${wrong - 3} more stretches`)
    const rows = structuralPanel(forms)?.rows ?? []
    for (const row of rows) {
      const off = row.members.filter(h => {
        const times = timesOf.get(h) ?? []
        return times.some(n => n >= 2) || times.every(n => n === 0)
      })
      if (off.length > 0) faults.push(`row "${row.label || 'reference'}" holds ${off.length} haplotypes that do not walk the window once, e.g. ${off[0]}`)
    }
  }
  red += faults.length > 0 ? 1 : 0
  console.log(`${faults.length > 0 ? 'RED  ' : 'green'} ${arg} band ${band ? `${band.stretches.length} stretches` : 'none'}, ${xs.length} stretches checked, twice or more ${again}/${haplotypes.length}`)
  for (const f of faults) console.log(`      ${f}`)
}
process.exit(red > 0 ? 1 : 0)

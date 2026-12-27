// moved.mjs: a graph's hosted list of moved copies, read by the gate itself.
// Nothing here is the page's code or gfa-tabix's, so that a fault of either
// shows. The graph has the haplotypes that a line names skip the line's
// stretch, though their own contigs have it near by: the page may state no
// change of them there. Whoever skips 1 kb or more and is on no line that holds
// the skip has lost it, and the page says so.
import { gunzipSync } from 'node:zlib'

// what bgzip ends every file with. A file cut short lacks it, and its list
// would read as a shorter one
export const LAST_BLOCK = Buffer.from('1f8b08040000000000ff0600424302001b0003000000000000000000', 'hex')
// the least of its own sequence that a haplotype can have as a copy, as the
// page's reader takes nothing shorter for a structural change
const PIECE_BP = 50
// the least that a haplotype skips for the list to be asked about it
const LISTED_BP = 1000

const refuse = why => {
  throw new Error(`the list of moved copies ${why}`)
}
const spanOf = (text, leastBp) => {
  const [start, end] = /^\d+-\d+$/.test(text) ? text.split('-').map(Number) : []
  return end - start >= leastBp ? [start, end] : refuse(`has "${text}" for a start and an end`)
}

// The list's lines by sequence: the stretch skipped, the places of the copies
// and the haplotypes. A list made for another graph or reference, one that
// names a sequence or a haplotype the walk file lacks, and one with a broken
// line are refused whole: a haplotype that such a list leaves out by mistake
// would be said to have lost what it has
export function movedLines(bytes, { graph, reference, sequences, haplotypes }) {
  if (!Buffer.from(bytes).subarray(-LAST_BLOCK.length).equals(LAST_BLOCK)) refuse('is not a whole bgzip file')
  const lines = gunzipSync(bytes).toString().split('\n')
  if (lines.pop() !== '') refuse('ends within a line')
  const header = lines.filter(l => l.startsWith('#')).flatMap(l => l.split(' '))
  for (const own of [`graph:Z:${graph}`, `reference:Z:${reference}`]) if (!header.includes(own)) refuse(`is not for ${own}`)
  const known = (all, name) => (all.has(name) ? name : refuse(`names "${name}", which the walk file lacks`))
  const rows = lines
    .filter(l => !l.startsWith('#'))
    .map(l => {
      const [chrom, start, end, stretch, copies, names, ...more] = l.split('\t')
      if (names === undefined || more.length > 0) refuse(`has a line that is not of six columns: ${l.slice(0, 60)}`)
      spanOf(`${start}-${end}`, 1)
      return { chrom: known(sequences, chrom), stretch: spanOf(stretch, 1), copies: copies.split(' ').map(c => spanOf(c, 0)), haplotypes: new Set(names.split(' ').map(h => known(haplotypes, h))) }
    })
  return Map.groupBy(rows, r => r.chrom)
}

const inside = (d, [start, end]) => d.refStart >= start && d.refEnd <= end
// whether a departure leaves out reference inside a line's stretch
const skipsStretch = (d, line) => d.refEnd > d.refStart && inside(d, line.stretch)
// or is sequence of the haplotype's own where a copy stands
const isCopy = (d, line) => d.altLength >= PIECE_BP && line.copies.some(c => inside(d, c))
// A haplotype's departures, those at a skip or a copy of the lines that name it
// as no change but a place it has no call at (`gap`), told from the gaps that
// the walk file itself shows (`moved`)
export const movedUnknown = (departures, lines) => departures.map(d => (!d.gap && lines.some(l => skipsStretch(d, l) || isCopy(d, l)) ? { ...d, loaded: false, gap: true, moved: true } : d))

// Whether a haplotype that a line names is not said to lack what the line says it
// has: its skip, one of the 1 kb or more that the list is made for, lies inside
// the stretch, or no such skip that is still a change reaches into it. A walk that
// passes the place twice can have its skip in one pass alone, which a read of the
// window doesn't show. Where the stretch is a base too narrow, neither holds
export const holdsSkip = (departures, { stretch: [start, end] }) => {
  const long = departures.filter(d => d.refEnd - d.refStart >= LISTED_BP)
  return long.some(d => inside(d, [start, end])) || long.every(d => d.gap || d.refEnd <= start || d.refStart >= end)
}

// The page's own read of a window. Since it reads hosted lists it takes the
// opened list before the region, undefined for a graph that has none
export const askForms = (walkFileForms, walks, list, region) => (walkFileForms.length > 4 ? walkFileForms(walks, list, region) : walkFileForms(walks, region))

// A gap's length is a placeholder, so nothing drawn or stated on the reference may depend on it. Reads two walk files,
// the second with every marked gap longer (lengthen.py), at windows beside marked gaps, and names what differs.
// With 20 kb added nothing may, so any difference exits 1. A window lists only the gaps over it, so a haplotype whose
// contig has another between the pieces the window holds is left out of what the reader is asked
// Usage: node compare.mjs <gfa-tabix checkout, built> <bandage-core checkout, built> same.walks.gz long.walks.gz REF [seconds] [seed]
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const [reader, core, sameFile, longFile, reference, seconds = '40', first = '1'] = process.argv.slice(2)
const { WalkFile, calledOver, structuralForms } = await import(resolve(reader, 'esm/index.js'))
const from = name => import(resolve(core, 'dist', name))
const { loadGraph } = await from('pipeline.js')
const { foldThreads } = await from('threadFold.js')
const { foldThreadRuns } = await from('threadFoldRuns.js')
const { haplotypeStructures } = await from('structures/structures.js')
const same = new WalkFile({ walksPath: sameFile })
const long = new WalkFile({ walksPath: longFile })
const gaps = execFileSync('sh', ['-c', 'gzip -dc "$1" | grep -a "nBp:i:" | sort -u', 'sh', sameFile], { maxBuffer: 2 ** 30 })
  .toString().trim().split('\n').map(line => line.split('\t')).filter(c => c[0].startsWith(reference))

const starts = Map.groupBy(gaps, c => c[4])
starts.forEach((rows, name) => starts.set(name, rows.map(c => +c[5])))

let seed = +first
const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
const ALONG_CONTIG = new Set(['starts', 'ends', 'start', 'end', 'missingBp', 'nBp'])
const drawn = fold => fold.folded && {
  events: fold.events.map(e => JSON.stringify(e, (key, value) => (ALONG_CONTIG.has(key) ? undefined : value))).sort(),
  graph: [fold.graph.nodes.length, fold.graph.nodes.reduce((sum, n) => sum + n.length, 0), fold.graph.edges.length, fold.graph.paths.length],
  breaks: (fold.graph.threadFold?.breaks ?? []).map(b => `${b.haplotype} ${b.at}`).sort(),
  gaps: (fold.graph.threadFold?.gaps ?? []).map(g => `${g.haplotype} ${g.start}`).sort(),
}
const haplotypeOf = name => name.split('#').slice(0, 2).join('#')
// the haplotypes whose contig has a gap the cut doesn't list between the pieces it holds
function withGapUnseen({ fragments, departures }) {
  const held = new Map()
  const hold = (name, start, end) => {
    const [lo, hi] = held.get(name) ?? [start, end]
    held.set(name, [Math.min(lo, start), Math.max(hi, end)])
  }
  fragments.forEach(f => hold(f.name, f.hapStart, f.hapEnd))
  departures.forEach(d => hold(d.name, d.hapStart, d.hapStart + d.ownBp))
  const listed = new Set(departures.map(d => `${d.name} ${d.hapStart}`))
  return new Set([...held].filter(([name, [lo, hi]]) =>
    (starts.get(name) ?? []).some(at => at >= lo && at < hi && !listed.has(`${name} ${at}`))).map(([name]) => haplotypeOf(name)))
}
async function read(file, unseen, refName, start, end, belowBp) {
  const graph = loadGraph((await file.getCutForRange(refName, start, end)).tables(), 'x', { referencePath: refName })
  const structures = haplotypeStructures(graph, belowBp)
  const haplotypes = (await file.getFormsForRange(refName, start, end)).filter(h => !unseen.has(h.haplotype))
  const forms = structuralForms(haplotypes, { window: { start, end }, minCarriers: 1 })
  return {
    cut: drawn(foldThreads(graph, belowBp)),
    runs: drawn(foldThreadRuns(await file.getRunsForRange(refName, start, end), belowBp)),
    structures: structures?.variants.map(v => [v.kind, v.start, v.end, v.insertedBp, v.deletedBp, v.haplotypeNames].join(' ')).sort(),
    departures: haplotypes.map(h => [h.haplotype, h.covered, h.departures.filter(d => d.loaded !== false)]),
    forms: forms.forms.map(f => [f.key, f.members]),
    calls: haplotypes.map(h => Array.from({ length: 50 }, (_, i) => +calledOver(h, start + ((end - start) * i) / 50, start + ((end - start) * i) / 50 + 1)).join('')),
  }
}

const counts = {}
const count = what => (counts[what] = (counts[what] ?? 0) + 1)
const stop = Date.now() + +seconds * 1000
while (Date.now() < stop) {
  const gap = gaps[Math.floor(random() * gaps.length)]
  const size = [40e3, 150e3, 400e3, 1e6][Math.floor(random() * 4)]
  const start = Math.max(0, Math.floor(+gap[random() < 0.5 ? 8 : 11] - random() * size))
  const window = [gap[0], start, start + size, size / 100]
  const [a, b] = await same.getCutForRange(...window.slice(0, 3)).then(withGapUnseen)
    .then(unseen => Promise.all([read(same, unseen, ...window), read(long, unseen, ...window)])).catch(error => [error.name])
  if (b === undefined) {
    count(`not read, ${a}`)
    continue
  }
  count('windows')
  for (const part of Object.keys(a)) {
    if (part === 'runs' && !a.runs !== !b.runs) {
      count('runs: one is folded from its cut')
    } else if (JSON.stringify(a[part]) !== JSON.stringify(b[part])) {
      count(`${part} DIFFER`)
      console.log(`${part} differ at ${gap[0]}:${start}-${start + size}`)
    }
  }
}
console.log(counts)
process.exitCode = Object.keys(counts).some(what => what.endsWith('DIFFER')) ? 1 : 0

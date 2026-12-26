// C4's copies as a loop and as rows, for three chromosomes of the pggb graph the human page draws.
//
//   node trace-c4.mjs <jb2hubs pangenome-config dir> <out.json>
//
// The loop is bandage-core's drawing of c4/loop.gfa.gz. Each path is found in its own assembly by
// its bases, so a point on the loop, a point on the row and a gene share one coordinate.
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

import { laidOutGraph } from '@jbrowse/bandage-core'

const [config, out] = process.argv.slice(2)
const CHROMOSOMES = [
  { path: 'HG00438#2#chr6', assembly: 'HG00438.2', seq: 'CM089191.1', start: 31889585, end: 31962884 },
  { path: 'GRCh38#0#chr6', assembly: 'hg38', seq: 'chr6', start: 31961035, end: 32067074 },
  { path: 'HG04157#1#chr6', assembly: 'HG04157.1', seq: 'CM088414.1', start: 32003639, end: 32129679 },
]
const STEP_BP = 150

const bases = async ({ seq, start, end }) => {
  if (seq.startsWith('chr')) {
    const url = `https://api.genome.ucsc.edu/getData/sequence?genome=hg38;chrom=${seq};start=${start};end=${end}`
    return (await (await fetch(url)).json()).dna.toUpperCase()
  }
  const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=nuccore&id=${seq}&seq_start=${start + 1}&seq_stop=${end}&rettype=fasta&retmode=text`
  return (await (await fetch(url)).text()).split('\n').slice(1).join('').toUpperCase()
}
const bed = name =>
  readFileSync(`${config}/hprc-grch38/${name}`, 'utf8')
    .trim()
    .split('\n')
    .map(l => l.split('\t'))

const gfa = gunzipSync(readFileSync(`${config}/c4/loop.gfa.gz`)).toString()
const segments = new Map()
const paths = new Map()
for (const line of gfa.split('\n')) {
  const c = line.split('\t')
  if (c[0] === 'S') segments.set(c[1], c[2].toUpperCase())
  if (c[0] === 'P') paths.set(c[1], c[2].split(','))
}
const spec = JSON.parse(readFileSync(`${config}/c4/loop.figure.json`, 'utf8'))
delete spec.data
const { graph, layout } = await laidOutGraph(gfa, 'c4', spec)
const place = new Map(
  graph.nodes.map(n => [
    String(n.id).replace(/[+-]$/, ''),
    layout.nodePositions.get?.(n.id) ?? layout.nodePositions[n.id],
  ]),
)
const turn = s =>
  [...s]
    .reverse()
    .map(b => ({ A: 'T', C: 'G', G: 'C', T: 'A' })[b] ?? b)
    .join('')
const xy = p => (Array.isArray(p) ? p : [p.x, p.y])

const result = await Promise.all(
  CHROMOSOMES.map(async chromosome => {
    const steps = paths.get(chromosome.path)
    let bp = 0
    let sequence = ''
    const points = []
    for (const step of steps) {
      const id = step.slice(0, -1)
      const back = step.endsWith('-')
      const s = segments.get(id)
      sequence += back ? turn(s) : s
      const line = back ? [...place.get(id)].reverse() : place.get(id)
      line.forEach((p, i) => points.push([bp + (s.length * i) / Math.max(1, line.length - 1), ...xy(p)]))
      bp += s.length
    }
    const found = (await bases(chromosome)).indexOf(sequence)
    if (found < 0) throw new Error(`${chromosome.path}: its bases are not in ${chromosome.seq}`)
    const offset = chromosome.start + found
    const line = []
    for (let s = 0, i = 0; s <= bp; s += STEP_BP) {
      while (i < points.length - 2 && points[i + 1][0] < s) i++
      const [a, b] = [points[i], points[i + 1]]
      const k = b[0] > a[0] ? Math.min(1, (s - a[0]) / (b[0] - a[0])) : 0
      line.push([s, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k].map(v => Math.round(v * 100) / 100))
    }
    const units = bed(`${chromosome.assembly}.c4-units.bed`).map(c => [
      Number(c[1]) - offset,
      Number(c[2]) - offset,
      c[3],
    ])
    const genes = bed(`${chromosome.assembly}.c4-genes.bed`).map(c => ({
      name: c[3],
      start: Number(c[1]) - offset,
      end: Number(c[2]) - offset,
      exons: c[11]
        .split(',')
        .filter(Boolean)
        .map((s, i) => [Number(c[1]) - offset + Number(s), Number(c[10].split(',')[i])]),
    }))
    return { name: chromosome.path.split('#').slice(0, 2).join('#'), bp, line, units, genes }
  }),
)
writeFileSync(out, JSON.stringify(result))
for (const r of result)
  console.log(
    r.name,
    r.bp,
    'points',
    r.line.length,
    'units',
    JSON.stringify(r.units),
    r.genes.map(g => `${g.name}@${g.start}-${g.end}`).join(' '),
  )

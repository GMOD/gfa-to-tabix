// Who makes the jump at FCGR, and which genes each of them has by its own assembly.
//
//   node trace-fcgr.mjs <jb2hubs>/website/pangenome-config <out.json>
//
// The graph says who jumps and nothing else. The genes are from fcgr/haplotypes.tsv, which fcgrGenes.py names from
// each assembly's own bases.
import { readFileSync, writeFileSync } from 'node:fs'

import { WalkFile } from '@gmod/gfa-tabix'

import { FCGR, WALKS } from './locus.mjs'

const [config, out] = process.argv.slice(2)
const lines = path => readFileSync(`${config}/${path}`, 'utf8').trim().split('\n').filter(l => l[0] !== '#').map(l => l.split('\t'))
const [head, ...rows] = lines('fcgr/haplotypes.tsv')
const own = new Map(rows.map(r => [r[0], Object.fromEntries(head.map((h, i) => [h, r[i]]))]))
const genes = lines('hprc-grch38/hg38.fcgr-genes.gff3')
  .filter(l => l[2] === 'gene')
  .map(l => ({ name: l[8].match(/Name=([^;]+)/)[1], start: Number(l[3]) - 1, end: Number(l[4]) }))
// a jump is told from either of its ends, so a narrow window at one is enough
const cut = await new WalkFile({ walksUrl: WALKS }).getCutForRange(FCGR.chrom, FCGR.start - 2000, FCGR.start + 2000)
const near = (a, b) => Math.abs(a - b) < 1000
const jumps = new Set(
  cut.departures
    .filter(d => near(d.leavePos, FCGR.start) && near(d.rejoinPos, FCGR.end) && d.ownBp < 1000)
    .map(d => d.name.split('#').slice(0, 2).join('#')),
)
const chromosomes = [...jumps].sort().map(name => {
  const r = own.get(name)
  if (!r) throw new Error(`no genes are named for ${name}`)
  return { name, genes: r.genes.split(/; | \| /), split: r.genes.includes(' | ') }
})
writeFileSync(out, JSON.stringify({ ...FCGR, genes, chromosomes }))
const tally = {}
for (const c of chromosomes) tally[c.genes.join(' ') + (c.split ? ' (split)' : '')] = (tally[c.genes.join(' ') + (c.split ? ' (split)' : '')] ?? 0) + 1
console.log(chromosomes.length, 'jump', tally)

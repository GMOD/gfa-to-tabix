// How many copies of the DNA a route jumps over each chromosome has, read from its own assembly.
//
//   node count-copies.mjs <cache dir> <out.json> [shard/shards]
//
// The graph says who jumps, and where on each contig to look. The count takes nothing else from it, and nothing
// from an annotation: it is the median number of times the jumped stretch's 31-letter words are in the contig's
// own bases near by, at least the jump's own length to each side. A word counts only where GRCh38 has it as often as it
// has the stretch. For an inversion it asks which strand the words inside are on, and which those either side are on.
// A shard reads its part of the chromosomes into the cache and stops there; the last run, with none, writes <out.json>.
import { writeFileSync } from 'node:fs'

import { count } from './copy-counter.mjs'
import { JUMPS, TURNS } from './locus.mjs'

const [cache, out, shard] = process.argv.slice(2)
const result = await count(JUMPS, TURNS, cache, shard)
if (!result) process.exit()
writeFileSync(out, JSON.stringify(result))
for (const [name, list] of Object.entries(result.turns)) {
  const people = list.filter(c => c.name !== 'CHM13#0')
  console.log(
    name,
    people.length,
    'inside against both sides',
    people.filter(c => c.before === c.after && c.inside === -c.before).length,
    'with them',
    people.filter(c => c.before === c.after && c.inside === c.before).length,
    'least agreement of words',
    Math.min(...people.map(c => c.least)).toFixed(3),
  )
}
for (const [name, { copies, chromosomes }] of Object.entries(result).filter(([n]) => n !== 'turns')) {
  const t = {}
  for (const c of chromosomes) {
    const k = `${c.jumps ? 'jumps' : 'does not jump'}, ${c.copies} of ${copies}`
    t[k] = (t[k] ?? 0) + 1
  }
  const between = chromosomes.filter(c => copies === 1 && c.has > 0.1 && c.has < 0.9)
  console.log(
    name,
    chromosomes.length,
    JSON.stringify(t),
    'CHM13:',
    JSON.stringify(chromosomes.find(c => c.name === 'CHM13#0')),
    'has part:',
    between.map(c => `${c.name} ${c.has}${c.jumps ? ' jumps' : ''}`).join(', '),
  )
}

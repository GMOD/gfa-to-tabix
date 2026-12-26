// Counts copies, as count-copies.mjs does, for every human deletion of the known-variants table that is read from the
// walk file, and prints the table's number beside the count.
//
//   node count-table.mjs <known-variants.tsv> <cache dir> <out.json> [shard/shards]
import { readFileSync, writeFileSync } from 'node:fs'

import { count } from './copy-counter.mjs'

const [table, cache, out, shard] = process.argv.slice(2)
const rows = readFileSync(table, 'utf8')
  .split('\n')
  .filter(l => l && !l.startsWith('#'))
  .map(l => l.split('\t'))
const loci = rows
  .filter(r => r[0] === 'human' && r[5] === 'deleted' && r[4] !== 'tier')
  .map(r => ({
    name: `${r[1].split('#')[2]}:${r[6]}-${r[7]}`,
    chrom: r[1].split('#')[2],
    start: Number(r[6]),
    end: Number(r[7]),
    near: 60_000,
    said: Number(r[8]),
    what: r[10],
  }))
const result = await count(loci, [], cache, shard)
if (!shard) {
  const list = loci.map(l => {
    const { copies, chromosomes } = result[l.name]
    const jumps = chromosomes.filter(c => c.jumps)
    return {
      ...l,
      copies,
      jump: jumps.length,
      lost: jumps.filter(c => c.copies < copies).length,
      lostNoJump: chromosomes.filter(c => !c.jumps && c.copies < copies).length,
    }
  })
  writeFileSync(out, JSON.stringify(list))
  for (const l of list)
    console.log(
      [
        l.lost === l.said ? 'same ' : 'DIFFERS',
        l.name,
        `table ${l.said}`,
        `counted ${l.lost}`,
        `jump ${l.jump}`,
        `reference has ${l.copies}`,
        `fewer without a jump ${l.lostNoJump}`,
        l.what.slice(0, 60),
      ].join('  '),
    )
}

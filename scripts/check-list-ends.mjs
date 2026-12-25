#!/usr/bin/env node
// Holds each end of a coarse tier's listed changes (coarse-tier-lists/) to the
// alignment in the walk file its track draws: fails an end that rests on a stray
// match, a few bases a genome's walk happens to share with the reference past the
// place its alignment stops.
//
// At each listed end it takes every walk's runs of reference that stop or start
// within 5 bp, or within 1 kb where none is that near: a listed end within 1 kb of
// another change is given as that one's. The end is stray where most of those runs
// match under 100 bp. For a stray end it prints where those genomes' longer runs
// stop, which is the place to compare with the line's source.
//
// "none" is an end no walk stops at. It passes, as a line can come from an assembly
// or a paper and the graph's walks be cut elsewhere.
//
// Usage: check-list-ends.mjs <list.tsv> <walks.gz path or url>
// Run it through check-list-ends.sh, which has the published reader installed.
// Exits 1 where an end is stray, 2 where a window cannot be read.
import { readFileSync } from 'node:fs'
import { WalkFile } from '@gmod/gfa-tabix'

const HALF = 6000
const JOIN = 200
const REAL = 100
const AT = 5
const NEAR = 1000

const [list, walks] = process.argv.slice(2)
if (!list || !walks) {
  console.error('usage: check-list-ends.mjs <list.tsv> <walks.gz path or url>')
  process.exit(2)
}
const file = new WalkFile(
  /^https?:/.test(walks) ? { walksUrl: walks } : { walksPath: walks },
)
const ends = readFileSync(list, 'utf8')
  .split('\n')
  .filter(l => l && !l.startsWith('#'))
  .flatMap(l => {
    const [sequence, start, end, kind, , source] = l.split('\t')
    const chrom = sequence.split('#').at(-1)
    return [
      { chrom, side: 'start', at: Number(start), kind, source },
      { chrom, side: 'end', at: Number(end), kind, source },
    ]
  })

// each walk's stretches of reference over the window, joined across under JOIN bp
function runsOf({ nodes, walks: w }, walk) {
  const runs = []
  for (let s = w.offsets[walk]; s < w.offsets[walk + 1]; s++) {
    const n = w.steps[s]
    if (nodes.ranks[n] === 0 && !nodes.placeholders?.[n]) {
      const a = nodes.starts[n]
      const b = a + nodes.lengths[n]
      const forward = !w.reversed[s]
      const q = runs.at(-1)
      const gap = q && (forward ? a - q.b : q.a - b)
      if (q && q.forward === forward && gap >= 0 && gap <= JOIN) {
        q.a = Math.min(q.a, a)
        q.b = Math.max(q.b, b)
        q.bp += b - a
      } else {
        runs.push({ forward, a, b, bp: b - a })
      }
    }
  }
  return runs
}

const median = values => values.toSorted((x, y) => x - y)[values.length >> 1]

async function check({ chrom, side, at, kind, source }) {
  const { tables } = await file.getGraphForRange(chrom, at - HALF, at + HALF)
  const near = []
  const byGenome = new Map()
  for (const [i, name] of tables.walks.names.entries()) {
    const genome = name.split('#').slice(0, 2).join('#')
    for (const { a, b, bp } of runsOf(tables, i)) {
      for (const [edge, stops] of [[a, false], [b, true]]) {
        if (bp >= REAL) {
          byGenome.set(genome, [...(byGenome.get(genome) ?? []), { edge, stops }])
        }
        if (Math.abs(edge - at) <= NEAR) {
          near.push({ genome, edge, bp, off: Math.abs(edge - at) })
        }
      }
    }
  }
  const exact = near.filter(h => h.off <= AT)
  const held = exact.length > 0 ? exact : near
  const place = `${chrom}:${at} ${kind} ${side}`
  if (held.length === 0) {
    return { stray: false, line: `none   ${place}: no walk stops within 1 kb` }
  }
  const typical = median(held.map(h => h.bp))
  const stray = typical < REAL
  const inside = edge => edge > at - HALF + NEAR && edge < at + HALF - NEAR
  const places = stray
    ? Map.groupBy(
        held
          .filter(h => h.bp < REAL)
          .flatMap(h => byGenome.get(h.genome) ?? [])
          .filter(r => inside(r.edge)),
        r => r.edge,
      )
    : new Map()
  const longer = [...places]
    .toSorted((x, y) => y[1].length - x[1].length)
    .slice(0, 3)
    .map(([edge, r]) => `${edge} (${r.length})`)
    .join(', ')
  return {
    stray,
    line: `${stray ? 'STRAY ' : 'ok     '}${place}: ${held.length} runs stop here, typically ${typical} bp${stray ? `; the same genomes' longer runs stop at ${longer || 'no place within 5 kb'}; source: ${source}` : ''}`,
  }
}

const results = Array.from({ length: ends.length })
let next = 0
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (next < ends.length) {
      const i = next++
      results[i] = await check(ends[i]).catch(e => ({
        failed: true,
        line: `UNREAD ${ends[i].chrom}:${ends[i].at}: ${e}`,
      }))
    }
  }),
)
for (const { line } of results) {
  console.log(line)
}
const stray = results.filter(r => r.stray).length
const unread = results.filter(r => r.failed).length
console.log(
  `${results.length} ends of ${list}: ${stray} rest on a stray match, ${unread} unread`,
)
process.exitCode = unread > 0 ? 2 : stray > 0 ? 1 : 0

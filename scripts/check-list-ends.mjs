#!/usr/bin/env node
// Holds each end of a coarse tier's listed changes (coarse-tier-lists/) to the
// alignment in the walk file its track draws. Two rules:
//
// STRAY  an end rests on a few bases a genome's walk happens to share with the
//        reference past the place its alignment stops. At each end it takes every
//        walk's runs of reference that stop or start within 5 bp, or within 1 kb where
//        none is that near: a listed end within 1 kb of another change is given as that
//        one's. The end is stray where most of those runs match under 100 bp, and the
//        line says where those genomes' longer runs stop.
// TURN   an inversion's end is not where its carriers turn. It has to lie between the
//        last base they read forward and the first they read backwards, give or take
//        that 1 kb, and no more than half of them may read against that. A carrier is a genome whose walks read the
//        reference backwards at two or three of the places a quarter, a half and three
//        quarters of the way through, and that carries no listed inversion around this
//        one. It is against an end where it reads only
//        backwards 1 kb outside it, so that the drawn change stops short, or only forward
//        1 kb inside, so that it runs too long. One that reads neither there, or both, as
//        in a repeat, is not.
//
// "none" is an end no walk stops at. The first rule passes it, as a line can come from an
// assembly or a paper and the graph's walks be cut elsewhere.
//
// Usage: check-list-ends.mjs <list.tsv> <walks.gz path or url>
// Run it through check-list-ends.sh, which has the published reader installed.
// Exits 1 where an end fails, 2 where a window cannot be read.
import { readFileSync } from 'node:fs'
import { WalkFile } from '@gmod/gfa-tabix'

const HALF = 6000
const JOIN = 200
const REAL = 100
const AT = 5
const NEAR = 1000
// how much reference beside an end says which way a walk reads there
const BESIDE = 200
const PROBE = 5000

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
    const change = {
      chrom: sequence.split('#').at(-1),
      start: Number(start),
      end: Number(end),
      kind,
      source,
    }
    return [
      { ...change, side: 'start', at: change.start },
      { ...change, side: 'end', at: change.end },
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

const genomeOf = name => name.split('#').slice(0, 2).join('#')

// which ways each genome reads the reference from a to b, by REAL bp or more of it
function readings(tables, a, b) {
  const bp = new Map()
  for (const [i, name] of tables.walks.names.entries()) {
    const read = bp.get(genomeOf(name)) ?? { forward: 0, backwards: 0 }
    bp.set(genomeOf(name), read)
    for (const run of runsOf(tables, i)) {
      const inside = Math.min(run.b, b) - Math.max(run.a, a)
      read[run.forward ? 'forward' : 'backwards'] += Math.max(0, inside)
    }
  }
  return new Map(
    [...bp].map(([genome, { forward, backwards }]) => [
      genome,
      { forward: forward >= REAL, backwards: backwards >= REAL },
    ]),
  )
}

const carriersOf = new Map()
function backwardsThrough({ chrom, start, end }) {
  const key = `${chrom}:${start}-${end}`
  if (!carriersOf.has(key)) {
    carriersOf.set(
      key,
      Promise.all(
        [1, 2, 3].map(async quarter => {
          const at = Math.round(start + ((end - start) * quarter) / 4)
          const probe = [at - PROBE, at + PROBE]
          const { tables } = await file.getGraphForRange(chrom, ...probe)
          return readings(tables, ...probe)
        }),
      ).then(probes => {
        const genomes = new Set(probes.flatMap(probe => [...probe.keys()]))
        return [...genomes].filter(
          genome =>
            probes.filter(probe => probe.get(genome)?.backwards).length >= 2,
        )
      }),
    )
  }
  return carriersOf.get(key)
}

// a carrier of a listed inversion that holds this one whole reads backwards through
// both, and is that one's
async function carriers(change) {
  const { chrom, start, end } = change
  const around = ends.filter(
    o =>
      o.side === 'start' &&
      o.kind === 'inversion' &&
      o.chrom === chrom &&
      o.start <= start &&
      o.end >= end &&
      o.end - o.start > end - start,
  )
  const [own, ...others] = await Promise.all(
    [change, ...around].map(backwardsThrough),
  )
  const theirs = new Set(others.flat())
  return own.filter(genome => !theirs.has(genome))
}

// an inversion's end against the places its carriers turn
async function turn(tables, change) {
  const { chrom, side, at } = change
  const beside = away => {
    const first = side === 'start' ? at - away : at + away
    const next = first + Math.sign(first - at) * BESIDE
    return readings(tables, Math.min(first, next), Math.max(first, next))
  }
  const genomes = await carriers(change)
  const outside = beside(NEAR)
  const inside = beside(-NEAR)
  const only = (read, way, other) => !!read?.[way] && !read[other]
  const short = genomes.filter(g =>
    only(outside.get(g), 'backwards', 'forward'),
  ).length
  const long = genomes.filter(g =>
    only(inside.get(g), 'forward', 'backwards'),
  ).length
  const against = genomes.filter(
    g =>
      only(outside.get(g), 'backwards', 'forward') ||
      only(inside.get(g), 'forward', 'backwards'),
  ).length
  const off = genomes.length === 0 || against * 2 > genomes.length
  return {
    off,
    line: `${off ? 'TURN   ' : 'turns  '}${chrom}:${at} inversion ${side}: of ${genomes.length} carriers, ${short} still read backwards outside it and ${long} forward inside it`,
  }
}

const median = values => values.toSorted((x, y) => x - y)[values.length >> 1]

function check(tables, { chrom, side, at, kind, source }) {
  const near = []
  const byGenome = new Map()
  for (const [i, name] of tables.walks.names.entries()) {
    const genome = genomeOf(name)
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

async function checked(end) {
  const { chrom, at } = end
  try {
    const { tables } = await file.getGraphForRange(chrom, at - HALF, at + HALF)
    const stops = check(tables, end)
    return end.kind === 'inversion'
      ? [stops, await turn(tables, end)]
      : [stops]
  } catch (e) {
    return [{ failed: true, line: `UNREAD ${chrom}:${at}: ${e}` }]
  }
}

const byEnd = Array.from({ length: ends.length })
let next = 0
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (next < ends.length) {
      const i = next++
      byEnd[i] = await checked(ends[i])
    }
  }),
)
const results = byEnd.flat()
for (const { line } of results) {
  console.log(line)
}
const stray = results.filter(r => r.stray).length
const off = results.filter(r => r.off).length
const unread = results.filter(r => r.failed).length
console.log(
  `${ends.length} ends of ${list}: ${stray} rest on a stray match, ${off} are not where the carriers turn, ${unread} unread`,
)
process.exitCode = unread > 0 ? 2 : stray + off > 0 ? 1 : 0

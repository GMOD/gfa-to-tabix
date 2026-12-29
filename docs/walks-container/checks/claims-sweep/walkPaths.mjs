// walkPaths.mjs: each haplotype's path over a window, step by step, read from the walk file's own rows as
// docs/walks-format.md states them, with none of @gmod/gfa-tabix, whose decoding the page is built on. For what a check
// has to count from the paths themselves (stripTruth.mjs).
//
// A contig of a haplotype's is its visits and its jumps, each with where it starts on the contig (`at`):
//   { from, to, back, at }  a node of the reference that it walks, 0-based, `back` where it does so against the reference's way
//   { own, at }             a node off the reference, of `own` bases
//   { leave, leaveBack, rejoin, rejoinBack, own, n, at }
//                           where it leaves the reference in one tile and comes back to it in another, with `own` bases
//                           between, `n` of them N: an assembly's placeholder for what it lacks
// It has what the tiles over the window hold, and every jump that starts, ends or passes there.
import { openSync, readFileSync, readSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const half = token => Math.floor(token / 2)
// a list of handles, each after the first as its difference from the one before
const handles = (column, from = 0) => {
  let last = from
  const out = (column === '.' ? [] : column.split(',')).map(token => {
    last += half(Number(token))
    return 2 * last + (Number(token) - 2 * half(Number(token)))
  })
  return [out, last]
}
const flipped = ([entry, interior, exit]) => [exit === undefined ? undefined : exit ^ 1, interior.toReversed().map(h => h ^ 1), entry === undefined ? undefined : entry ^ 1]

// The reference through a tile, node by node
const referenceOf = rows =>
  rows
    .filter(r => r[3] === 'ref')
    .toSorted((a, b) => a[6] - b[6])
    .flatMap(r => {
      let at = Number(r[6])
      const lengths = r[10].split(',').map(Number)
      return handles(r[9])[0].map((handle, i) => ({ handle, length: lengths[i], start: (at += lengths[i]) - lengths[i] }))
    })

// A unit's walk rows over a tile's reference, each as its steps: [reference start, length, backwards] or [undefined, length]
function piecesOf(rows, line) {
  const places = Map.groupBy(line.keys(), i => half(line[i].handle))
  const lengthOf = new Map()
  const routes = []
  let last = 0
  for (const r of rows) {
    if (r[3] === 'nodes') {
      let node = 0
      const lengths = r[5].split(',')
      for (const [i, by] of r[4].split(',').entries()) lengthOf.set((node += Number(by)), Number(lengths[i]))
    } else if (r[3] === 'route') {
      const parts = []
      for (const column of r.slice(4, 7)) {
        const [list, to] = handles(column, last)
        parts.push(list)
        last = to
      }
      routes.push([parts[0][0], parts[1], parts[2][0]])
    }
  }
  const off = interior => interior.map(h => [undefined, lengthOf.get(half(h))])
  return rows
    .filter(r => r[3] === 'walk')
    .map(r => {
      const [first, place = '0'] = r[9].split('@')
      let handle = Number(first)
      let at = places.get(half(handle))[Number(place)]
      const on = () => [line[at].start, line[at].length, line[at].handle !== handle]
      let route = 0
      const taken = (r[10] === '.' ? [] : r[10].split(',')).map(choice => {
        const [, token, leaveAt, landAt] = /^(-?\d+)(?::(\d+))?(?:@(\d+))?$/.exec(choice)
        route += half(Number(token))
        return { route: Number(token) - 2 * half(Number(token)) ? flipped(routes[route]) : routes[route], leaveAt, landAt }
      })
      const steps = taken[0] && taken[0].route[0] === undefined ? off(taken.shift().route[1]) : []
      steps.push(on())
      const onward = () => {
        const step = line[at].handle === handle ? 1 : -1
        at += step
        handle = step === 1 ? line[at].handle : line[at].handle ^ 1
        steps.push(on())
      }
      for (const { route: [entry, interior, exit], leaveAt, landAt } of taken) {
        while (leaveAt === undefined ? handle !== entry : at !== places.get(half(entry))[Number(leaveAt)]) onward()
        steps.push(...off(interior))
        if (exit !== undefined) {
          const here = at
          at = landAt === undefined ? places.get(half(exit)).toSorted((a, b) => Math.abs(a - here) - Math.abs(b - here) || b - a)[0] : places.get(half(exit))[Number(landAt)]
          handle = exit
          steps.push(on())
        }
      }
      while (steps.length < Number(r[8])) onward()
      return { path: r[4], line: Number(r[5]), piece: Number(r[7]), at: Number(r[6]), steps }
    })
}

const visitsOf = pieces =>
  pieces
    .toSorted((a, b) => a.at - b.at)
    .flatMap(p => {
      let at = p.at
      return p.steps.map(([start, length, back]) => {
        at += length
        return start === undefined ? { own: length, at: at - length } : { from: start, to: start + length, back, at: at - length }
      })
    })

export function walkPaths(file) {
  const remote = /^https?:/.test(file)
  const local = remote ? undefined : openSync(file)
  const bytes = async (offset, length) => {
    if (remote) {
      const answer = await fetch(file, { headers: { range: `bytes=${offset}-${offset + length - 1}` } })
      if (answer.status !== 206) throw new Error(`${file} answers ${answer.status}`)
      return Buffer.from(await answer.arrayBuffer())
    }
    const out = Buffer.alloc(length)
    readSync(local, out, 0, length, offset)
    return out
  }
  const linesAt = async (offset, length) =>
    gunzipSync(await bytes(offset, length))
      .toString()
      .split('\n')
      .filter(Boolean)
      .map(l => l.split('\t'))
  const directory = (async () => {
    const text = remote ? await (await fetch(`${file}.idx`)).text() : readFileSync(`${file}.idx`, 'utf8')
    return text.split('\n').filter(Boolean).map(l => l.split('\t'))
  })()
  const tables = new Map()
  const tableOf = async sequence => {
    const row = (await directory).find(([name]) => name === sequence)
    if (!row) throw new Error(`${file} has no ${sequence}`)
    return (await linesAt(Number(row[1]), Number(row[2]))).slice(1).map(c => ({ start: Number(c[2]), end: Number(c[3]), kind: c[4], name: c[5], offset: Number(c[6]), length: Number(c[7]) }))
  }
  // every path with a step on the window's tiles or a jump over them, by haplotype
  return async (sequence, start, end) => {
    if (!tables.has(sequence)) tables.set(sequence, tableOf(sequence))
    const table = await tables.get(sequence)
    const loaded = u => linesAt(u.offset, u.length).then(rows => ({ ...u, rows: rows.slice(1) }))
    const read = await Promise.all(table.filter(u => u.start <= end && u.end >= start && (u.kind === 'tile' || u.kind === 'departures')).map(loaded))
    const tiles = read.filter(u => u.kind === 'tile')
    // of a tile too large to send whole, the pieces moved to its detail units
    const moved = t => new Set(t.rows.filter(r => r[3] === 'abridged').map(r => `${t.name}:${r[10]}`))
    const details = await Promise.all(tiles.flatMap(t => table.filter(u => u.kind === 'detail' && moved(t).has(u.name)).map(async u => ({ ...(await loaded(u)), tile: t }))))
    const rows = new Map(read.filter(u => u.kind === 'departures').flatMap(u => u.rows.map(r => [r.join('\t'), r])))
    const jumps = Map.groupBy([...rows.values()], r => r[4])
    const pieces = Map.groupBy([...tiles.map(t => [t.rows, t]), ...details.map(d => [d.rows, d.tile])].flatMap(([own, t]) => piecesOf(own, referenceOf(t.rows))), p => p.path)
    const paths = new Map()
    for (const path of new Set([...pieces.keys(), ...jumps.keys()])) {
      const haplotype = path.split('#').slice(0, 2).join('#')
      const jump = (jumps.get(path) ?? []).map(c => ({
        at: Number(c[5]),
        own: Number(c[6]),
        n: Number(c.slice(15).find(tag => tag.startsWith('nBp:i:'))?.slice('nBp:i:'.length) ?? 0),
        leave: Number(c[8]),
        leaveBack: c[9] === '-',
        rejoin: Number(c[11]),
        rejoinBack: c[12] === '-',
      }))
      paths.set(haplotype, [...(paths.get(haplotype) ?? []), { path, visits: visitsOf(pieces.get(path) ?? []), jumps: jump }])
    }
    return { paths, loaded: { start: Math.min(...tiles.map(t => t.start)), end: Math.max(...tiles.map(t => t.end)) } }
  }
}

// Reads the hosted walk file as a viewer does and writes what the film says about its bytes.
//
//   node trace-file.mjs <out.json>
//
// The numbers come from the file: where each chromosome's units lie, chr1's units, what the
// two tiles over RHD hold, and the requests @gmod/gfa-tabix makes for the window.
import { writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

import { WalkFile } from '@gmod/gfa-tabix'
import { RemoteFile } from 'generic-filehandle2'

import { DELETION, PEOPLE, WALKS, WINDOW } from './locus.mjs'

const out = process.argv[2]

class Logged {
  constructor(url, name, log) {
    this.file = new RemoteFile(url)
    this.name = name
    this.log = log
  }
  async read(length, position, opts) {
    const bytes = await this.file.read(length, position, opts)
    this.log.push({ file: this.name, at: position, n: bytes.length })
    return bytes
  }
  async readFile(opts) {
    const bytes = await this.file.readFile(opts)
    this.log.push({ file: this.name, at: 0, n: bytes.length })
    return bytes
  }
  stat() {
    return this.file.stat()
  }
  async close() {}
}

const range = async (at, n) => {
  const res = await fetch(WALKS, { headers: { range: `bytes=${at}-${at + n - 1}` } })
  return Buffer.from(await res.arrayBuffer())
}

const requests = []
const file = new WalkFile({
  walksFilehandle: new Logged(WALKS, 'walks', requests),
  idxFilehandle: new Logged(`${WALKS}.idx`, 'idx', requests),
})
const [idx, cut] = await Promise.all([
  fetch(`${WALKS}.idx`).then(r => r.text()),
  file.getCutForRange(WINDOW.chrom, WINDOW.start, WINDOW.end),
])

const bytes = Number(idx.match(/\tbytes:i:(\d+)/)[1])
const chroms = idx
  .split('\n')
  .filter(l => /^GRCh38#0#chr[0-9XYM]+\t/.test(l))
  .map(l => l.split('\t'))
  .map(([name, at, n]) => ({ name: name.split('#')[2], tableAt: Number(at), tableN: Number(n) }))
  .sort((a, b) => a.tableAt - b.tableAt)
const chrom = chroms.find(c => c.name === WINDOW.chrom)
const units = gunzipSync(await range(chrom.tableAt, chrom.tableN))
  .toString()
  .split('\n')
  .filter(l => l.startsWith('#entry'))
  .map(l => l.split('\t'))
  .map(c => ({ start: Number(c[2]), end: Number(c[3]), kind: c[4], at: Number(c[6]), n: Number(c[7]) }))

const over = units.filter(u => u.start < WINDOW.end + 1000 && u.end > WINDOW.start - 1000)
const tiles = await Promise.all(
  over.map(async u => {
    const text = gunzipSync(await range(u.at, u.n)).toString()
    const rows = text
      .trim()
      .split('\n')
      .slice(1)
      .map(l => l.split('\t'))
    const of = kind => rows.filter(r => r[3] === kind)
    const walks = of('walk')
    return {
      ...u,
      textBytes: text.length,
      walks: walks.length,
      routes: of('route').length,
      refSteps: Number(of('ref')[0]?.[8] ?? 0),
      steps: walks.reduce((sum, r) => sum + Number(r[8]), 0),
      choices: walks.reduce((sum, r) => sum + (r[10] === '.' ? 0 : r[10].split(',').length), 0),
      deletionRows: of('departure').filter(
        r => Number(r[8]) === DELETION.start && Number(r[11]) === DELETION.end,
      ).length,
      raw: rows
        .filter(r => r[3] === 'walk')
        .slice(0, 6)
        .map(r => r.join('\t')),
    }
  }),
)
// The left tile's detours and the six chromosomes' lists of them, decoded as docs/walks-format-by-example.md says
const list = text => (text === '.' ? [] : text.split(',').map(Number))
const half = v => Math.floor(v / 2)
const decoded = await (async () => {
  const u = over.find(u => u.kind === 'tile')
  const rows = gunzipSync(await range(u.at, u.n))
    .toString()
    .trim()
    .split('\n')
    .slice(1)
    .map(l => l.split('\t'))
  const ref = rows.find(r => r[3] === 'ref')
  const lengths = list(ref[10])
  const place = new Map()
  let id = 0
  let bp = Number(ref[1])
  list(ref[9]).forEach((v, i) => {
    id += half(v)
    place.set(id, [bp, bp + lengths[i]])
    bp += lengths[i]
  })
  const own = new Map()
  const nodes = rows.find(r => r[3] === 'nodes')
  const ownLengths = list(nodes[5])
  let node = 0
  list(nodes[4]).forEach((v, i) => own.set((node += v), ownLengths[i]))
  let last = 0
  const next = v => (last += half(v))
  const routes = rows
    .filter(r => r[3] === 'route')
    .map(r => {
      // '.' is no step: the piece starts or ends off the reference
      const step = v => (v === '.' ? undefined : next(Number(v)))
      const entry = step(r[4])
      const inside = list(r[5]).map(next)
      const exit = step(r[6])
      return {
        leave: place.get(entry)?.[1],
        rejoin: place.get(exit)?.[0],
        own: inside.reduce((sum, n) => sum + own.get(n), 0),
      }
    })
  const walks = PEOPLE.flatMap(person =>
    rows
      .filter(r => r[3] === 'walk' && r[4].startsWith(`${person}#`))
      .map(r => {
        let route = 0
        return {
          name: r[4].split('#').slice(0, 2).join('#'),
          steps: Number(r[8]),
          choices: r[10] === '.' ? [] : r[10].split(',').map(v => (route += half(parseInt(v, 10)))),
        }
      }),
  )
  return { routes, walks }
})()
const haplotype = name => name.split('#').slice(0, 2).join('#')
const carriers = new Set(
  cut.departures
    .filter(d => d.leavePos === DELETION.start && d.rejoinPos === DELETION.end)
    .map(d => haplotype(d.name)),
)
const result = {
  bytes,
  chroms,
  units: units.map(u => [u.start, u.end, u.kind, u.at, u.n]),
  tiles,
  decoded,
  requests,
  haplotypes: new Set(cut.fragments.map(f => haplotype(f.name))).size,
  carriers: [...carriers].sort(),
  nodes: cut.tables().nodes.names.length,
}
writeFileSync(out, JSON.stringify(result))
console.log(
  decoded.walks.map(w => `${w.name} ${w.choices.length} detours: ${w.choices.slice(0, 14)}`).join('\n'),
)
console.log(decoded.routes.slice(60, 72))
console.log({
  ...result,
  decoded: decoded.routes.length,
  chroms: chroms.length,
  units: units.length,
  carriers: carriers.size,
  tiles: tiles.map(({ raw, ...t }) => t),
})
console.log(tiles[0].raw.map(r => r.slice(0, 150)).join('\n'))

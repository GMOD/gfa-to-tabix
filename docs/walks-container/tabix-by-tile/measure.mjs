// The bytes each reader fetches from each file, and in how many windows a query gives other rows than a scan does.
import { readFileSync } from 'node:fs'

import { TabixIndexedFile as Released } from '@gmod/tabix'
import { LocalFile } from 'generic-filehandle2'

import { TabixIndexedFile as Changed } from './changed/esm/index.js'

const SEQ = 'GRCh38#0#chr1'
const RHD = [25_265_418, 25_335_744]
let seed = 7
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
const windows = Array.from({ length: 100 }, () => Math.floor(18e6 + random() * 13e6)).map(s => [s, s + 1000])
const rows = readFileSync('rows.bed', 'utf8').trim().split('\n').map(l => l.split('\t', 3).slice(1).map(Number))
const scan = ([s, e]) => rows.filter(([a, b]) => a < e && b > s).length
const median = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]

class Counted extends LocalFile {
  bytes = 0
  async read(...args) {
    const got = await super.read(...args)
    this.bytes += got.length
    return got
  }
}
async function query(Reader, name, [s, e], widen) {
  const file = new Counted(name)
  const byTile = name === 'tile.bed.gz'
  const index = byTile ? { csiFilehandle: new LocalFile(`${name}.csi`) } : { tbiFilehandle: new LocalFile(`${name}.tbi`) }
  let found = 0
  await new Reader({ filehandle: file, ...index }).getLines(SEQ, s - widen, e + widen, line => {
    const cells = line.split('\t')
    const [a, b] = byTile ? cells.slice(-2) : cells.slice(1, 3)
    if (Number(a) < e && Number(b) > s) found++
  })
  return { bytes: file.bytes, wrong: found !== scan([s, e]) }
}

const tiles = JSON.parse(readFileSync('tiles.json', 'utf8'))
const walk = ([s, e]) => tiles.filter(u => u.start < e && u.end > s).reduce((sum, u) => sum + u.n, 0)
console.log(['file', 'reader', 'widened by', 'RHD bytes', '1 kb median bytes', 'windows with rows missing'].join('\t'))
for (const [name, label, Reader, widen] of [
  ['own.bed.gz', 'released', Released, 0],
  ['tile.bed.gz', 'released', Released, 0],
  ['tile.bed.gz', 'changed', Changed, 0],
  ['tile.bed.gz', 'changed', Changed, 600],
]) {
  const rhd = await query(Reader, name, RHD, widen)
  const all = []
  for (const w of windows) all.push(await query(Reader, name, w, widen))
  console.log([name, label, widen, rhd.bytes, median(all.map(r => r.bytes)), [rhd, ...all].filter(r => r.wrong).length].join('\t'))
}
console.log(['walk file tiles', '', '', walk(RHD), median(windows.map(walk)), ''].join('\t'))

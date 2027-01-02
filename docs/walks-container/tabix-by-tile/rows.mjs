// The rows of the hosted walk file's tiles at chr1:16-34 Mb, sorted by start, and every chr1 tile's stretch and size.
import { writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const WALKS = 'https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38.gapmarks.GRCh38.walks.gz'
const SEQ = 'GRCh38#0#chr1'
const range = async (at, n) =>
  Buffer.from(await (await fetch(WALKS, { headers: { range: `bytes=${at}-${at + n - 1}` } })).arrayBuffer())

const idx = await (await fetch(`${WALKS}.idx`)).text()
const [, tableAt, tableN] = idx.split('\n').find(l => l.startsWith(`${SEQ}\t`)).split('\t').map(Number)
const tiles = gunzipSync(await range(tableAt, tableN))
  .toString()
  .split('\n')
  .map(l => l.split('\t'))
  .filter(c => c[0] === '#entry' && c[4] === 'tile')
  .map(c => ({ start: Number(c[2]), end: Number(c[3]), at: Number(c[6]), n: Number(c[7]) }))
const near = tiles.filter(u => u.end > 16e6 && u.start < 34e6)
const first = near[0].at
const bytes = await range(first, near.at(-1).at + near.at(-1).n - first)
const rows = near
  .flatMap(u => gunzipSync(bytes.subarray(u.at - first, u.at - first + u.n)).toString().trim().split('\n').slice(1))
  .map(row => ({ row, at: row.split('\t', 3).slice(1).map(Number) }))
  .sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1])
writeFileSync('rows.bed', `${rows.map(r => r.row).join('\n')}\n`)
writeFileSync('tiles.json', JSON.stringify(tiles))
console.log(near.length, 'tiles,', rows.length, 'rows')

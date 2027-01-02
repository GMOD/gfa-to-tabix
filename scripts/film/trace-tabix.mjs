// What a browser would download for RHD's routes if they were in a tabix file, each row at the stretch it covers:
//
//   node trace-tabix.mjs <out.json>
//
// It takes the rows of the hosted walk file's tiles at chr1:16-34 Mb, which fill the 1 Mb bins around RHD as the whole
// file would, and needs bgzip and tabix on PATH. Index files are not counted.
import { execSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

import { TabixIndexedFile } from '@gmod/tabix'
import { LocalFile } from 'generic-filehandle2'

import { DELETION, WALKS } from './locus.mjs'

const SEQ = 'GRCh38#0#chr1'
const AROUND = [16_000_000, 34_000_000]
const range = async (at, n) =>
  Buffer.from(await (await fetch(WALKS, { headers: { range: `bytes=${at}-${at + n - 1}` } })).arrayBuffer())

const idx = await (await fetch(`${WALKS}.idx`)).text()
const [, tableAt, tableN] = idx.split('\n').find(l => l.startsWith(`${SEQ}\t`)).split('\t').map(Number)
const units = gunzipSync(await range(tableAt, tableN))
  .toString()
  .split('\n')
  .filter(l => l.startsWith('#entry'))
  .map(l => l.split('\t'))
  .map(c => ({ start: Number(c[2]), end: Number(c[3]), kind: c[4], at: Number(c[6]), n: Number(c[7]) }))
const over = (u, start, end) => u.start < end && u.end > start
const near = units.filter(u => u.kind === 'tile' && over(u, ...AROUND))
const first = near[0].at
const bytes = await range(first, near.at(-1).at + near.at(-1).n - first)
const rows = near.flatMap(u => gunzipSync(bytes.subarray(u.at - first, u.at - first + u.n)).toString().trim().split('\n').slice(1))
const sorted = rows.map(r => [...r.split('\t', 3).slice(1).map(Number), r]).sort((a, b) => a[0] - b[0] || a[1] - b[1])

const work = mkdtempSync(join(tmpdir(), 'trace-tabix-'))
const bed = join(work, 'rows.bed')
writeFileSync(bed, `${sorted.map(r => r[2]).join('\n')}\n`)
execSync(`bgzip -f ${bed} && tabix -f -0 -s1 -b2 -e3 ${bed}.gz`)
let tabixBytes = 0
const requests = []
const data = new LocalFile(`${bed}.gz`)
const logged = {
  async read(length, position, opts) {
    const got = await data.read(length, position, opts)
    tabixBytes += got.length
    requests.push([position, got.length])
    return got
  },
  readFile: opts => data.readFile(opts),
  stat: () => data.stat(),
  close: async () => {},
}
let wanted = 0
const file = new TabixIndexedFile({ filehandle: logged, tbiFilehandle: new LocalFile(`${bed}.gz.tbi`) })
await file.getLines(SEQ, DELETION.start, DELETION.end, () => wanted++)
rmSync(work, { recursive: true })

const walkBytes = units
  .filter(u => (u.kind === 'tile' || u.kind === 'departures') && over(u, DELETION.start, DELETION.end))
  .reduce((sum, u) => sum + u.n, 0)
const out = { tabixBytes, requests, rows: wanted, walkBytes }
writeFileSync(process.argv[2], JSON.stringify(out, null, 1))
console.log(out)

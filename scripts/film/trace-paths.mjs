// All of chr1 as the graph track draws it zoomed out: from the paths file, which has each haplotype's path without its
// changes under 1,000 bp.  node trace-paths.mjs <out.json>
import { writeFileSync } from 'node:fs'

import { WalkFile } from '@gmod/gfa-tabix'
import { RemoteFile } from 'generic-filehandle2'

import { DELETION, PATHS, WALKS } from './locus.mjs'

const requests = []
class Logged extends RemoteFile {
  constructor(url, name) {
    super(url)
    this.name = name
  }
  async read(n, at, opts) {
    const bytes = await super.read(n, at, opts)
    requests.push({ file: this.name, at, n: bytes.length })
    return bytes
  }
  async readFile(opts) {
    const bytes = await super.readFile(opts)
    requests.push({ file: this.name, at: 0, n: bytes.length })
    return bytes
  }
}
const size = async url => Number((await fetch(url, { method: 'HEAD' })).headers.get('content-length'))
const file = new WalkFile({
  walksFilehandle: new Logged(WALKS, 'walks'),
  idxFilehandle: new Logged(`${WALKS}.idx`, 'idx'),
  eventsFilehandle: new Logged(PATHS, 'paths'),
  eventsIdxFilehandle: new Logged(`${PATHS}.idx`, 'paths idx'),
})
const CHR1 = 248_956_422
const header = await file.getLinesHeader()
const began = Date.now()
const runs = await file.getLineRunsForRange('chr1', 0, CHR1, { threshold: 1000, contained: true })
const seconds = (Date.now() - began) / 1000
if (process.argv[3] === 'look') {
  console.log(Object.fromEntries(Object.entries(runs).map(([k, v]) => [k, v?.length ?? v])))
  console.log(header, requests, seconds)
  process.exit()
}
const [walksBytes, pathsBytes] = await Promise.all([size(WALKS), size(PATHS)])
console.log({ header, requests, seconds, walksBytes, pathsBytes, DELETION })
writeFileSync(process.argv[2], JSON.stringify({ floor: header.floor, requests, walksBytes, pathsBytes }))

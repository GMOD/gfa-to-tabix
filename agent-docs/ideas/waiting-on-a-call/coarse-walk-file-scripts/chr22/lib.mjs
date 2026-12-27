// shared: the walk file through curl, ranges kept on disk, and the bundled readers
import { createHash } from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'
const G = '/home/cdiesh/src/gmod/ggtubemap/node_modules/'
export const { CUT_PRESETS, WalkFile, walksKept } = await import(G + '@gmod/gfa-tabix/esm/index.js')
export const { foldGraph, foldRuns } = await import(G + '@jbrowse/graph-fold/esm/index.js')
export const URL_ = 'https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz'
const dir = path.join(import.meta.dirname, 'ranges'); fs.mkdirSync(dir, { recursive: true })
export const net = { bytes: 0, ms: 0, reads: 0 }
export const handle = url => { const get = (pos, len) => { const f = path.join(dir, createHash('md5').update(`${url} ${pos} ${len}`).digest('hex')); if (!fs.existsSync(f)) { const t = performance.now(), tmp = f + process.pid; execFileSync('curl', ['-sf', '--retry', '3', '-o', tmp, ...(len === undefined ? [] : ['-r', `${pos}-${pos + len - 1}`]), url]); fs.renameSync(tmp, f); net.ms += performance.now() - t } const b = fs.readFileSync(f); net.bytes += b.length; net.reads++; return new Uint8Array(b) }
  return { read: async (len, pos) => get(pos, len), readFile: async o => { const b = get(0, undefined); return typeof o === 'string' || o?.encoding ? new TextDecoder().decode(b) : b }, stat: async () => ({ size: 1580961534 }), close: async () => {} } }
export const open = () => new WalkFile({ walksFilehandle: handle(URL_), idxFilehandle: handle(URL_ + '.idx') })

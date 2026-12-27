// node build.mjs <out.gfa> <batch.json>...: the simplified walks of every batch as one GFA of merged nodes, for gfa-to-tabix --walks
import fs from 'node:fs'; import { CUT_PRESETS, open } from './lib.mjs'
const [out, ...files] = process.argv.slice(2), r = open(), anchor = await r.getSequenceName('GRCh38', 'chr22')
const { reference: R } = await r.getRunsForRange(anchor, 10500000, 50818468, { ...CUT_PRESETS.figure, haplotypes: ['CHM13#0'], contained: true })
const n = R.names.length, off = i => (i < n ? R.starts[i] : R.starts[n - 1] + R.lengths[n - 1]), cut = new Uint8Array(n + 1); cut[0] = cut[n] = 1
const batches = files.map(f => JSON.parse(fs.readFileSync(f)).walks); let walks = 0, pieces = 0
for (const b of batches) for (const w of b) { walks++; pieces += w.stretches.length; for (const [a, z] of w.stretches) { cut[a] = 1; cut[z] = 1 } }
const id = new Int32Array(n + 1), at = []; for (let i = 0; i <= n; i++) if (cut[i]) { id[i] = at.length; at.push(i) }
const M = at.length - 1, fd = fs.openSync(out, 'w'), put = s => fs.writeSync(fd, s); let buffer = ['H\tVN:Z:1.1']; const line = s => { buffer.push(s); if (buffer.length > 2000) { put(buffer.join('\n') + '\n'); buffer = [] } }
for (let k = 0; k < M; k++) line(`S\t${k + 1}\t*\tLN:i:${off(at[k + 1]) - off(at[k])}`)
const own = new Map(); let next = M + 1, steps = 0, wrong = 0, hops = 0; const lines = []
const ownId = (left, right, bp) => { const key = left < right ? `${left} ${right} ${bp}` : `${right} ${left} ${bp}`; let v = own.get(key); if (!v) { own.set(key, v = next++); line(`S\t${v}\t*\tLN:i:${bp}`) } return v }
line(`W\tGRCh38\t0\tchr22\t${off(0)}\t${off(n)}\t${Array.from({ length: M }, (_, k) => '>' + (k + 1)).join('')}`)
for (const b of batches) for (const w of b) { if (!w.stretches.length) continue
  const t = []; let bp = 0; const add = (left, right, size) => { if (size > 0) { const v = ownId(left, right, size); t.push((left <= right ? '>' : '<') + v); bp += size; steps++ } }
  const edge = (x, side) => (side === 'in') === !x[2] ? x[0] : x[1]
  add(-1, edge(w.stretches[0], 'in'), w.lead)
  w.stretches.forEach((x, k) => { if (k) add(edge(w.stretches[k - 1], 'out'), edge(x, 'in'), x[3]); const [a, z] = [id[x[0]], id[x[1]]]
    if (x[2]) for (let j = z - 1; j >= a; j--) t.push('<' + (j + 1)); else for (let j = a; j < z; j++) t.push('>' + (j + 1)); steps += z - a; bp += off(x[1]) - off(x[0]) })
  add(edge(w.stretches.at(-1), 'out'), n + 1, w.tail)
  if (bp !== w.end - w.start) wrong++
  const p = w.name.split('#'); line(`W\t${p[0]}\t${p[1]}\t${p.slice(2).join('#')}\t${w.start}\t${w.end}\t${t.join('')}`) }
put(buffer.join('\n') + '\n'); fs.closeSync(fd)
console.log(`${walks} walks, ${pieces} pieces, ${M} merged reference nodes, ${own.size} nodes of own sequence, ${(steps / 1e6).toFixed(1)} M steps, ${(fs.statSync(out).size / 1e6).toFixed(0)} MB of GFA; lines whose length is not the contig's: ${wrong}`)

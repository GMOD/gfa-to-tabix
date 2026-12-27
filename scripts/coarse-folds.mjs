// node coarse-folds.mjs <fine walks.gz> <coarse as walks.gz> <seq> <start> <end> <first haplotype> <count> <N,N,...> [node_modules]
// The variants graph-fold draws of a walk file and of its coarse file (as coarse-as-walks.py dresses it), with the
// haplotypes that have each, over one window, in the two reads there are: a figure's, whose walks run on past the
// window as read_gfa()'s do, and one that splits each walk at the window's edge. Exits 1 where any differs
import { closeSync, openSync, readSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

const [fine, coarse, seq, start, end, first, count, folds, modules = 'node_modules'] = process.argv.slice(2)
const at = name => `${resolve(modules)}/${name}/esm/index.js`
const { CUT_PRESETS, WalkFile } = await import(at('@gmod/gfa-tabix'))
const { foldRuns } = await import(at('@jbrowse/graph-fold'))

function handle(path) {
  return {
    read: async (length, position) => {
      const out = new Uint8Array(length)
      const fd = openSync(path)
      const got = readSync(fd, out, 0, length, position)
      closeSync(fd)
      return out.subarray(0, got)
    },
    readFile: async options =>
      options === undefined ? new Uint8Array(readFileSync(path)) : readFileSync(path, 'utf8'),
    stat: async () => ({ size: statSync(path).size }),
    close: async () => {},
  }
}

async function input(path, read) {
  const file = new WalkFile({ walksFilehandle: handle(path), idxFilehandle: handle(`${path}.idx`) })
  const { haplotypes } = await file.getHeader()
  const runs = await file.getRunsForRange(seq, Number(start), Number(end), {
    ...CUT_PRESETS.figure,
    ...read,
    unabridged: 'all',
    haplotypes: haplotypes.slice(Number(first), Number(first) + Number(count)),
  })
  const { reference: r, walks: w, stretches: s } = runs
  const others = [...w.names.keys()].filter(p => w.names[p] !== seq)
  const offsets = [0]
  const held = { starts: [], bp: [], against: [], offBefore: [] }
  for (const p of others) {
    for (let k = w.offsets[p]; k < w.offsets[p + 1]; k++) {
      for (const key in held) held[key].push(s[key][k])
    }
    offsets.push(held.starts.length)
  }
  return {
    reference: {
      track: { name: seq },
      nodes: [...r.names].map((name, i) => ({ name: String(name), sequenceLength: r.lengths[i] })),
      starts: r.starts,
    },
    tracks: others.map(p => ({ name: w.names[p], haplotype: w.names[p].split('#', 2).join('#') })),
    offsets,
    stretches: held,
    leadBp: others.map(p => w.leadBp[p]),
    tailBp: others.map(p => w.tailBp[p]),
  }
}

const drawn = fold => {
  const names = new Map(fold.tracks.map(t => [t.id, t.names]))
  return fold.branches.map(b =>
    [b.kind, b.form, `${b.refStart}-${b.refEnd}`, `+${b.insertedBp}`, `-${b.deletedBp}`,
      b.tracks.flatMap(id => names.get(id)).sort().join(',')].join(' '))
}

const READS = { figure: {}, contained: { context: 0, contained: true } }
let differ = 0
for (const [name, read] of Object.entries(READS)) {
  const [a, b] = [await input(fine, read), await input(coarse, read)]
  for (const threshold of folds.split(',').map(Number)) {
    const [x, y] = [a, b].map(runs => {
      const fold = foldRuns(runs, { threshold, referenceRevisits: 0 })
      if (!fold.folded) throw new Error(fold.reason)
      return drawn(fold)
    })
    const [wanted, given] = [new Set(x), new Set(y)]
    const lost = x.filter(v => !given.has(v))
    const extra = y.filter(v => !wanted.has(v))
    differ += lost.length + extra.length
    console.log(`${seq}:${start}-${end}, haplotypes ${first}+${count}, ${name} read, fold ${threshold}: ${a.stretches.bp.length} and ${b.stretches.bp.length} stretches, ${x.length} variants, ${lost.length} lost, ${extra.length} extra`)
    for (const v of [...lost.slice(0, 2).map(v => `  - ${v}`), ...extra.slice(0, 2).map(v => `  + ${v}`)]) console.log(v.slice(0, 200))
  }
}
process.exit(differ ? 1 : 0)

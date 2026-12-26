// Makes a small GFA with bases from the hosted human walk file and HPRC's assemblies, to try jumpcall on.
//
//   node slice.mjs <cache dir> <out dir> <name=chrom:start-end> ...
//
// A walk file has each haplotype's steps and no bases, so a node's are read from a contig that steps it. Every contig
// that steps a node has to spell it the same: that is checked, and a node that nothing spells is an error.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const from = createRequire(`${process.env.PACKAGES}/package.json`)
const load = name => import(pathToFileURL(from.resolve(name)))
const { WalkFile } = await load('@gmod/gfa-tabix')
const { BgzfFilehandle } = await load('@gmod/bgzf-filehandle')
const { RemoteFile } = await load('generic-filehandle2')
const WALKS = 'https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38.gapmarks.GRCh38.walks.gz'
const TABLE = 'https://raw.githubusercontent.com/human-pangenomics/hprc_intermediate_assembly/main/data_tables/assemblies_release2_v1.0.index.csv'
const HG38 = 'https://jbrowse.org/genomes/GRCh38/fasta/hg38.prefix.fa.gz'
const [cache, out, ...places] = process.argv.slice(2)
mkdirSync(cache, { recursive: true }); mkdirSync(out, { recursive: true })
const retrying = async (url, init) => {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) })
      if (res.status < 500 || i === 3) return res
    } catch (e) { if (i === 3) throw e }
    await new Promise(r => setTimeout(r, 800 * (i + 1)))
  }
}
const kept = async (name, make) => {
  const path = `${cache}/${name}`
  if (!existsSync(path)) writeFileSync(path, await make())
  return readFileSync(path)
}
const bytes = async url => { const r = await retrying(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return Buffer.from(await r.arrayBuffer()) }
const https = s3 => s3.replace(/^s3:\/\/([^/]+)\//, 'https://s3-us-west-2.amazonaws.com/$1/')
async function fasta(key, url, faiUrl, gziUrl) {
  const [faiText, gzi] = [await kept(`${key}.fai`, () => bytes(faiUrl)), await kept(`${key}.gzi`, () => bytes(gziUrl))]
  const fai = new Map(faiText.toString().trim().split('\n').map(l => { const [n, ...v] = l.split('\t'); return [n, v.map(Number)] }))
  const file = new BgzfFilehandle({
    filehandle: new RemoteFile(url, { fetch: retrying }),
    gziFilehandle: { readFile: async () => new Uint8Array(gzi), read: async (n, p) => new Uint8Array(gzi.subarray(p, p + n)), stat: async () => ({ size: gzi.length }), close: async () => {} },
  })
  return async (name, s, e) => {
    const [length, offset, bases, width] = fai.get(name) ?? []
    if (!length) throw new Error(`${key} has no ${name}`)
    if (e > length) throw new Error(`${name} ends at ${length}, before ${e}`)
    const at = p => offset + Math.floor(p / bases) * width + (p % bases)
    return new TextDecoder().decode(await file.read(at(e) - at(s), at(s))).replaceAll('\n', '').toUpperCase()
  }
}
const flip = { A: 'T', C: 'G', G: 'C', T: 'A' }
const turned = s => { let r = ''; for (let i = s.length - 1; i >= 0; i--) r += flip[s[i]] ?? 'N'; return r }
const rows = (await kept('table.csv', () => bytes(TABLE))).toString().trim().split('\n').map(l => l.split(','))
const col = n => rows[0].indexOf(n)
const records = new Map(rows.slice(1).map(r => [`${r[col('sample_id')]}#${r[col('haplotype')]}`, r]))
const readers = new Map()
const reader = h => readers.get(h) ?? readers.set(h, h === 'GRCh38#0'
  ? fasta('hg38', HG38, `${HG38}.fai`, `${HG38}.gzi`).then(r => (n, s, e) => r(n.split('#')[2].replace('chr', ''), s, e))
  : h === 'CHM13#0'
    ? Promise.resolve(async (n, s, e) => (await (await retrying(`https://api.genome.ucsc.edu/getData/sequence?genome=hs1;chrom=${n.split('#')[2]};start=${s};end=${e}`)).json()).dna.toUpperCase())
    : fasta(h.replace('#', '.'), ...['assembly', 'assembly_fai', 'assembly_gzi'].map(c => https(records.get(h)[col(c)])))).get(h)

const walks = new WalkFile({ walksUrl: WALKS })
for (const place of places) {
  const [, name, chrom, start, end] = place.match(/^(.+)=(.+):(\d+)-(\d+)$/)
  const cut = await walks.getCutForRange(chrom, +start, +end, { departureByteBudget: 4e7, byteBudget: 6e7, stepBudget: 6e7 })
  const node = new Map([...cut.graph.nodes].map(([id, n]) => [id, { length: n.length ?? n.end - n.start }]))
  const left = new Map([['fragments', cut.fragments.length], ['disagree', 0], ['skipped', 0]])
  const lines = []
  const queue = [...cut.fragments]
  const [, ...bad] = await Promise.all([0, ...Array.from({ length: 32 }, async () => {
    for (let f; (f = queue.shift());) {
      const bp = [...f.ids].reduce((n, id) => n + (node.get(id)?.length ?? NaN), 0)
      if (bp !== f.hapEnd - f.hapStart) { left.set('skipped', left.get('skipped') + 1); continue }
      const h = f.name.split('#').slice(0, 2).join('#')
      const seq = await (await reader(h))(f.name, f.hapStart, f.hapEnd)
      let at = 0
      const steps = []
      const back = k => f.rev[k] === 1
      f.ids.forEach((id, k) => {
        const n = node.get(id)
        const raw = seq.slice(at, (at += n.length))
        const s = back(k) ? turned(raw) : raw
        if (n.seq === undefined) n.seq = s
        else if (n.seq !== s) left.set('disagree', left.get('disagree') + 1)
        steps.push((back(k) ? '<' : '>') + id)
      })
      const [sample, hap, contig] = f.name.split('#')
      lines.push(['W', sample, hap, contig, f.hapStart, f.hapEnd, steps.join('')].join('\t'))
    }
  })])
  const used = new Set(lines.flatMap(l => l.split('\t')[6].match(/\d+/g)))
  const s = [...node].filter(([id]) => used.has(String(id))).map(([id, n]) => { if (n.seq === undefined) throw new Error(`node ${id} has no bases`); return `S\t${id}\t${n.seq}` })
  writeFileSync(`${out}/${name}.gfa`, `H\tVN:Z:1.1\n${s.join('\n')}\n${lines.sort().join('\n')}\n`)
  console.log(name, `${s.length} nodes, ${lines.length} walks`, Object.fromEntries(left))
}

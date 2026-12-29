// What the cut between RHD's two tiles does: the piece that lies across it, and how each route goes on in the next tile.
//   node trace-cut.mjs <file.json> <out.json>
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { PEOPLE, WALKS } from './locus.mjs'
const file = JSON.parse(readFileSync(process.argv[2]))
const range = async (at, n) => Buffer.from(await (await fetch(WALKS, { headers: { range: `bytes=${at}-${at + n - 1}` } })).arrayBuffer())
const tiles = await Promise.all(file.tiles.filter(t => t.kind === 'tile').map(async t => gunzipSync(await range(t.at, t.n)).toString().trim().split('\n').slice(1).map(l => l.split('\t'))))
const rows = tiles.map(t => t.filter(r => r[3] === 'walk'))
const parts = rows[0].map(r => { const n = rows[1].find(o => o[4] === r[4] && o[5] === r[5]); return { name: r[4].split('#').slice(0, 2).join('#'), left: [+r[1], +r[2], +r[7]], right: n && [+n[1], +n[2], +n[7]] } })
const ref = tiles[0].find(r => r[3] === 'ref'); const lengths = ref[10].split(',').map(Number)
const last = { end: +ref[2], bp: lengths.at(-1) }
const routes = tiles.map(t => t.filter(r => r[3] === 'route')).map(l => ({ n: l.length, open: l.filter(r => r[4] === '.' || r[6] === '.').length }))
const { dna } = await (await fetch(`https://api.genome.ucsc.edu/getData/sequence?genome=hg38;chrom=chr1;start=${last.end - last.bp};end=${last.end}`)).json()
const out = { letters: dna.slice(0, 18).toUpperCase(), parts: parts.filter(p => PEOPLE.some(q => p.name.startsWith(q))), joined: parts.filter(p => p.right && p.right[2] === p.left[2] + 1).length, all: parts.length, last: { start: last.end - last.bp, end: last.end }, cut: 25_296_896, routes }
writeFileSync(process.argv[3], JSON.stringify(out))
console.log(out)

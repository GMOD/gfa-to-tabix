// Counts copies of jumped DNA, and which strand an inversion's inside is on, in each chromosome's own assembly.
// count-copies.mjs says how, and what it takes from the graph.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

import { BgzfFilehandle } from '@gmod/bgzf-filehandle'
import { WalkFile } from '@gmod/gfa-tabix'
import { RemoteFile } from 'generic-filehandle2'

import { WALKS } from './locus.mjs'

const K = 31
const TABLE =
  'https://raw.githubusercontent.com/human-pangenomics/hprc_intermediate_assembly/main/data_tables/assemblies_release2_v1.0.index.csv'
const HG38 = 'https://jbrowse.org/genomes/GRCh38/fasta/hg38.prefix.fa.gz'
const https = s3 => s3.replace(/^s3:\/\/([^/]+)\//, 'https://s3-us-west-2.amazonaws.com/$1/')
const retrying = async (url, init) => {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) })
      if (res.status < 500 || i === 3) return res
    } catch (e) {
      if (i === 3) throw e
    }
    await new Promise(r => setTimeout(r, 800 * (i + 1)))
  }
}
const haplotype = name => name.split('#').slice(0, 2).join('#')
const turned = s =>
  [...s]
    .reverse()
    .map(b => ({ A: 'T', C: 'G', G: 'C', T: 'A' })[b] ?? 'N')
    .join('')

async function basesOf(url, faiUrl, gziUrl) {
  const fai = new Map(
    (await (await retrying(faiUrl)).text())
      .trim()
      .split('\n')
      .map(l => {
        const [name, ...n] = l.split('\t')
        return [name, n.map(Number)]
      }),
  )
  const file = new BgzfFilehandle({
    filehandle: new RemoteFile(url, { fetch: retrying }),
    gziFilehandle: new RemoteFile(gziUrl, { fetch: retrying }),
  })
  return async (name, start, end) => {
    const [length, offset, bases, width] = fai.get(name) ?? []
    if (!length) throw new Error(`no ${name}`)
    const [s, e] = [Math.max(0, start), Math.min(length, end)]
    const at = p => offset + Math.floor(p / bases) * width + (p % bases)
    return new TextDecoder()
      .decode(await file.read(at(e) - at(s), at(s)))
      .replaceAll('\n', '')
      .toUpperCase()
  }
}
const median = v => v.sort((a, b) => a - b)[Math.floor(v.length / 2)]

export async function count(loci_, turnsAt, cache, shard) {
  mkdirSync(cache, { recursive: true })
  const walks = new WalkFile({ walksUrl: WALKS })
  const hg38 = await basesOf(HG38, `${HG38}.fai`, `${HG38}.gzi`)
  const loci = await Promise.all(
    loci_.map(async ({ name, chrom, start, end, copies: stated, near: least }) => {
      const near = Math.max(least, end - start)
      const [from, to] = [start - near, end + near]
      const [cut, ref] = await Promise.all([
        walks.getCutForRange(chrom, from, to, { departureByteBudget: 4e7, byteBudget: 6e7, stepBudget: 6e7 }),
        hg38(chrom.replace('chr', ''), from, to),
      ])
      const jumps = new Set(
        cut.departures
          .filter(
            d =>
              Math.abs(d.leavePos - start) < 1000 &&
              Math.abs(d.rejoinPos - end) < 1000 &&
              d.ownBp < (end - start) / 4,
          )
          .map(d => haplotype(d.name)),
      )
      const spans = new Map()
      for (const f of cut.fragments) {
        const h = haplotype(f.name)
        if (h === 'GRCh38#0') continue
        const by = spans.get(h) ?? spans.set(h, {}).get(h)
        const old = by[f.name] ?? [Infinity, -Infinity]
        by[f.name] = [Math.min(old[0], f.hapStart), Math.max(old[1], f.hapEnd)]
      }
      // the stretch's words, each as the lesser of its two strands, that GRCh38 has `copies` times near by
      const word = w => {
        const t = turned(w)
        return w < t ? w : t
      }
      const seen = new Map()
      for (let i = 0; i + K <= ref.length; i++) {
        const w = word(ref.slice(i, i + K))
        seen.set(w, (seen.get(w) ?? 0) + 1)
      }
      const often = new Map()
      for (let i = near; i + K <= near + end - start; i++) {
        const n = seen.get(word(ref.slice(i, i + K)))
        often.set(n, (often.get(n) ?? 0) + 1)
      }
      const copies = stated ?? [...often].reduce((a, b) => (b[1] > a[1] ? b : a))[0]
      // both strands of each word, by its number
      const words = new Map()
      let size = 0
      for (let i = near; i + K <= near + end - start; i++) {
        const w = word(ref.slice(i, i + K))
        if (seen.get(w) !== copies || w.includes('N') || words.has(w)) continue
        words.set(w, size).set(turned(w), size++)
      }
      return { name, copies, jumps, spans, words, size, length: end - start }
    }),
  )
  // the words GRCh38 has once near an inversion, by zone: before it, inside it and after it
  const turns = await Promise.all(
    turnsAt.map(async t => {
      const [cut, ref] = await Promise.all([
        walks.getCutForRange(t.chrom, t.from, t.to),
        hg38(t.chrom.replace('chr', ''), t.from, t.to),
      ])
      const spans = new Map()
      for (const f of cut.fragments) {
        const h = haplotype(f.name)
        const by = spans.get(h) ?? spans.set(h, {}).get(h)
        const old = by[f.name] ?? [Infinity, -Infinity]
        by[f.name] = [Math.min(old[0], f.hapStart), Math.max(old[1], f.hapEnd)]
      }
      const seen = new Map()
      for (let i = 0; i + K <= ref.length; i++) {
        const w = ref.slice(i, i + K)
        const r = turned(w)
        const key = w < r ? w : r
        seen.set(key, (seen.get(key) ?? 0) + 1)
      }
      const words = new Map()
      for (let i = 0; i + K <= ref.length; i++) {
        const [w, r, p] = [ref.slice(i, i + K), turned(ref.slice(i, i + K)), t.from + i]
        const zone = p + K <= t.start ? 0 : p >= t.end ? 2 : p >= t.start && p + K <= t.end ? 1 : -1
        if (zone < 0 || seen.get(w < r ? w : r) !== 1 || w.includes('N')) continue
        words.set(w, zone * 2).set(r, zone * 2 + 1)
      }
      return { name: t.name, spans, words }
    }),
  )
  console.log(
    loci.map(l => `${l.name}: ${l.jumps.size} jump, ${l.spans.size} chromosomes, ${l.size} words`).join('\n'),
  )

  const [head, ...table] = (await (await retrying(TABLE)).text())
    .trim()
    .split('\n')
    .map(l => l.split(','))
  const col = n => head.indexOf(n)
  const records = new Map(table.map(r => [`${r[col('sample_id')]}#${r[col('haplotype')]}`, r]))
  const all = [...new Set(loci.flatMap(l => [...l.spans.keys()]))].sort()
  const [part, parts] = (shard ?? '0/1').split('/').map(Number)
  const failed = []
  async function one(h) {
    const kept = `${cache}/${h.replace('#', '.')}.json`
    if (existsSync(kept)) return JSON.parse(readFileSync(kept, 'utf8'))
    const r = records.get(h)
    if (!r && h !== 'CHM13#0') throw new Error('not in the table of assemblies')
    // CHM13 is no sample of theirs: UCSC's hs1 has its chromosomes
    const read = r
      ? await basesOf(...['assembly', 'assembly_fai', 'assembly_gzi'].map(c => https(r[col(c)])))
      : async (name, s, e) =>
          (
            await (
              await retrying(
                `https://api.genome.ucsc.edu/getData/sequence?genome=hs1;chrom=${name.split('#')[2]};start=${s};end=${e}`,
              )
            ).json()
          ).dna.toUpperCase()
    const got = {}
    for (const l of loci) {
      const spans = l.spans.get(h)
      if (!spans) continue
      const counts = new Uint16Array(l.size)
      let bp = 0
      let n = 0
      for (const [contig, [s, e]] of Object.entries(spans)) {
        const bases = await read(contig, s, e)
        bp += bases.length
        n += bases.split('N').length - 1
        for (let i = 0; i + K <= bases.length; i++) {
          const at = l.words.get(bases.slice(i, i + K))
          if (at !== undefined) counts[at]++
        }
      }
      const v = [...counts]
      got[l.name] = {
        copies: median([...v]),
        mean: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(3),
        has: +(v.filter(x => x > 0).length / v.length).toFixed(3),
        bp,
        n,
        contigs: Object.keys(spans).length,
      }
    }
    got.turns = {}
    for (const t of turns) {
      const spans = t.spans.get(h)
      if (!spans) continue
      const n = [0, 0, 0, 0, 0, 0]
      for (const [contig, [s, e]] of Object.entries(spans)) {
        const bases = await read(contig, s, e)
        for (let i = 0; i + K <= bases.length; i++) {
          const k = t.words.get(bases.slice(i, i + K))
          if (k !== undefined) n[k]++
        }
      }
      got.turns[t.name] = n
    }
    writeFileSync(kept, JSON.stringify(got))
    return got
  }
  const own = {}
  const queue = all.filter((_, i) => i % parts === part)
  await Promise.all(
    Array.from({ length: 24 }, async () => {
      for (let h; (h = queue.pop());) {
        try {
          own[h] = await one(h)
        } catch (e) {
          failed.push(`${h}: ${e.message}`)
        }
      }
    }),
  )
  if (shard) {
    console.log('shard', shard, failed.length, 'not read', failed.slice(0, 3).join(' | '))
    if (failed.length) process.exitCode = 1
    return undefined
  }
  const result = Object.fromEntries(
    loci.map(l => [
      l.name,
      {
        copies: l.copies,
        length: l.length,
        words: l.size,
        chromosomes: all
          .filter(h => own[h]?.[l.name])
          .map(h => ({ name: h, jumps: l.jumps.has(h), ...own[h][l.name] })),
      },
    ]),
  )
  result.turns = Object.fromEntries(
    turns.map(t => [
      t.name,
      // words read forwards and backwards before, inside and after; a contig may be written from either end
      all
        .filter(h => own[h]?.turns[t.name])
        .map(h => {
          const n = own[h].turns[t.name]
          const way = z => (n[z * 2] === n[z * 2 + 1] ? 0 : n[z * 2] > n[z * 2 + 1] ? 1 : -1)
          return {
            name: h,
            before: way(0),
            inside: way(1),
            after: way(2),
            least: Math.min(
              ...[0, 1, 2].map(z => Math.max(n[z * 2], n[z * 2 + 1]) / Math.max(1, n[z * 2] + n[z * 2 + 1])),
            ),
          }
        }),
    ]),
  )
  if (failed.length) throw new Error(`${failed.length} not read: ${failed.slice(0, 3).join(' | ')}`)
  return result
}

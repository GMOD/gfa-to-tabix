// The genes the page may name on its graph's loops, read here apart from the page: a loop off the reference that five
// or more haplotypes take, the ten most take, and of five of those haplotypes spread over them the coding genes each
// one's own gene file has there, three quarters or more of the gene. A gene may be named where all five have it, its
// lettered copies (FCGR2A and FCGR2B) as one, since the page joins their names, FCGR2A/B, where the files
// differ on which it is. `most` is how many genes the loops can have between them: on each, the most that one of the
// five has there of those that all five have.
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const LOOPS = 10
const READ = 5
const HELD = 0.75
const stemOf = name => name.replace(/_\d+$/, '').replace(/^(.*\d)[A-Z]$/, '$1')

export async function loopGenes(dir, genesUrl) {
  const { resolve } = createRequire(join(dir, 'package.json'))
  const [{ TabixIndexedFile }, { RemoteFile }] = await Promise.all(['@gmod/tabix', 'generic-filehandle2'].map(p => import(pathToFileURL(resolve(p)).href)))
  const files = new Map()
  const fileOf = haplotype => {
    const url = `${genesUrl}/${haplotype}.genes.bed.gz`
    if (!files.has(haplotype)) files.set(haplotype, new TabixIndexedFile({ filehandle: new RemoteFile(url), csiFilehandle: new RemoteFile(`${url}.csi`) }))
    return files.get(haplotype)
  }
  // each lettered family a haplotype has on its loop: the names it has there, and how many genes
  const readFamilies = async ({ path, start, bp }) => {
    const [sample, haplotype, contig] = path.split('#')
    const families = new Map()
    await fileOf(`${sample}.${haplotype}`).getLines(contig, start, start + bp, line => {
      const f = line.split('\t')
      const [from, to, thickFrom, thickTo] = [f[1], f[2], f[6], f[7]].map(Number)
      if (thickFrom >= thickTo) return
      const share = (Math.min(to, start + bp) - Math.max(from, start)) / (to - from)
      const family = families.get(stemOf(f[3])) ?? { share: 0, whole: 0, names: new Set() }
      family.share += share
      if (share >= HELD) family.whole++
      family.names.add(f[3])
      families.set(stemOf(f[3]), family)
    })
    return new Map([...families].filter(([, { share }]) => share >= HELD))
  }
  // the sweep reads a window at a dozen zooms, whose loops are mostly the same
  const reads = new Map()
  const familiesOn = carrier => {
    const key = `${carrier.path} ${carrier.start} ${carrier.bp}`
    if (!reads.has(key)) reads.set(key, readFamilies(carrier))
    return reads.get(key)
  }
  return async loops => {
    const read = loops
      .filter(l => l.carriers.length >= READ)
      .toSorted((a, b) => b.carriers.length - a.carriers.length || b.length - a.length)
      .slice(0, LOOPS)
    const agreed = new Set()
    const names = new Set()
    const heldOn = await Promise.all(read.map(({ carriers }) => Promise.all(Array.from({ length: READ }, (_, i) => familiesOn(carriers[Math.floor(((i + 0.5) * carriers.length) / READ)])))))
    let most = 0
    for (const held of heldOn) {
      for (const name of held.flatMap(h => [...h.values()].flatMap(f => [...f.names]))) names.add(name)
      const stems = [...new Set(held.flatMap(h => [...h.keys()]))].filter(stem => held.every(h => h.has(stem)))
      for (const stem of stems) agreed.add(stem)
      most += Math.max(0, ...held.map(h => stems.reduce((n, stem) => n + Math.max(1, h.get(stem).whole), 0)))
    }
    const known = name => names.has(name) && agreed.has(stemOf(name))
    const named = text => {
      const [first, ...rest] = text.split('/')
      return known(text) || (rest.length > 0 && [first, ...rest.map(r => (/^[A-Z]$/.test(r) ? stemOf(first) + r : r))].every(known))
    }
    return { named, most }
  }
}

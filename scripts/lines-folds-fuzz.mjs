// node lines-folds-fuzz.mjs <gfa-to-tabix binary> <from> <to> [node_modules]
// For each seed, a random graph whose haplotypes jump back, turn, skip and go to another sequence of the reference and
// come back, read either way, some of them in several lines with bp of the contig missing between, with changes just under 1 kb and small ones all along, its walk file and events file, and lines-folds.mjs over the whole sequence and three windows of it, at
// 1, 2, 5, 20 and 100 times the floor, with graph-fold's variants joined and not. check-lines.py, which is run on each
// file too, holds it to the format's rule of what a line keeps, and the folds hold the rule to what a fold needs.
// Exits 1 where anything differs
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compared, packages } from './lines-folds.mjs'

const [binary, from, to, modules] = process.argv.slice(2)
const FOLDS = [1000, 2000, 5000, 20_000, 100_000].flatMap(threshold => [{ threshold }, { threshold, cluster: true, inversions: 'box' }])

function random(seed) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const below = n => Math.floor(next() * n)
  return { chance: p => next() < p, below, pick: list => list[below(list.length)] }
}

function graph(seed) {
  const { chance, below, pick } = random(seed)
  const lengths = []
  const node = bp => lengths.push(bp)
  // every node short in some graphs, so that runs and what they share are too
  const long = pick([0, 0.1, 0.4])
  const reference = Array.from({ length: 60 + below(300) }, () => node(chance(long) ? 300 + below(9000) : pick([1 + below(12), 15 + below(100), 100 + below(400)])))
  const other = Array.from({ length: 40 }, () => node(1 + below(400)))
  const own = Array.from({ length: 24 }, (_, i) => node(i < 8 ? 1 + below(30) : i < 20 ? 700 + below(299) : 1000 + below(30_000)))
  const small = pick([0.02, 0.08, 0.2])
  const large = pick([0.01, 0.04, 0.1])
  const back = pick([0.3, 0.6, 0.9])
  const walk = () => {
    const steps = []
    let at = chance(0.7) ? 0 : below(reference.length)
    let way = 1
    for (let n = 50 + below(500); n > 0 && at >= 0 && at < reference.length; n--) {
      steps.push(way * reference[at])
      at += way
      if (chance(small)) {
        if (chance(0.6)) steps.push(own[below(20)])
        else at += way
      }
      if (chance(large)) {
        if (chance(back)) at -= way * below(pick([10, 40, 200]))
        else if (chance(0.4)) way = -way
        else if (chance(0.4)) at += way * below(30)
        else if (chance(0.3)) {
          const first = below(other.length)
          steps.push(...other.slice(first, first + 1 + below(8)))
        }
        else steps.push(own[20 + below(4)])
        at = Math.max(0, at)
      }
    }
    return chance(0.75) ? steps : steps.toReversed().map(step => -step)
  }
  // a few runs of any length, most on one strand, each from a place behind where the last stopped or near it. Some
  // have no small change, so that a run can lie over reference another reads with nothing in it to tell where
  const runs = () => {
    const steps = []
    const strand = chance(0.5) ? 1 : -1
    let at = below(reference.length)
    for (let n = 2 + below(7); n > 0; n--) {
      const way = chance(0.8) ? strand : -strand
      const dense = pick([0, 0.05, 0.3])
      for (let k = 1 + below(pick([3, 12, 60, 250])); k > 0 && at >= 0 && at < reference.length; k--) {
        steps.push(way * reference[at])
        at += way
        if (chance(dense)) {
          if (chance(0.7)) steps.push(own[below(20)])
          else at += way
        }
      }
      if (chance(0.3)) steps.push(own[below(24)])
      at -= strand * (below(pick([4, 30, 150])) - below(4))
      at = Math.min(Math.max(0, at), reference.length - 1)
    }
    return steps
  }
  const bpOf = steps => steps.reduce((bp, step) => bp + lengths[Math.abs(step) - 1], 0)
  const line = (sample, contig, steps, start = 0) =>
    `W\t${sample}\t1\t${contig}\t${start}\t${start + bpOf(steps)}\t${steps.map(step => `${step < 0 ? '<' : '>'}${Math.abs(step)}`).join('')}`
  const walks = Array.from({ length: 4 + below(6) }, (_, i) => (i % 2 ? walk() : runs()))
  // a third of them in two to four lines, with nothing between two of them or some bp that the graph lacks
  const lines = (steps, i) => {
    const cuts = chance(0.35) ? [...new Set(Array.from({ length: 1 + below(3) }, () => 1 + below(steps.length - 1)))].sort((a, b) => a - b) : []
    let at = 0
    return [0, ...cuts].map((from, k) => {
      const held = steps.slice(from, cuts[k])
      if (k) at += pick([0, 7, 400, 990, 3000, 30_000])
      const text = line(`H${i}`, 'c', held, at)
      at += bpOf(held)
      return text
    })
  }
  // some have a hole in the reference, which a fold reads on over
  const hole = chance(0.3) ? 1 + below(reference.length - 1) : reference.length
  const holeBp = pick([30, 900, 20_000])
  const text = [
    'H\tVN:Z:1.1',
    ...lengths.map((bp, i) => `S\t${i + 1}\t*\tLN:i:${bp}`),
    line('REF', 'chr', reference.slice(0, hole)),
    ...(hole < reference.length ? [line('REF', 'chr', reference.slice(hole), bpOf(reference.slice(0, hole)) + holeBp)] : []),
    line('REF', 'alt', other),
    ...walks.flatMap((steps, i) => (steps.length > 4 ? lines(steps, i) : [line(`H${i}`, 'c', steps)])),
  ]
  const bp = bpOf(reference) + (hole < reference.length ? holeBp : 0)
  const windows = [[0, bp], ...[0, 1, 2].map(() => [below(bp), below(bp)].sort((a, b) => a - b)).filter(([a, b]) => b > a)]
  return { text: `${text.join('\n')}\n`, windows, tile: pick([1000, 7000, 65_536]) }
}

const dir = mkdtempSync(join(tmpdir(), 'lines-folds-fuzz-'))
const found = await packages(modules)
let [windows, variants, failed, shown] = [0, 0, 0, 0]

// What the graphs have of the cases a fold cuts runs in, as how many walks over a whole sequence have each. In the
// order the runs of one strand come in, one begins behind where another before it stopped
const cases = { 'a jump back': 0, 'one on -': 0, 'one past two runs before': 0, 'one with a run under a fold between': 0, 'all on - or more': 0, 'on two sequences': 0 }
function tally(text) {
  const lengths = new Map(text.split('\n').filter(l => l[0] === 'S').map(l => [l.split('\t')[1], Number(l.split(':').at(-1))]))
  const rows = text.split('\n').filter(l => l[0] === 'W').map(l => l.split('\t'))
  const stepsOf = contig => rows.filter(c => c[1] === 'REF' && c[3] === contig).flatMap(c => c[6].match(/[<>]\d+/g))
  const reference = stepsOf('chr')
  const walks = rows.filter(c => c[1] !== 'REF').map(c => c[6].match(/[<>]\d+/g))
  const place = new Map()
  let at = 0
  for (const step of reference) {
    place.set(step.slice(1), [at, (at += lengths.get(step.slice(1)))])
  }
  const alt = new Set(stepsOf('alt').map(step => step.slice(1)))
  for (const steps of walks) {
    const runs = []
    for (const step of steps) {
      const here = place.get(step.slice(1))
      if (!here) continue
      const way = step[0] === '<' ? -1 : 1
      const [begins, stops] = way > 0 ? here : here.toReversed()
      const last = runs.at(-1)
      if (last?.way === way && way * (begins - last.stops) >= 0) last.stops = stops
      else runs.push({ way, begins, stops })
    }
    const behind = runs.flatMap((r, j) => runs.slice(0, j).flatMap((b, i) => (b.way === r.way && r.way * (b.stops - r.begins) > 0 ? [{ i, j, way: r.way }] : [])))
    const size = r => Math.abs(r.stops - r.begins)
    const has = {
      'a jump back': behind.length > 0,
      'one on -': behind.some(p => p.way < 0),
      'one past two runs before': behind.some(p => behind.some(q => q.j === p.j && q.i !== p.i)),
      'one with a run under a fold between': behind.some(({ i, j }) => j > i + 1 && runs.slice(i + 1, j).every(r => FOLDS.some(f => size(r) < f.threshold && f.threshold <= Math.max(size(runs[i]), size(runs[j]))))),
      'all on - or more': runs[0]?.way === runs.at(-1)?.way ? runs[0]?.way < 0 : runs.reduce((bp, r) => bp + r.way * size(r), 0) < 0,
      'on two sequences': steps.some(step => alt.has(step.slice(1))) && runs.length > 0,
    }
    for (const name in cases) cases[name] += Number(has[name])
  }
}
for (let seed = Number(from); seed <= Number(to); seed++) {
  const { text, windows: over, tile } = graph(seed)
  tally(text)
  const path = join(dir, 'g')
  writeFileSync(`${path}.gfa`, text)
  execFileSync(binary, [`${path}.gfa`, '--walks', '--refs', 'REF', '--tile', String(tile), '-o', path], { stdio: 'pipe' })
  const walks = `${path}.REF.walks.gz`
  execFileSync(binary, ['events', walks, '-o', path], { stdio: 'pipe' })
  const check = spawnSync('python3', ['-I', join(import.meta.dirname, 'check-lines.py'), walks, `${path}.events.gz`, '--procs', '1'], { encoding: 'utf8' })
  if (check.status !== 0) {
    failed++
    if (shown++ < 10) console.log(`seed ${seed}: check-lines.py: ${check.stdout.slice(0, 900)}${check.stderr.slice(-600)}`)
  }
  for (const [start, end] of over) {
    const { parts } = await compared(found, { walks, events: `${path}.events.gz`, seq: 'REF#1#chr', start, end, which: '0+100', folds: FOLDS })
    windows++
    for (const { name, size, lost, extra, off } of parts) {
      variants += size
      if (lost.length + extra.length + off.length > 0) {
        failed++
        if (shown++ < 10) console.log(`seed ${seed}, ${start}-${end}, ${name}:\n${[...lost.map(k => `  - ${k}`), ...extra.map(k => `  + ${k}`), ...off.map(k => `  ${k}`)].slice(0, 4).join('\n')}`)
      }
    }
  }
}
rmSync(dir, { recursive: true })
console.log(Object.entries(cases).map(([name, n]) => `${name}: ${n}`).join(', '))
console.log(`${windows} windows of ${to - from + 1} graphs, ${variants} variants and skips, ${failed} folds or files that differ`)
process.exit(failed ? 1 : 0)

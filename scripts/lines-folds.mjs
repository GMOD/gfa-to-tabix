// node lines-folds.mjs <walks.gz> <events.gz> <seq> <start> <end> <haplotypes> <N,N,...> [node_modules]
// <haplotypes> is the first's number and how many, 0+60, or their names with commas between.
// The variants graph-fold draws of a walk file and of the lines in its events file (docs/events-format.md), with
// the haplotypes that have each, over one window whose edges split each walk. A variant is compared by its kind,
// its place and its haplotypes, and its bp are compared apart. graph-fold tells variants of one place apart by their
// bp, so a stretch gets back what was folded away in it, as changes under 1 kb that a fold takes out again. Then each
// skip of 1 kb or more and the haplotypes that have it, at its exact place, before any fold. Exits 1 where a
// variant or a skip differs
import { closeSync, openSync, readSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'

const [walks, events, seq, start, end, which, folds, modules = 'node_modules'] = process.argv.slice(2)
const at = name => `${resolve(modules)}/${name}/esm/index.js`
const { WalkFile } = await import(at('@gmod/gfa-tabix'))
const { foldRuns } = await import(at('@jbrowse/graph-fold'))

function bytes(path, position, length) {
  const out = new Uint8Array(length)
  const fd = openSync(path)
  const got = readSync(fd, out, 0, length, position)
  closeSync(fd)
  return out.subarray(0, got)
}
const handle = path => ({
  read: async (length, position) => bytes(path, position, length),
  readFile: async options => (options === undefined ? new Uint8Array(readFileSync(path)) : readFileSync(path, 'utf8')),
  stat: async () => ({ size: statSync(path).size }),
  close: async () => {},
})

const file = new WalkFile({ walksFilehandle: handle(walks), idxFilehandle: handle(`${walks}.idx`) })
const [first, count] = which.split('+').map(Number)
const haplotypes = which.includes('#') ? which.split(',') : (await file.getHeader()).haplotypes.slice(first, first + count)
const under = name => (name.split('#').length > 2 ? name.split('#', 2).join('#') : name.split('#')[0])

async function fromWalks() {
  const runs = await file.getRunsForRange(seq, Number(start), Number(end), {
    context: 0,
    contained: true,
    unabridged: 'all',
    byteBudget: Infinity,
    departureByteBudget: Infinity,
    haplotypes,
  })
  const { reference: r, walks: w, stretches: s } = runs
  const tracks = []
  for (let p = 0; p < w.names.length; p++) {
    if (w.names[p] !== seq) {
      const held = []
      for (let k = w.offsets[p]; k < w.offsets[p + 1]; k++) {
        held.push({ start: s.starts[k], bp: s.bp[k], against: s.against[k], offBefore: k === w.offsets[p] ? 0 : s.offBefore[k] })
      }
      tracks.push({ name: w.names[p], held })
    }
  }
  return { tracks, lo: r.starts[0], hi: r.starts.at(-1) + r.lengths.at(-1) }
}

function units() {
  const table = readFileSync(`${events}.idx`, 'utf8').split('\n').map(line => line.split('\t')).find(c => c[0] === seq)
  const text = (offset, length) => gunzipSync(bytes(events, Number(offset), Number(length))).toString().split('\n').slice(1, -1).map(line => line.split('\t'))
  const entries = text(table[1], table[2])
  return ['changes', 'lines'].map(kind => {
    const entry = entries.find(c => c[4] === kind)
    return text(entry[6], entry[7])
  })
}

const flip = strand => (strand === '+' ? '-' : '+')
const items = column => (column === '.' ? [] : column.split(',').map(Number))

// Each row's stretches over lo..hi, a track for each time it comes in
function fromLines(lo, hi) {
  const [changes, lines] = units()
  let leave = 0
  const places = changes.map(([dLeave, strands, dRejoin, own]) => {
    leave += Number(dLeave)
    return { leave, ls: strands[0], rejoin: leave + Number(dRejoin), rs: strands[1], own: Number(own) }
  })
  const wanted = new Set(haplotypes)
  const tracks = []
  for (const row of lines) {
    if (!wanted.has(under(row[0]))) continue
    let held = []
    const close = () => {
      if (held.length) tracks.push({ name: row[0], held })
      held = []
    }
    let from = Number(row[8])
    let strand = row[9]
    let own = 0
    let number = 0
    const read = (to, [added, skipped]) => {
      const bp = Math.abs(to - from)
      const parts = Math.ceil(Math.max(added, skipped) / 999)
      const step = Math.floor((bp - skipped) / (parts + 1))
      const inside = Math.min(from, to) >= lo && Math.max(from, to) <= hi
      if (parts > 0 && step >= 50 && inside) {
        const sign = to > from ? 1 : -1
        for (let i = 0; i < parts; i++) {
          const share = n => Math.floor((n * (i + 1)) / parts) - Math.floor((n * i) / parts)
          stretch(from + sign * step)
          from += sign * (step + share(skipped))
          own = share(added)
        }
      }
      stretch(to)
    }
    const stretch = to => {
      const [a, b] = from < to ? [from, to] : [to, from]
      const [s, e] = [Math.max(a, lo), Math.min(b, hi)]
      const against = strand === '-'
      const [cutBefore, cutAfter] = against ? [b > hi, a < lo] : [a < lo, b > hi]
      if (s >= e || cutBefore) close()
      if (s < e) held.push({ start: s, bp: e - s, against: Number(against), offBefore: held.length ? own : 0 })
      if (cutAfter) close()
    }
    const away = new Map()
    let place = 0
    const [adds, skipped] = [items(row[13]), items(row[14])]
    items(row[12]).forEach((d, i) => away.set((place += d), [adds[i], skipped[i]]))
    for (const [k, item] of items(row[11]).entries()) {
      number += Math.floor(item / 2)
      const c = places[number]
      const change = item % 2 === 0 ? c : { leave: c.rejoin, ls: flip(c.rs), rejoin: c.leave, rs: flip(c.ls), own: c.own }
      read(change.leave, away.get(k) ?? [0, 0])
      from = change.rejoin
      strand = change.rs
      own = change.own
    }
    read(Number(row[10]), away.get(items(row[11]).length) ?? [0, 0])
    close()
  }
  return tracks
}

function folded(tracks, lo, hi, threshold) {
  const cuts = [...new Set([lo, hi, ...tracks.flatMap(t => t.held.flatMap(s => [s.start, s.start + s.bp]))])].sort((a, b) => a - b)
  const offsets = [0]
  const stretches = { starts: [], bp: [], against: [], offBefore: [] }
  for (const { held } of tracks) {
    for (const s of held) {
      stretches.starts.push(s.start)
      stretches.bp.push(s.bp)
      stretches.against.push(s.against)
      stretches.offBefore.push(s.offBefore)
    }
    offsets.push(stretches.starts.length)
  }
  const fold = foldRuns(
    {
      reference: {
        track: { name: seq },
        nodes: cuts.slice(0, -1).map((place, i) => ({ name: `n${place}`, sequenceLength: cuts[i + 1] - place })),
        starts: Float64Array.from(cuts.slice(0, -1)),
      },
      tracks: tracks.map(t => ({ name: t.name, haplotype: under(t.name) })),
      offsets,
      stretches,
      leadBp: tracks.map(() => 0),
      tailBp: tracks.map(() => 0),
    },
    { threshold, referenceRevisits: 0 },
  )
  if (!fold.folded) throw new Error(fold.reason)
  const names = new Map(fold.tracks.map(t => [t.id, t.names]))
  return new Map(
    fold.branches.map(b => [
      [b.kind, b.form, `${b.refStart}-${b.refEnd}`, b.tracks.flatMap(id => names.get(id)).sort().join(',')].join(' '),
      [b.insertedBp, b.deletedBp],
    ]),
  )
}

// Each skip of 1 kb or more within a track, with its haplotypes
function skips(tracks) {
  const out = new Map()
  for (const { name, held } of tracks) {
    held.slice(1).forEach((b, i) => {
      const a = held[i]
      if (a.against !== b.against) return
      const [leave, rejoin] = a.against ? [b.start + b.bp, a.start] : [a.start + a.bp, b.start]
      if (rejoin - leave < 1000) return
      const key = `${leave}-${rejoin}+${b.offBefore}`
      out.set(key, [...(out.get(key) ?? []), under(name)].sort())
    })
  }
  return new Map([...out].map(([key, held]) => [`${key} ${held.join(',')}`, held.length]))
}

const { tracks: whole, lo, hi } = await fromWalks()
const lines = fromLines(lo, hi)
let differ = 0
function compare(label, a, b, more = '') {
  const lost = [...a.keys()].filter(key => !b.has(key))
  const extra = [...b.keys()].filter(key => !a.has(key))
  differ += lost.length + extra.length
  console.log(`  ${label}: ${a.size}, ${lost.length} lost, ${extra.length} extra${more}`)
  for (const key of [...lost.slice(0, 2).map(k => `    - ${k}`), ...extra.slice(0, 2).map(k => `    + ${k}`)]) console.log(key.slice(0, 200))
}
const held = tracks => tracks.reduce((sum, t) => sum + t.held.length, 0)
console.log(`${seq}:${start}-${end}, ${haplotypes.length} haplotypes: ${held(whole)} and ${held(lines)} stretches`)
for (const threshold of folds.split(',').map(Number)) {
  const [a, b] = [folded(whole, lo, hi, threshold), folded(lines, lo, hi, threshold)]
  const off = [...a].filter(([key]) => b.has(key)).map(([key, bp]) => Math.max(...bp.map((n, i) => Math.abs(n - b.get(key)[i]))))
  compare(`variants at ${threshold}`, a, b, `, bp off in ${off.filter(n => n > 0).length}, by at most ${Math.max(0, ...off)}`)
}
const [x, y] = [skips(whole), skips(lines)]
compare(`skips of 1 kb or more`, x, y, `, taken ${[...x.values()].reduce((a, b) => a + b, 0)} times`)
process.exit(differ ? 1 : 0)

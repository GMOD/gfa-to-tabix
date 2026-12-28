// node lines-folds.mjs <walks.gz> <events.gz> <seq> <start> <end> <haplotypes> <N,N,...> [node_modules]
// <haplotypes> is the first's number and how many, 0+60, or their names with commas between.
// The variants graph-fold draws of a walk file and of the lines in its events file (docs/events-format.md), with
// the haplotypes that have each and its bp, over one window whose edges split each walk. The fold is given the bp
// folded away in each stretch of the lines. How much of that lies in the window is not known of a stretch that the
// window cuts, and is taken from the walk file here, so that any other difference in bp is a fault. Then each skip of
// 1 kb or more and the haplotypes that have it, at its exact place, before any fold. A window that cuts no walk is folded
// once more with each contig's rows joined into one walk where a reader can. Exits 1 where
// anything differs.
// It needs @gmod/gfa-tabix and a @jbrowse/graph-fold that takes `foldedAway`. GRAPH_FOLD names another
// file to import that one from, such as a checkout's src/index.ts. lines-folds-fuzz.mjs runs it on random graphs
import { closeSync, openSync, readSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'

const flip = strand => (strand === '+' ? '-' : '+')
const items = column => (column === '.' ? [] : column.split(',').map(Number))
const under = name => (name.split('#').length > 2 ? name.split('#', 2).join('#') : name.split('#')[0])
// where a walk comes on to a stretch and where it goes off it
const on = s => (s.against ? s.start + s.bp : s.start)
const off = s => (s.against ? s.start : s.start + s.bp)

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

export async function packages(modules = 'node_modules') {
  const at = name => pathToFileURL(`${resolve(modules)}/${name}/esm/index.js`)
  const { WalkFile } = await import(at('@gmod/gfa-tabix'))
  const fold = process.env.GRAPH_FOLD
  const { foldRuns } = await import(fold ? pathToFileURL(resolve(fold)) : at('@jbrowse/graph-fold'))
  return { WalkFile, foldRuns }
}

async function fromWalks(file, seq, start, end, haplotypes) {
  const runs = await file.getRunsForRange(seq, start, end, {
    context: 0,
    contained: true,
    unabridged: 'all',
    byteBudget: Infinity,
    departureByteBudget: Infinity,
    haplotypes,
  })
  const { reference: r, walks: w, stretches: s } = runs
  // a fold reads on over a hole in the reference, so each place is moved down by the holes before it
  const moved = place => runs.holes.reduce((bp, h) => bp - Math.min(Math.max(place - h.start, 0), h.end - h.start), place)
  const tracks = []
  for (let p = 0; p < w.names.length; p++) {
    if (w.names[p] !== seq) {
      const held = []
      for (let k = w.offsets[p]; k < w.offsets[p + 1]; k++) {
        const start = moved(s.starts[k])
        const next = { start, bp: moved(s.starts[k] + s.bp[k]) - start, against: s.against[k], offBefore: held.length ? s.offBefore[k] : 0, away: [0, 0] }
        const last = held.at(-1)
        if (last && last.against === next.against && !next.offBefore && off(last) === on(next)) {
          last.start = Math.min(last.start, next.start)
          last.bp += next.bp
        } else held.push(next)
      }
      tracks.push({ name: w.names[p], at: w.starts[p], held, contig: [w.starts[p] + w.leadBp[p], w.ends[p] - w.tailBp[p]] })
    }
  }
  // in the contig's order, as the lines are read
  tracks.sort((a, b) => a.at - b.at)
  return { tracks, moved, lo: moved(r.starts[0]), hi: moved(r.starts.at(-1) + r.lengths.at(-1)) }
}

function units(events, seq) {
  const table = readFileSync(`${events}.idx`, 'utf8').split('\n').map(line => line.split('\t')).find(c => c[0] === seq)
  const text = (offset, length) => gunzipSync(bytes(events, Number(offset), Number(length))).toString().split('\n').slice(1, -1).map(line => line.split('\t'))
  const entries = text(table[1], table[2])
  return ['changes', 'lines'].map(kind => {
    const entry = entries.find(c => c[4] === kind)
    return text(entry[6], entry[7])
  })
}

// What the file folds away, as graph-fold asks for it: it refuses a fold that needs more than the lines hold
function foldedAt(events) {
  const tags = new Map(readFileSync(`${events}.idx`, 'utf8').split('\n', 1)[0].split('\t').slice(1).map(tag => [tag.slice(0, tag.indexOf(':')), tag.slice(tag.indexOf(':') + 3)]))
  return { threshold: Number(tags.get('floor')), apart: Number(tags.get('apart')) }
}

// Each row's stretches over lo..hi, a track for each time it comes in
function fromLines([changes, lines], haplotypes, moved, lo, hi) {
  let leave = 0
  const places = changes.map(([dLeave, strands, dRejoin, own]) => {
    leave += Number(dLeave)
    return { leave: moved(leave), ls: strands[0], rejoin: moved(leave + Number(dRejoin)), rs: strands[1], own: Number(own) }
  })
  const wanted = new Set(haplotypes)
  const tracks = []
  for (const row of lines.filter(row => wanted.has(under(row[0]))).sort((a, b) => a[2] - b[2])) {
    let held = []
    // the contig from the first of them to the last, and where the walk is on it
    let [first, last] = [0, 0]
    let at = Number(row[2]) + Number(row[6])
    const close = () => {
      if (held.length) tracks.push({ name: row[0], held, contig: [first, last], missing: row.slice(4, 6).map(Number) })
      held = []
    }
    let from = moved(Number(row[8]))
    let strand = row[9]
    let own = 0
    let number = 0
    const read = (to, away) => {
      const [a, b] = from < to ? [from, to] : [to, from]
      const [s, e] = [Math.max(a, lo), Math.min(b, hi)]
      const against = strand === '-'
      const [cutBefore, cutAfter] = against ? [b > hi, a < lo] : [a < lo, b > hi]
      if (s >= e || cutBefore) close()
      if (!held.length) first = at
      at += b - a + (away ? away[0] - away[1] : 0)
      if (s < e) held.push({ start: s, bp: e - s, against: Number(against), offBefore: held.length ? own : 0, away: away ?? [0, 0], cut: cutBefore || cutAfter })
      if (s < e) last = at
      if (cutAfter) close()
    }
    const folded = new Map()
    let place = 0
    const [adds, skipped] = [items(row[13]), items(row[14])]
    items(row[12]).forEach((d, i) => folded.set((place += d), [adds[i], skipped[i]]))
    const taken = items(row[11])
    taken.forEach((item, k) => {
      number += Math.floor(item / 2)
      const c = places[number]
      const change = item % 2 === 0 ? c : { leave: c.rejoin, ls: flip(c.rs), rejoin: c.leave, rs: flip(c.ls), own: c.own }
      read(change.leave, folded.get(k))
      from = change.rejoin
      strand = change.rs
      own = change.own
      at += own
    })
    read(moved(Number(row[10])), folded.get(taken.length))
    close()
  }
  return tracks
}

const byName = tracks => Map.groupBy(tracks, t => t.name)

// The first or last stretch of a track as far as it lies in the window, with what the walk file has folded away in
// that. Where the window's edge is in a skip that was folded away, the walk begins or stops short of it
function inWindow(track, k, whole) {
  const { held } = whole
  const s = track.held[k]
  const from = k === 0 ? on(held[0]) : on(s)
  const to = k === track.held.length - 1 ? off(held.at(-1)) : off(s)
  const first = k === 0 ? 0 : held.findLastIndex(h => on(h) === from)
  let [added, skipped] = [0, 0]
  let i = first
  for (; off(held[i]) !== to || (k > 0 && i < held.length - 1); i++) {
    added += held[i + 1].offBefore
    skipped += Math.abs(on(held[i + 1]) - off(held[i]))
  }
  return { ...s, start: Math.min(from, to), bp: Math.abs(to - from), away: [added, skipped] }
}

function withCutSums(tracks, walks) {
  const wholes = byName(walks)
  return [...byName(tracks)].flatMap(([name, all]) => {
    const whole = wholes.get(name) ?? []
    // a walk that skips the whole window in something folded away is not in it
    const own = all.filter(t => whole.some(w => t.contig[0] <= w.at && w.at <= t.contig[1]))
    if (all.some(t => !own.includes(t) && (t.held.length > 1 || !t.held[0].cut))) throw new Error(`${name} has a walk in the window by the lines alone`)
    if (whole.length !== own.length) throw new Error(`${name} has ${own.length} walks in the window by the lines and ${whole.length} by the walk file`)
    return own.map((track, t) => ({ ...track, held: track.held.map((s, k) => (s.cut ? inWindow(track, k, whole[t]) : s)) }))
  })
}

function folded(foldRuns, seq, tracks, lo, hi, rule, options) {
  const cuts = [...new Set([lo, hi, ...tracks.flatMap(t => t.held.flatMap(s => [s.start, s.start + s.bp]))])].sort((a, b) => a - b)
  const offsets = [0]
  for (const { held } of tracks) offsets.push(offsets.at(-1) + held.length)
  const all = tracks.flatMap(t => t.held)
  const fold = foldRuns(
    {
      reference: {
        track: { name: seq },
        nodes: cuts.slice(0, -1).map((place, i) => ({ name: `n${place}`, sequenceLength: cuts[i + 1] - place })),
        starts: Float64Array.from(cuts.slice(0, -1)),
      },
      tracks: tracks.map(t => ({ name: t.name, haplotype: under(t.name) })),
      offsets,
      stretches: { starts: all.map(s => s.start), bp: all.map(s => s.bp), against: all.map(s => Number(s.against)), offBefore: all.map(s => s.offBefore) },
      foldedAway: { kind: 'totals', ...rule, addedBp: all.map(s => s.away[0]), skippedBp: all.map(s => s.away[1]) },
      leadBp: tracks.map(() => 0),
      tailBp: tracks.map(() => 0),
    },
    { referenceRevisits: 0, ...options },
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

// Whether a reader can join two rows of a contig: not over N, nor where the graph lacks some of the contig and the
// second reads on further along the reference
function joins(a, b) {
  const [missing, n] = b.missing
  const [last, first] = [a.held.at(-1), b.held[0]]
  const further = last.against === first.against && (first.against ? on(first) < off(last) : on(first) > off(last))
  return !(n > 0) && !(missing > 0 && further)
}

// Each contig's walks as one, but where `breaks` says of one that it is not joined to the walk before it. What the
// contig has between them is what the later one adds before its first stretch
function joined(tracks, breaks) {
  const out = []
  tracks.forEach((track, t) => {
    const held = track.held.map(s => ({ ...s }))
    const last = out.at(-1)
    if (last?.name !== track.name || breaks[t]) {
      out.push({ ...track, held })
      return
    }
    const [first, ...rest] = held
    const between = track.contig[0] - last.contig[1]
    const before = last.held.at(-1)
    if (between === 0 && before.against === first.against && off(before) === on(first)) {
      before.start = Math.min(before.start, first.start)
      before.bp += first.bp
      before.away = [before.away[0] + first.away[0], before.away[1] + first.away[1]]
    } else last.held.push({ ...first, offBefore: between })
    last.held.push(...rest)
    last.contig = [last.contig[0], track.contig[1]]
  })
  return out
}

const count = tracks => tracks.reduce((sum, t) => sum + t.held.length, 0)

// What differs over a window, a part for each fold in `folds`, as foldRuns' options, and one for the skips: a
// name, how many there are, what the lines lack, what they have besides and where the bp differ
export async function compared({ WalkFile, foldRuns }, { walks, events, seq, start, end, which, folds }) {
  const file = new WalkFile({ walksFilehandle: handle(walks), idxFilehandle: handle(`${walks}.idx`) })
  const [first, some] = which.split('+').map(Number)
  const haplotypes = which.includes('#') ? which.split(',') : (await file.getHeader()).haplotypes.slice(first, first + some)
  const { tracks: whole, moved, lo, hi } = await fromWalks(file, seq, start, end, haplotypes)
  // a window inside a hole
  if (!(hi > lo)) return { haplotypes: haplotypes.length, stretches: [0, 0], parts: [] }
  const bare = fromLines(units(events, seq), haplotypes, moved, lo, hi)
  const lines = withCutSums(bare, whole)
  const rule = foldedAt(events)
  const part = (name, a, b) => ({
    name,
    size: a.size,
    lost: [...a.keys()].filter(key => !b.has(key)),
    extra: [...b.keys()].filter(key => !a.has(key)),
    off: [...a].filter(([key, bp]) => b.has(key) && String(bp) !== String(b.get(key))).map(([key, bp]) => `${key}: ${bp} bp and ${b.get(key)}`),
  })
  const parts = folds.map(options =>
    part(`variants at ${Object.values(options).join(' ')}`, ...[whole, lines].map(tracks => folded(foldRuns, seq, tracks, lo, hi, rule, options))),
  )
  // each walk of the one is that of the other, by name and then in the contig's order
  const ordered = tracks => [...byName(tracks)].sort(([a], [b]) => (a < b ? -1 : 1)).flatMap(([, held]) => held)
  if (bare.every(t => t.held.every(s => !s.cut))) {
    const breaks = ordered(lines).map((t, i, all) => i > 0 && all[i - 1].name === t.name && !joins(all[i - 1], t))
    const [a, b] = [whole, lines].map(tracks => joined(ordered(tracks), breaks))
    if (a.length < whole.length) {
      parts.push(...folds.map(options => part(`variants of joined rows at ${Object.values(options).join(' ')}`, ...[a, b].map(tracks => folded(foldRuns, seq, tracks, lo, hi, rule, options)))))
    }
  }
  parts.push(part('skips of 1 kb or more', skips(whole), skips(bare)))
  return { haplotypes: haplotypes.length, stretches: [count(whole), count(lines)], parts }
}

if (process.argv[1] === import.meta.filename) {
  const [walks, events, seq, start, end, which, folds, modules] = process.argv.slice(2)
  const window = { walks, events, seq, start: Number(start), end: Number(end), which, folds: folds.split(',').map(n => ({ threshold: Number(n) })) }
  const { haplotypes, stretches, parts } = await compared(await packages(modules), window)
  console.log(`${seq}:${start}-${end}, ${haplotypes} haplotypes: ${stretches.join(' and ')} stretches`)
  for (const { name, size, lost, extra, off } of parts) {
    console.log(`  ${name}: ${size}, ${lost.length} lost, ${extra.length} extra, bp off in ${off.length}`)
    for (const line of [...lost.slice(0, 2).map(k => `    - ${k}`), ...extra.slice(0, 2).map(k => `    + ${k}`), ...off.slice(0, 2).map(k => `    ${k}`)]) console.log(line.slice(0, 200))
  }
  process.exit(parts.some(({ lost, extra, off }) => lost.length + extra.length + off.length > 0) ? 1 : 0)
}

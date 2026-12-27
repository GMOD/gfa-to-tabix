#!/usr/bin/env node
// Holds what a graph track says that haplotypes skip of the reference to the assemblies: fails on
// each skip that rests on a gap in an assembly, a gap in the reference, a break in a contig or no
// jump of the haplotype. It also fails on each label that calls one a deletion, or what is added an
// insertion. A haplotype can have elsewhere what its walk skips, so a graph can't say that.
//
//   check-deletions.mjs [--known] [--try] [--page human,mouse,...] [--sample 3] [--seed 1] [--jobs 4]
//   check-deletions.mjs [--known] --name <page> [--walks <file or URL>] [--tier <prefix>]
//                       [--bubbles <file or URL>] [--gaps <bed>] [--moved <bed.gz>] [--variants <tsv>]
//
// The first reads jbrowse.org's pangenome pages as they are hosted: the files their configs name, by
// ranges, for each row of check-deletions/known-variants.tsv, in some windows by a fixed seed, and
// each coarse tier, a process a page. The second reads other files in place of a page's, and only
// the rows that those files can answer. --gaps, --moved and --variants take the place of the
// page's own lists. --moved is the list of moved copies (docs/moved-copies.md), which a page's
// config names once its plugin reads it. --known reads the rows and nothing else. --try is for
// what isn't released: it doesn't fail on a known fault that is mended there. --passes-gaps is for
// a plugin that hands the core the reference's own runs of N: check-deletions.sh knows which do.
//
// The rows are the variants we know: the true ones that have to be drawn, from end to end, and the
// false ones that must not be. The table's head says how.
//
// A walk file's window is 400 kb folded under 3.8 kb, and 1.4 Mb under 14.1 kb, the widest a
// linear track folds one before it draws the tier. A skip with one end in view is drawn
// where one with both can be parted, so each end of a known fault has a window of its own.
//
// It prints a row for each fault, then how many of each by page. Exits 1 on any, or where a row of
// the table doesn't hold, and 2 where a file can't be read or lacks a row's sequence. A window the reader refuses is untested:
// it is named, and one of the table's fails the check. A tier's turn with no other near its ends,
// half an inversion, is a fault too.
//
// Run it through check-deletions.sh. check-deletions-plants.py plants each fault.
import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { Bubbles, Tier, Walks, among, gapList, mostlyN, notListed } from './check-deletions/drawn.mjs'
import { ask, read } from './check-deletions/handle.mjs'

const here = new URL('./check-deletions/', import.meta.url)
const args = process.argv.slice(2)
const option = (name, otherwise) => {
  const i = args.indexOf(name)
  return i < 0 ? otherwise : args.splice(i, 2)[1]
}
const PAGES = {
  human: 'hprc-grch38',
  mouse: 'mouse-mm39',
  cattle: 'bovine-arsucd12',
  tomato: 'tomato-microtom',
  dog: 'dog-canfam4',
  fly: 'fly-dm6',
  rice: 'rice-agis1',
  arabidopsis: 'arabidopsis-tair10',
}
const flag = name => {
  const i = args.indexOf(name)
  return i >= 0 && args.splice(i, 1).length > 0
}
const onlyKnown = flag('--known')
const name = option('--name')
const trial = flag('--try') || !!name
const passesGaps = flag('--passes-gaps')
const pages = name ? [name] : option('--page', Object.keys(PAGES).join(',')).split(',')
const [sample, seed, jobs] = [+option('--sample', 3), +option('--seed', 1), +option('--jobs', 4)]
const own = { walks: option('--walks'), tier: option('--tier'), bubbles: option('--bubbles'), moved: option('--moved') }
const [gapsPath, variantsPath] = [option('--gaps'), option('--variants')]
if (args.length > 0 || pages.some(page => !PAGES[page]) || !name === Object.values(own).some(Boolean)) {
  const usage = readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(line => /^\/\/ {3,}/.test(line))
  console.error(usage.map(line => line.slice(5)).join('\n'))
  process.exit(2)
}

const NEAR = { size: 400_000, fold: 3846 }
const WIDE = { size: 1_400_000, fold: 14_100 }
const TIER_BELOW = 10_000
// a longer variant doesn't fit a view that reads the walk file
const WIDEST = 800_000
// how far a drawn end can be from a known one's
const END = 1000

async function hosted(page) {
  const config = JSON.parse(Buffer.from(await ask(`https://jbrowse.org/pangenome/${PAGES[page]}/config.json`)))
  const { adapter } = config.tracks.find(track => track.type === 'GraphTrack' && track.adapter.walksUri)
  const bubbles = config.tracks.find(track => track.adapter?.type === 'MinigraphBubbleAdapter')
  return { walks: `${adapter.walksUri}.walks.gz`, tier: adapter.coarse?.uri, bubbles: bubbles?.adapter.uri, moved: adapter.movedCopies }
}

function gapsOf(page) {
  if (gapsPath) return gapList(readFileSync(gapsPath, 'utf8'))
  const path = new URL(`gaps/${page}.bed.gz`, here)
  return gapList(existsSync(path) ? gunzipSync(readFileSync(path)).toString() : '')
}

const known = readFileSync(variantsPath ?? new URL('known-variants.tsv', here), 'utf8')
  .split('\n')
  .filter(line => line && line[0] !== '#')
  .map(line => line.split('\t'))
  .map(([page, ref, start, end, fold, expect, from, to, haplotypes, until, why]) => ({
    page, ref, start: +start, end: +end, fold, expect, from: +from, to: +to, haplotypes: +haplotypes, until: until === '.' ? '' : until, why,
  }))

function random(state) {
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

function sampled(lengths) {
  const next = random(seed)
  const total = lengths.reduce((sum, [, length]) => sum + length, 0)
  return Array.from({ length: sample }, (_, i) => {
    const { size, fold } = i % 3 === 2 ? WIDE : NEAR
    let at = Math.floor(next() * total)
    const [ref, length] = lengths.find(([, bp]) => (at -= bp) < 0)
    const start = Math.max(0, Math.min(length - size, at + length))
    return { ref, start, end: Math.min(length, start + size), fold }
  })
}

const failed = []
const skipped = []
const waiting = []
const counts = new Map()
const count = (page, what, by = 1) => {
  counts.set(page, { ...counts.get(page), [what]: (counts.get(page)?.[what] ?? 0) + by })
}

// A row that waits for a fix has to be wrong until then: right, it has to lose the word
function settle({ page, ref, from, to, until, why }, faults) {
  if (!until) {
    failed.push(...faults)
  } else if (faults.length > 0) {
    waiting.push({ ...faults[0], key: `waits for ${until}` })
  } else {
    const right = { page, place: `${ref}:${from}-${to}`, key: 'right now', text: `no longer waits for ${until}: ${why}` }
    ;(trial ? waiting : failed).push(right)
  }
}

// What the plugin's linear track reads, and what it folds under, for a view `WIDTH` px wide that
// holds the variant and a quarter of its length either side: its cutFor and foldFor. It takes the
// wide cut, twice the snapped one, else the snapped one, else the view alone
const WIDTH = 1200
const FOLD_PX = 10
function pageReads({ from, to }, length) {
  const around = (to - from) / 4
  const [start, end] = [Math.max(0, from - around), Math.min(length, to + around)]
  const level = 2 ** (Math.ceil(Math.log2(end - start) * 2 - 1e-9) / 2)
  const cuts = [2, 1].map(times => {
    const centre = Math.round((start + end) / (level * times)) * ((level * times) / 2)
    return {
      start: Math.max(0, Math.round(centre - 0.75 * level * times)),
      end: Math.min(length, Math.round(centre + 0.75 * level * times)),
      fold: Math.round((FOLD_PX * level) / WIDTH),
    }
  })
  return [...cuts, { start: Math.floor(start), end: Math.ceil(end), fold: Math.round((FOLD_PX * (end - start)) / WIDTH) }]
}

const isAt = (row, by) => drawn => Math.abs(drawn.start - row.from) <= by && Math.abs(drawn.end - row.to) <= by

const CALLED = 'called a deletion or an insertion'

async function judgeWindow(page, file, { ref, start, end, fold }) {
  const { drawn, refused } = await file.window(ref, start, end, [fold])
  const untested = refused ?? drawn[0].refused
  count(page, 'windows')
  if (untested) {
    skipped.push({ page, place: `${ref}:${start}-${end}`, key: 'untested', text: `${untested}, folded under ${fold} bp` })
    return
  }
  const { stated, called } = drawn[0]
  if (called) failed.push({ page, place: `${ref}:${start}-${end}`, key: CALLED, text: called })
  count(page, 'stated', stated.length)
  for (const s of stated) {
    const cause = s.why ?? s.causes[0]?.[1]
    const [place, key] = [`${ref}:${s.start}-${s.end}`, `${s.what} ${cause}`]
    if (!cause || failed.some(f => f.place === place && f.key === key)) continue
    count(page, key)
    failed.push({ page, place, key, text: `${s.label} | ${s.why ? '' : `${s.causes[0][0]}, `}drawn at ${ref}:${start}-${end}` })
  }
}

// A row's own window is where its fault was seen. The page's is what a reader sees who goes there.
// It needn't show a skip that is no loss: one where a contig turns at a break is drawn only where
// the fold hides the break
async function judgeWalkRow(page, file, row, length) {
  const own = await readRow(file, row, { ...row, fold: +row.fold })
  let faults = own
  if (faults.length === 0 && row.expect !== 'skipped' && row.to - row.from <= WIDEST) {
    for (const reads of pageReads(row, length)) {
      faults = await readRow(file, row, reads)
      if (faults[0]?.key !== 'untested') break
    }
  }
  if (faults[0]?.key === 'untested') failed.push(...faults.map(fault => ({ page, ...fault })))
  else settle(row, faults.map(fault => ({ page, ...fault })))
}

async function readRow(file, row, { start, end, fold }) {
  const { ref, expect, from, to, haplotypes, why } = row
  const { drawn, refused } = await file.window(ref, start, end, [fold], isAt(row, END))
  const untested = refused ?? drawn[0].refused
  const fault = (key, text) => [{ place: `${ref}:${from}-${to}`, key, text: `${text} | ${why} | read at ${start}-${end} under ${fold} bp` }]
  if (untested) return fault('untested', untested)
  const { stated, arcs, called } = drawn[0]
  if (called) return fault(CALLED, called)
  if (expect === 'not') {
    const wrong = stated[0]?.label ?? (arcs.length > 0 ? 'an arc with no words' : undefined)
    return wrong ? fault('drawn, and false', wrong) : []
  }
  const skip = stated.find(s => s.what === 'skipped' && (expect === 'skipped' || (!s.why && s.causes.length === 0)))
  if (!skip) return fault('true, and not drawn', stated[0]?.label ?? 'nothing')
  return expect === 'deleted' && file.moved && notListed(skip.label) !== haplotypes ? fault('true, and of another number', `${skip.label} | ${haplotypes} by the table`) : []
}

// The two sides of an inversion can turn at different copies of a repeat, and a tier draws nothing
// smaller than TIER_BELOW
function judgeTierRow(page, row, ways) {
  const { ref, from, to, expect, why } = row
  const at = ways.filter(isAt(row, expect === 'inverted' ? TIER_BELOW : END))
  const turned = new Set(at.map(way => way.turns).filter(Boolean))
  const is = { not: at.length > 0, deleted: at.some(way => !way.turns), inverted: turned.size === 2 }[expect]
  const right = expect === 'not' ? !is : is
  const text = `${at.map(way => way.turns ?? 'skip').join(' and ') || 'nothing'} there | ${why}`
  const key = expect === 'not' ? 'tier: drawn, and false' : 'tier: true, and not drawn'
  settle(row, right ? [] : [{ page, place: `${ref}:${from}-${to}`, key, text }])
}

// A stretch where genomes vary reads as neither empty nor one solid block
async function judgeBubbles(page, file, row) {
  const { ref, from, to, haplotypes: least, why } = row
  const rows = await file.rows(ref, from, to)
  const solid = rows.filter(([start, end]) => 2 * (Math.min(end, to) - Math.max(start, from)) > to - from)
  const right = rows.length >= least && solid.length === 0
  const text = `${rows.length} bubbles, ${solid.length} over half of it | ${why}`
  settle(row, right ? [] : [{ page, place: `${ref}:${from}-${to}`, key: 'variability', text }])
}

async function judgeTier(page, file, lengths, rows) {
  for (const { ref } of rows) among(lengths.map(([name]) => name), ref)
  for (const [ref, length] of lengths) {
    const here = rows.filter(row => row.ref === ref)
    if (onlyKnown && here.length === 0) continue
    const ways = await file.sequence(ref, length, TIER_BELOW)
    for (const row of here) judgeTierRow(page, row, ways)
    if (onlyKnown) continue
    const turns = ways.filter(way => way.turns)
    const skips = ways.filter(way => !way.turns)
    count(page, 'tier skips', skips.length)
    const faults = [
      ...skips.filter(way => mostlyN(way.n, way.end - way.start)).map(way => ({ way, key: 'tier: a gap in the reference' })),
      ...turns
        .filter(a => !turns.some(b => b.turns !== a.turns && 2 * (Math.abs(a.start - b.start) + Math.abs(a.end - b.end)) < a.end - a.start))
        .map(way => ({ way, key: 'tier: half an inversion' })),
    ]
    for (const { way, key } of faults) {
      count(page, key)
      failed.push({ page, place: `${ref}:${way.start}-${way.end}`, key, text: `${way.end - way.start} bp, ${way.own} bp in place, ${way.n} N` })
    }
  }
}

async function judgePage(page) {
  const files = name ? own : await hosted(page)
  const gaps = gapsOf(page)
  const rows = known.filter(row => row.page === page)
  count(page, 'known variants', rows.length)
  const on = kind => rows.filter(row => (/^\d/.test(row.fold) ? 'walks' : row.fold) === kind)
  if (files.tier) {
    const file = new Tier(files.tier, gaps)
    await judgeTier(page, file, await file.lengths(), on('tier'))
  }
  if (files.bubbles) {
    const file = new Bubbles(files.bubbles)
    for (const row of on('bubbles')) await judgeBubbles(page, file, row)
  }
  if (!files.walks) return
  const file = new Walks(files.walks, gaps, passesGaps, files.moved)
  const lengths = [...(await file.file.getSequenceLengths())]
  for (const { ref } of on('walks')) among(lengths.map(([name]) => name), ref)
  const windows = onlyKnown ? [] : sampled(lengths)
  const reads = [...on('walks').map(row => () => judgeWalkRow(page, file, row, lengths.find(([name]) => name === row.ref)[1])), ...windows.map(w => () => judgeWindow(page, file, w))]
  let next = 0
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (next < reads.length) await reads[next++]()
    }),
  )
}

const started = performance.now()

// Each page in a process of its own, `jobs` at once: what it prints, then the worst it exits with
async function judgeApart() {
  const left = [...pages]
  let worst = 0
  await Promise.all(
    Array.from({ length: jobs }, async () => {
      while (left.length > 0) {
        const page = left.shift()
        const asked = ['--page', page, '--sample', `${sample}`, '--seed', `${seed}`, ...(onlyKnown ? ['--known'] : []), ...(trial ? ['--try'] : []), ...(passesGaps ? ['--passes-gaps'] : []), ...(gapsPath ? ['--gaps', gapsPath] : []), ...(variantsPath ? ['--variants', variantsPath] : [])]
        const child = spawn(process.execPath, [fileURLToPath(import.meta.url), ...asked], { stdio: ['ignore', 'pipe', 'inherit'] })
        const said = []
        child.stdout.on('data', part => said.push(part))
        // read after the wait, as another page can have ended meanwhile
        const exits = await new Promise(resolve => child.on('close', code => resolve(code ?? 2)))
        worst = Math.max(worst, exits)
        process.stdout.write(Buffer.concat(said))
      }
    }),
  )
  console.log(`${pages.length} pages in ${Math.round((performance.now() - started) / 1000)} s`)
  process.exit(worst)
}

if (pages.length > 1) await judgeApart()
try {
  await judgePage(pages[0])
} catch (e) {
  console.error(`check-deletions: ${e.stack}`)
  process.exit(2)
}
for (const { page, place, key, text } of [...failed, ...waiting, ...skipped]) console.log(`${page}\t${place}\t${key}\t${text}`)
for (const [page, seen] of counts) console.log(`${page}: ${Object.entries(seen).map(([what, n]) => `${n} ${what}`).join(', ')}`)
const seconds = Math.round((performance.now() - started) / 1000)
console.log(`${pages[0]}: ${failed.length} faults, ${waiting.length} known ones that wait for a fix, ${skipped.length} of the sampled windows untested; ${seconds} s, ${(read.bytes / 1e6).toFixed(1)} MB in ${read.requests} requests`)
process.exitCode = failed.length > 0 ? 1 : 0

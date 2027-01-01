// labels.mjs: what a hover says of a skip and of added sequence, `skips 94.2 kb, 373 of 452 spanning haplotypes; 316 of
// them may have it near by`, held to the walk file. The plugin's hovers are read as it folds a window, with its list of
// moved copies and the reference's runs of N, and again at the half, double and shifted windows of zoom.mjs;
// panbandage's as it folds the window's cut at 1 kb, with neither.
//   words      no line of any hover calls a skip a deletion or added sequence an insertion. Only an outside source can: a
//              haplotype can have elsewhere what its walk skips
//   place      some haplotype's walk leaves the reference and comes back on it at just the bases that the hover names
//   size       the bp between the two, and the least and the most of their own that the haplotypes have there
//   who        the haplotypes whose walks do, counted, and by the names that a node's hover lists
//   spanning   in "373 of 452 spanning", those with reference on both sides of it on one stretch of a contig
//   list       how many of them the list names on a line whose stretch holds the skip. It speaks of a pure skip alone
//   unread     a label that this check can't read
// A walk's steps come from the rows of the walk file (gfa-tabix's getRunsForRange), and nothing of the fold is asked for
// them. gate.sh runs it over every gate window of each species.
//
// usage: node labels.mjs <stack dir> [part/parts [window id]], over the windows that walk-files.tsv names. WALKS_DIR and
// LISTS are folders to read a walk file and a list from by their names. Exits 1 on a label that doesn't hold, or a window
// that the plugin doesn't draw. Another read can be too large for its host, which then draws none and says nothing
import { existsSync, readFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { movedLines } from './moved.mjs'
import { hostReads } from './reads.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const rowsOf = file =>
  readFileSync(file, 'utf8')
    .split('\n')
    .filter(line => line && !line.startsWith('#'))

const CALLED = /\b(?:deletions?|insertions?|deleted|inserted)\b|\bin place of\b/i

const SIZE = '(?:about )?([\\d,.]+) (bp|kb|Mb)(?: to ([\\d,.]+) (bp|kb|Mb))?'
const LABEL = new RegExp(
  `^(?:skips ${SIZE})?(?:(?:^|, )adds ${SIZE})?(?: \\(cluster of [\\d,]+ alleles\\))?` +
    ', ([\\d,]+)(?: of ([\\d,]+) spanning)? haplotypes?(?:; (all of them|it|([\\d,]+) of them) may have it near by)?$',
)
// the other branches of a fold, which other checks or none hold
const OTHER = /^(?:walk end|repeat|out-of-order|inversion|overhang|junction|length only)\b/
const number = text => Number(text.replaceAll(',', ''))
const UNIT = { bp: 1, kb: 1e3, Mb: 1e6 }
// a printed length, and how far off its last digit leaves it
const length = (digits, unit) => ({ bp: number(digits) * UNIT[unit], within: (0.5001 * UNIT[unit]) / 10 ** (digits.split('.')[1]?.length ?? 0) })
export const lengths = ([from, unit, to, toUnit]) => from && [length(from, unit), length(to ?? from, toUnit ?? unit)]
export const fits = (said, least, most) => [least, most].every((bp, i) => Math.abs(said[i].bp - bp) <= said[i].within)

export function readLabel(text) {
  const m = /^(?:skips|adds) /.test(text) ? LABEL.exec(text) : undefined
  return m && { skips: lengths(m.slice(1, 5)), adds: lengths(m.slice(5, 9)), haplotypes: number(m[9]), spanning: m[10] && number(m[10]), listed: m[11] === undefined ? 0 : m[12] ? number(m[12]) : number(m[9]) }
}

// The two bases of the reference a hover's line names, as a stretch between them
export function placeOf(text) {
  const between = /, between .*:([\d,]+) and ([\d,]+)$/.exec(text)
  const over = /:([\d,]+)-([\d,]+)(?:, past the region's edge)?$/.exec(text)
  return between ? [number(between[1]), number(between[2]) - 1] : over ? [number(over[1]) - 1, number(over[2])] : undefined
}

export const haplotypeOf = contig => contig.split('#').slice(0, 2).join('#')

// Stretches in order, joined where they touch
const merged = spans =>
  spans
    .toSorted((a, b) => a.start - b.start)
    .reduce((out, { start, end }) => {
      const last = out.at(-1)
      return last && start <= last.end ? [...out.slice(0, -1), { start: last.start, end: Math.max(last.end, end) }] : [...out, { start, end }]
    }, [])

// Each haplotype's walks over a window: the reference that each of its pieces has, and each step from one stretch of it
// to the next that leaves some between, or none, going on the way it went or turning. A step with contig the graph lacks
// shows nothing of what the haplotype has there. Beside a block that a piece reads turned round, what it leaves out lies
// between two stretches that it doesn't read one after the other: it has the reference up to each side and none between
export function walksOf({ refName, walks: w, stretches: s }, END_KINDS) {
  const by = new Map()
  const stretch = k => ({ start: s.starts[k], end: s.starts[k] + s.bp[k], against: s.against[k] === 1 })
  const step = (a, b, own) => {
    const [low, high] = [Math.min(a.end, b.end), Math.max(a.start, b.start)]
    const goesOn = a.against === b.against ? (a.against ? b.end <= a.start : b.start >= a.end) : low < high
    return goesOn ? [{ low, high, own }] : []
  }
  for (const [p, contig] of w.names.entries()) {
    const [first, last] = [w.offsets[p], w.offsets[p + 1] - 1]
    if (contig !== refName && first <= last) {
      const spans = Array.from({ length: last - first + 1 }, (_, i) => stretch(first + i))
      // where a piece goes on to or comes from past the read: a stretch that starts or ends at a base not in it
      const past = (table, from) => {
        const at = { start: table.pos[p], end: table.pos[p], against: table.reversed[p] === 1 }
        return ['beyond', 'elsewhere'].includes(END_KINDS[table.kinds[p]]) && table.missingBp[p] === 0 && at.against === from.against ? [at] : []
      }
      const steps = [
        ...past(w.before, spans[0]).flatMap(at => step(at, spans[0], w.before.ownBp[p])),
        ...spans.slice(1).flatMap((b, i) => step(spans[i], b, s.offBefore[first + i + 1])),
        ...past(w.after, spans.at(-1)).flatMap(at => step(spans.at(-1), at, w.after.ownBp[p])),
      ]
      const turns = spans.some(x => x.against !== spans[0].against)
      const besideTurn = merged(turns ? spans : []).flatMap(({ start: high }, i, read) => {
        const low = read[i - 1]?.end
        return i > 0 && !steps.some(x => x.low === low && x.high === high) ? [{ low, high, own: 0 }] : []
      })
      const held = by.get(haplotypeOf(contig)) ?? { steps: [], pieces: [] }
      by.set(haplotypeOf(contig), { steps: [...held.steps, ...steps, ...besideTurn], pieces: [...held.pieces, spans] })
    }
  }
  return by
}

// What of a label isn't so at a place of the reference, by the walks that a fold under `belowBp` draws: a skip with less
// than that of its own, or as much or more added
function wrongs(said, [start, end], { walks, lines, belowBp, names = [] }) {
  const made = [...walks].flatMap(([h, { steps }]) => steps.filter(x => x.low === start && x.high === end && (x.own >= belowBp) === !!said.adds).map(x => ({ h, own: x.own })))
  const who = new Set(made.map(m => m.h))
  if (who.size === 0) return [['place', `no walk leaves the reference at ${start} and comes back on it at ${end}`]]
  const own = made.map(m => m.own).sort((a, b) => a - b)
  const spanning = [...walks.values()].filter(({ pieces }) => pieces.some(spans => spans.some(x => x.start < start) && spans.some(x => x.end > end))).length
  const listed = said.adds ? 0 : [...who].filter(h => lines.some(l => l.stretch[0] <= start && end <= l.stretch[1] && l.haplotypes.has(h))).length
  const others = names.filter(h => !who.has(h))
  return [
    said.skips && !fits(said.skips, end - start, end - start) && ['size', `${end - start} bp skipped`],
    said.adds && !fits(said.adds, own[0], own.at(-1)) && ['size', `${own[0]} to ${own.at(-1)} bp of their own`],
    (said.haplotypes !== who.size || others.length > 0) && ['who', `${who.size} haplotypes${others.length > 0 ? `, ${others.slice(0, 3).join(', ')} not among them` : ''}`],
    said.spanning !== undefined && said.spanning !== spanning && ['spanning', `${spanning} span it`],
    said.listed !== listed && ['list', `${listed} on the list`],
  ].filter(Boolean)
}

// Every hover of a drawn fold with a line on a skip or on added sequence, each line held at the place its hover names. A
// `breakpoint` line stands on one end alone, so the fold's own event gives the other
export function heldLabels({ hovers, events, haplotypeName, ...drawn }) {
  const out = []
  const said = new Set()
  for (const { lines, ids } of hovers) {
    const of = part => lines.filter(l => l.part === part).map(l => l.text)
    const labels = of('event')
    const [place] = [...of('title'), ...of('where'), ...of('span')]
    // of a node of these haplotypes' own, and not of the reference or for several branches, those that its hover names
    const names = of('title').length > 0 && labels.length === 1 ? of('names').filter(text => !/^and [\d,]+ more /.test(text)).flatMap(text => text.split(', ')) : []
    for (const { text } of lines.filter(l => CALLED.test(l.text))) out.push({ text, wrong: [['words', 'only an outside source can say so']] })
    for (const line of labels) {
      const text = line.replace(/^breakpoint: /, '')
      const label = readLabel(text)
      if (label) {
        const at = place && placeOf(place)
        const ends = events.filter(e => e.label === text && (line === text || ids.includes(e.from) || ids.includes(e.to))).map(e => [Math.min(e.refStart, e.beyond ?? e.refStart), Math.max(e.refEnd, e.beyond ?? e.refEnd)])
        const spot = line === text ? at : ends.find(([a, b]) => at && (at[1] === a || at[0] === b))
        const shown = names.map(name => [...drawn.walks.keys()].find(h => haplotypeName(h) === name) ?? name)
        said.add(text)
        out.push({ text: line, place: spot, wrong: spot ? wrongs(label, spot, { ...drawn, names: shown }) : [['place', `the hover names ${place ?? 'none'}, no end of it`]] })
      } else if (!OTHER.test(text)) out.push({ text: line, wrong: [['unread', 'no label that this check reads']] })
    }
  }
  // a label that no hover shows, as of a skip between two pieces of a walk
  for (const e of events) if (!said.has(e.label) && !OTHER.test(e.label)) out.push({ text: e.label, hidden: true, wrong: CALLED.test(e.label) ? [['words', 'only an outside source can say so']] : [] })
  return out
}

// The hosted graphs with gate windows, and what the plugin hands a fold beside the walks of one, so that its labels say no
// more than is known: the reference's runs of N and the lines of the graph's list, for a sequence by its name
export const walkFiles = () => rowsOf(join(here, 'walk-files.tsv')).map(line => line.split('\t')).map(([url, list, windows]) => ({ url, list: list === '-' ? undefined : list, windows }))
const from = (folder, url) => (folder && existsSync(join(folder, basename(url))) ? join(folder, basename(url)) : undefined)
const bytesOf = async url => {
  const path = from(process.env.LISTS, url)
  if (path) return readFileSync(path)
  const answer = await fetch(url)
  return answer.ok ? Buffer.from(await answer.arrayBuffer()) : Promise.reject(new Error(`${url} answers ${answer.status}`))
}
export async function knownBeside(file, list) {
  const missing = Map.groupBy(
    rowsOf(join(here, 'reference-gaps.tsv')).map(line => line.split('\t')),
    ([sample, sequence]) => `${sample} ${sequence}`,
  )
  const { graph, references, haplotypes } = await file.getHeader()
  const names = await file.getReferenceSequences()
  const listed = list ? movedLines(await bytesOf(list), { graph, reference: references[0], sequences: new Set(names.map(n => n.split('#').at(-1))), haplotypes: new Set(haplotypes) }) : new Map()
  return refName => {
    const [sample, , contig] = refName.split('#')
    const lines = listed.get(contig) ?? []
    return {
      lines,
      options: {
        referenceGaps: (missing.get(`${sample} ${contig}`) ?? []).map(c => [Number(c[2]), Number(c[3])]),
        movedCopies: lines.map(l => ({ start: l.stretch[0], end: l.stretch[1], haplotypes: [...l.haplotypes] })),
      },
    }
  }
}

async function main(stackArg, part = '0/1', only) {
  const stack = resolve(stackArg)
  const gt = await import(`${stack}/node_modules/@gmod/gfa-tabix/esm/index.js`)
  const core = p => import(`${stack}/node_modules/@jbrowse/bandage-core/dist/${p}.js`)
  const [{ foldThreadRuns }, { foldedCut }, { autoFoldBp }, { haplotypeName }] = await Promise.all(['threadFoldRuns', 'foldedCut', 'graphTransform', 'threadFold'].map(core))
  const { printers } = await import('./printed.mjs')
  const { zoomWindows } = await import('./zoom.mjs')
  const print = await printers(stack)
  const [mine, parts] = part.split('/').map(Number)
  const tally = { windows: 0, labels: 0, wrong: 0, listed: 0, refused: 0, undrawn: 0 }
  const context = gt.CUT_PRESETS.browser.context
  let at = -1
  for (const { url, list, windows } of walkFiles()) {
    const path = from(process.env.WALKS_DIR, url)
    const file = new gt.WalkFile(path ? { walksPath: path } : { walksUrl: url })
    const sizes = await file.getSequenceLengths()
    const known = await knownBeside(file, list)
    const reads = await hostReads(stack, file, gt)
    for (const id of new Set(rowsOf(join(here, windows)).map(l => JSON.parse(l).id))) {
      if (only ? id !== only : ++at % parts !== mine) continue
      const [refName, range] = [id.slice(0, id.lastIndexOf(':')), id.slice(id.lastIndexOf(':') + 1)]
      const [start, end] = range.split('-').map(Number)
      const w = { refName, start, end }
      const inSequence = z => ({ refName, start: Math.max(0, z.start), end: Math.min(sizes.get(refName), z.end) })
      const { lines, options } = known(refName)
      tally.windows++
      for (const [name, win] of [['plugin', w], ...zoomWindows(w, inSequence).map(z => [`plugin, ${z.name}`, z.win]), ['panbandage', w]]) {
        const plugin = name !== 'panbandage'
        const belowBp = plugin ? autoFoldBp({ nodes: [] }, { data: { region: `w:${win.start}-${win.end}` } }) : 1000
        const byRuns = async () => {
          const { runs, abridged } = await reads.pluginRuns(win)
          return { ...foldThreadRuns(runs, belowBp, { ...options, ownRuns: gt.ownRuns(runs) }), abridged }
        }
        const byCut = async () => {
          const { unfolded, abridged } = await reads[plugin ? 'pluginCut' : 'panbandageCut'](win)
          const { graph, threadEvents: events, foldRefusal: reason } = foldedCut(unfolded, belowBp, { region: { start: win.start, end: win.end }, ...(plugin ? options : {}) })
          return { folded: !!events, graph, events, reason, abridged, cut: true }
        }
        const drawing = async () => {
          const runs = plugin ? await byRuns() : undefined
          return runs?.folded ? runs : byCut()
        }
        const fold = await drawing().catch(e => (e.regionTooLarge ? { folded: false, reason: e.message } : Promise.reject(e)))
        if (!fold.folded) {
          tally.refused++
          if (name === 'plugin') tally.undrawn++
          console.log(`refused ${id} (${name}): ${fold.reason}`)
          continue
        }
        const held = heldLabels({ hovers: print.hovers(fold.graph, fold.events, fold.abridged), events: fold.events, haplotypeName, walks: walksOf(await file.getRunsForRange(refName, win.start, win.end, { context, contained: true }), gt.END_KINDS), lines: plugin ? lines : [], belowBp })
        const bad = held.filter(h => h.wrong.length > 0)
        tally.labels += held.length
        tally.wrong += bad.length
        tally.listed += held.filter(h => / may have it near by$/.test(h.text)).length
        console.log(`${bad.length > 0 ? 'WRONG' : 'ok   '} ${id} (${name}, under ${belowBp} bp${plugin && fold.cut ? ', by its cut' : ''}${fold.abridged ? `, ${gt.hollowWalks(fold.abridged).length} walks hollow` : ''}): ${held.length} labels, ${held.filter(h => h.hidden).length} in no hover`)
        for (const { text, place, wrong } of bad.slice(0, 5)) console.log(`  red ${wrong.map(x => x[0]).join(' ')} "${text}"${place ? ` at ${place.join('-')}` : ''}: ${wrong.map(x => x[1]).join('; ')}`)
      }
    }
  }
  const failed = tally.wrong > 0 || tally.undrawn > 0 || tally.windows === 0
  console.log(`${failed ? 'FAIL' : 'PASS'}: ${tally.windows} windows, ${tally.labels} labels, ${tally.listed} with the list's number, ${tally.wrong} wrong; ${tally.refused} reads too large for their host, ${tally.undrawn} of them a window as the plugin opens it`)
  process.exit(failed ? 1 : 0)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(...process.argv.slice(2))

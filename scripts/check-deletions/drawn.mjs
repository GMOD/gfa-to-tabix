// What a graph track draws or names as reference that haplotypes lack, over a window of a walk
// file or a whole sequence of a coarse tier, and what in the assemblies bears each one out.
//
// The drawing is the plugin's: the reader's runs of the window, or its cut where the runs are
// refused, folded by bandage-core. The evidence is read apart from it: each haplotype's jumps
// between its stretches of reference, by contig position, held to where its W lines start and
// to a list of the runs of N in the assemblies, and all that any of its walks has of the
// reference it is said to lack.
//
// A walk has what the graph aligned. Reference that a haplotype has as sequence of its own,
// turned round or too unlike to align, reads as lacking here: only its assembly tells.
import { gunzipSync } from 'node:zlib'
import { CUT_PRESETS, GfaTabixFile, WalkFile } from '@gmod/gfa-tabix'
import * as reader from '@gmod/gfa-tabix'
import { TabixIndexedFile } from '@gmod/tabix'
import { deletionEdges } from '@jbrowse/bandage-core/deletionEdges'
import { columnPick, foldedCut } from '@jbrowse/bandage-core/foldedCut'
import { loadGraph } from '@jbrowse/bandage-core/pipeline'
import { foldThreadRuns } from '@jbrowse/bandage-core/threadFoldRuns'
import { handle } from './handle.mjs'

const LEAST_N = 10
const [PIECE, PIECES] = [100_000, 8]

// Runs of N by sequence, from BED text, in order and joined where they touch
export function gapList(text) {
  const by = new Map()
  for (const line of text.split('\n')) {
    if (line && line[0] !== '#') {
      const [name, start, end] = line.split('\t')
      if (!by.has(name)) by.set(name, [])
      by.get(name).push([+start, +end])
    }
  }
  for (const [name, runs] of by) by.set(name, joined(runs).filter(([a, b]) => b - a >= LEAST_N))
  return by
}

// Spans in order, joined where they touch
function joined(spans) {
  const out = []
  for (const span of spans.sort((a, b) => a[0] - b[0])) {
    const last = out.at(-1)
    if (last && span[0] <= last[1]) last[1] = Math.max(last[1], span[1])
    else out.push(span)
  }
  return out
}

function after(runs, at) {
  let lo = 0
  let hi = runs.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (runs[mid][1] <= at) lo = mid + 1
    else hi = mid
  }
  return lo
}

export function nWithin(runs = [], start, end) {
  let bp = 0
  for (let i = after(runs, start); i < runs.length && runs[i][0] < end; i++) {
    bp += Math.min(end, runs[i][1]) - Math.max(start, runs[i][0])
  }
  return bp
}

// `name`, which a file has to have: one it lacks would read as nothing drawn there
export function among(names, name) {
  if (!names.includes(name)) throw new Error(`no ${name} in the file, which has ${names.slice(0, 3).join(', ')} ...`)
  return name
}

// Reference mostly N says nothing of what is missing
export const mostlyN = (n, bp) => n > 0 && 2 * n >= bp

const haplotypeOf = contig => contig.split('#').slice(0, 2).join('#')
const contigOf = name => name.replace(/ piece \d+$/, '').replace(/:\d+-\d+$/, '')

const ELSEWHERE = 'the haplotype has it elsewhere'

export class Walks {
  // `passed` where the plugin hands the fold the reference's own runs of N, and `moved` its
  // list of moved copies, where it has one. A list that can't be read fails the check
  constructor(url, gaps, passed, moved) {
    this.passed = passed
    this.data = handle(url)
    this.file = new WalkFile({ walksFilehandle: this.data, idxFilehandle: handle(`${url}.idx`) })
    this.moved = moved && new reader.MovedCopiesFile({ file: handle(moved), walks: this.file })
    this.gaps = gaps
    this.tiles = new Map()
    this.spans = new Map()
    this.units = new Map()
  }

  // The starts of the W lines that the tile at a base of the reference holds, by contig
  async linesAt(ref, at) {
    if (!this.units.has(ref)) {
      const units = (await this.file.getUnits(ref)).filter(u => u.kind === 'tile')
      this.units.set(ref, units.sort((a, b) => a.start - b.start))
    }
    const units = this.units.get(ref)
    const unit = units[Math.min(after(units.map(u => [u.start, u.end]), at), units.length - 1)]
    if (!this.tiles.has(unit.offset)) {
      if (this.tiles.size > 60) this.tiles.delete(this.tiles.keys().next().value)
      this.tiles.set(unit.offset, this.linesOf(unit))
    }
    return { lines: await this.tiles.get(unit.offset), end: unit.end }
  }

  async linesOf(unit) {
    const lines = new Map()
    for (const row of gunzipSync(await this.data.read(unit.length, unit.offset)).toString().split('\n')) {
      const [, , , kind, path, start] = row.split('\t', 6)
      if (kind === 'walk' || kind === 'abridged') {
        if (!lines.has(path)) lines.set(path, new Set())
        lines.get(path).add(+start)
      }
    }
    return lines
  }

  async runs(ref, start, end) {
    const { abridged, ...runs } = await this.file.getRunsForRange(ref, start, end, {
      context: 1000,
      contained: true,
      byteBudget: 8_000_000,
      departureByteBudget: 2_000_000,
    })
    return runs
  }

  // The reference that each haplotype's walks have between two bases, by haplotype
  async had(ref, start, end) {
    const key = `${ref}:${start}-${end}`
    if (!this.spans.has(key)) this.spans.set(key, this.runs(ref, start, end).then(runs => hadOf(runs, start, end)))
    return this.spans.get(key)
  }

  // How much of the reference between two bases a haplotype's walks have, those of the window
  // from its runs, and the rest read: whole, or `PIECES` pieces of a longer stretch, scaled
  async hasOf(haplotype, ref, start, end, window) {
    let bp = nWithin(window.had.get(haplotype), start, end)
    for (const [from, to] of [[start, Math.min(end, window.start)], [Math.max(start, window.end), end]]) {
      if (to <= from) continue
      const step = to - from <= PIECES * PIECE ? PIECE : (to - from - PIECE) / (PIECES - 1)
      for (let at = from; at < to; at += step) {
        const [a, b] = [Math.floor(at), Math.min(to, Math.floor(at) + PIECE)]
        if (b > a) bp += nWithin((await this.had(ref, a, b)).get(haplotype), a, b) * Math.max(1, step / PIECE)
      }
    }
    return bp
  }

  // What the track states over a window under each fold, or why it draws none: all of it, or
  // what is `wanted` by its ends
  async window(ref, start, end, folds, wanted = () => true) {
    let runs
    try {
      runs = await this.runs(ref, start, end)
    } catch (e) {
      return { refused: e.name }
    }
    const jumps = await this.jumps(runs, ref, start, end)
    const known = {
      ...(this.passed ? { referenceGaps: this.gaps.get(ref) ?? [] } : {}),
      ...(this.moved ? { movedCopies: await this.moved.getMovedCopies(ref) } : {}),
    }
    const drawn = []
    for (const fold of folds) {
      let made = foldThreadRuns(runs, fold, known)
      if (!made.folded) {
        try {
          const cut = await this.file.getCutForRange(ref, start, end, { ...CUT_PRESETS.browser, links: 'between' })
          const { graph, threadEvents } = foldedCut(loadGraph(cut.tables(), 'cut', { referencePath: ref }), fold, known)
          made = { folded: !!threadEvents, graph, events: threadEvents }
        } catch (e) {
          if (e.name !== 'NodeLimitError') throw e
        }
      }
      if (!made.folded) {
        drawn.push({ fold, refused: 'NodeLimitError' })
        continue
      }
      const stated = await this.judged(made, jumps, ref, fold, { start, end, had: hadOf(runs, start, end) }, wanted)
      const arcs = deletionEdges(made.graph).filter(arc => arc.refName === ref && wanted(arc))
      drawn.push({ fold, stated, arcs })
    }
    return { drawn }
  }

  // Each contig's jumps from one stretch of the reference to the next, over the window and past it
  async jumps(runs, ref, start, end) {
    const lines = new Map()
    const readLines = async at => {
      const tile = await this.linesAt(ref, at)
      for (const [contig, starts] of tile.lines) lines.set(contig, new Set([...(lines.get(contig) ?? []), ...starts]))
      return tile.end
    }
    for (let at = Math.max(0, start - 1000); at < end + 1000; ) {
      const next = await readLines(at)
      if (next <= at) break
      at = next
    }
    const { walks: w, stretches: s } = runs
    const enter = k => (s.against[k] ? s.starts[k] + s.bp[k] : s.starts[k])
    const leave = k => (s.against[k] ? s.starts[k] : s.starts[k] + s.bp[k])
    const byContig = new Map()
    for (const [p, contig] of w.names.entries()) {
      const [first, last] = [w.offsets[p], w.offsets[p + 1] - 1]
      if (contig === ref || last < first) continue
      const found = []
      let at = w.starts[p] + w.leadBp[p]
      const past = async (table, side) => {
        // an end of kind 0 or 1 states a departure
        if (table.kinds[p] > 1) return
        const [own, pos] = [table.ownBp[p], table.pos[p]]
        const [missing, n] = [table.missingBp[p], table.nBp?.[p] ?? 0]
        const there = { pos, against: table.reversed[p] === 1 }
        const here = { pos: side ? leave(last) : enter(first), against: s.against[side ? last : first] === 1 }
        found.push({ from: side ? here : there, to: side ? there : here, own, missing, n, start: side ? at : at - own })
        // two lines that touch lack nothing between them, and the second can start out of view
        if (missing === 0 && (pos < start || pos >= end)) {
          await readLines(Math.max(0, pos - 1))
          await readLines(pos)
        }
      }
      await past(w.before, 0)
      for (let k = first; k <= last; k++) {
        if (k > first) {
          const from = { pos: leave(k - 1), against: s.against[k - 1] === 1 }
          const to = { pos: enter(k), against: s.against[k] === 1 }
          found.push({ from, to, own: s.offBefore[k], missing: 0, n: 0, start: at })
          at += s.offBefore[k]
        }
        at += s.bp[k]
      }
      await past(w.after, 1)
      byContig.set(contig, [...(byContig.get(contig) ?? []), { start: w.starts[p], end: w.ends[p], found }])
    }
    for (const [contig, pieces] of byContig) {
      const starts = [...(lines.get(contig) ?? [])]
      const first = starts.reduce((a, b) => Math.min(a, b), Infinity)
      for (const jump of pieces.flatMap(piece => piece.found)) {
        const to = jump.start + jump.own
        const breaks = jump.missing > 0 || starts.some(x => x > first && x >= jump.start && x <= to)
        jump.low = Math.min(jump.from.pos, jump.to.pos)
        jump.high = Math.max(jump.from.pos, jump.to.pos)
        jump.turns = jump.from.against !== jump.to.against
        jump.skips = !jump.turns && jump.from.pos !== jump.to.pos && jump.to.pos > jump.from.pos !== jump.from.against
        jump.cause =
          jump.n > 0 || nWithin(this.gaps.get(contig), jump.start, to) > 0
            ? 'a gap in the assembly'
            : breaks
              ? 'a break in the contig'
              : jump.turns
                ? 'a turn'
                : undefined
      }
    }
    return byContig
  }

  // The deletions of a fold, and what it says stands in place of reference, each with what
  // bears it out in the haplotypes it names
  async judged({ graph, events }, jumps, ref, fold, window, wanted) {
    const members = new Map(graph.paths.map(p => [p.name, p.members ?? [p.name]]))
    const missing = this.gaps.get(ref)
    const stated = []
    for (const event of events) {
      const start = Math.min(event.refStart, event.beyond ?? Infinity)
      const end = Math.max(event.refEnd, event.beyond ?? -Infinity)
      // a haplotype that "skips" reference isn't said to lack it
      const what = / swapped with /.test(event.label)
        ? 'moved'
        : event.label.startsWith('deletion')
          ? 'deleted'
          : event.label.startsWith('skips')
            ? 'skipped'
            : / in place of /.test(event.label)
              ? 'in place of'
              : undefined
      if (!what || end - start < fold || !wanted({ start, end })) continue
      const n = nWithin(missing, start, end)
      const causes = new Map()
      const haplotypes = new Set()
      for (const member of new Set(event.paths.flatMap(p => members.get(p) ?? [p]))) {
        haplotypes.add(haplotypeOf(member))
        const range = /:(\d+)-(\d+)$/.exec(member)
        const contig = contigOf(member)
        const made = (jumps.get(contig) ?? [])
          .filter(piece => !range || (piece.start <= +range[2] && piece.end >= +range[1]))
          .flatMap(piece => piece.found)
          .filter(jump => (jump.skips || jump.turns) && jump.high > start && jump.low < end)
        const cause = causeOf(made, start, end, fold)
        const had = cause ? 0 : await this.hasOf(haplotypeOf(contig), ref, start, end, window)
        if (cause) causes.set(contig, cause)
        else if (what === 'moved') {
          if (2 * had < end - start) causes.set(contig, 'the haplotype has it nowhere else')
        } else if (what !== 'skipped' && 2 * had >= end - start) causes.set(contig, ELSEWHERE)
      }
      // The label counts those apart who skip the stretch and don't lack it, "3 haplotypes; 38
      // more skip it", so no more than that many may have it elsewhere
      const elsewhere = [...causes].filter(([, cause]) => cause === ELSEWHERE)
      if (elsewhere.length <= haplotypes.size - (event.lacking ?? haplotypes.size)) {
        for (const [contig] of elsewhere) causes.delete(contig)
      }
      const why = mostlyN(n, end - start) || end - start - n < fold ? 'a gap in the reference' : undefined
      stated.push({ ref, start, end, what, label: event.label, haplotypes: event.lacking ?? haplotypes.size, why, causes: [...causes] })
    }
    return stated
  }
}

// The reference that runs have between two bases, by haplotype
function hadOf({ walks: w, stretches: s }, start, end) {
  const by = new Map()
  for (const [p, contig] of w.names.entries()) {
    const haplotype = haplotypeOf(contig)
    if (!by.has(haplotype)) by.set(haplotype, [])
    for (let k = w.offsets[p]; k < w.offsets[p + 1]; k++) {
      const [a, b] = [Math.max(start, s.starts[k]), Math.min(end, s.starts[k] + s.bp[k])]
      if (b > a) by.get(haplotype).push([a, b])
    }
  }
  for (const [haplotype, spans] of by) by.set(haplotype, joined(spans))
  return by
}

// Why nothing bears a deletion out in one haplotype, or undefined where a jump on one
// unbroken line does: the jump with the deletion's two ends, else within a fold of them, as
// the fold moves an end by less; else all that the haplotype skips there
function causeOf(jumps, start, end, fold) {
  for (const slack of [2, fold]) {
    const same = jumps.filter(j => Math.abs(j.low - start) <= slack && Math.abs(j.high - end) <= slack)
    if (same.length > 0) return same.every(j => j.cause) ? same[0].cause : undefined
  }
  let bp = 0
  let at = start
  for (const { low, high } of jumps.filter(j => !j.cause).sort((a, b) => a.low - b.low)) {
    bp += Math.max(0, Math.min(high, end) - Math.max(low, at))
    at = Math.max(at, high)
  }
  return bp >= fold ? undefined : (jumps.find(j => j.cause)?.cause ?? 'no jump of the haplotype')
}

export class Tier {
  constructor(prefix, gaps) {
    const path = `${prefix}.graph.bed.gz`
    this.data = handle(path)
    const file = new TabixIndexedFile({ filehandle: this.data, tbiFilehandle: handle(`${path}.tbi`) })
    this.graph = {
      getLines: (...args) => file.getLines(...args),
      getHeaderLines: async () => (await file.getHeader()).split('\n').filter(Boolean),
      getReferenceSequenceNames: opts => file.getReferenceSequenceNames(opts),
    }
    this.gaps = gaps
  }

  // Its sequences, each with a length that takes in the longest: a tier doesn't state them
  async lengths() {
    return (await this.graph.getReferenceSequenceNames()).map(ref => [ref, 2 ** 29 - 1])
  }

  // The skips and turns of `below` or more that the tier draws over a whole sequence
  async sequence(ref, length, below) {
    const text = await new GfaTabixFile({ graph: this.graph }).getGraphForRange(ref, 0, length, { hops: 1 })
    const pick = { region: { start: 0, end: length }, pick: columnPick(below) }
    const { graph } = foldedCut(loadGraph(text, 'tier', {}), below, pick)
    const missing = this.gaps.get(ref)
    return waysOf(graph, ref)
      .filter(way => way.end - way.start >= below)
      .map(way => ({ ...way, n: nWithin(missing, way.start, way.end) }))
  }
}

// A heap of [bp, ...], the least first
function push(heap, item) {
  let i = heap.push(item) - 1
  while (i > 0 && heap[(i - 1) >> 1][0] > item[0]) {
    heap[i] = heap[(i - 1) >> 1]
    i = (i - 1) >> 1
  }
  heap[i] = item
}

function pop(heap) {
  const least = heap[0]
  const item = heap.pop()
  if (heap.length > 0) {
    let i = 0
    for (let child = 1; child < heap.length; child = 2 * i + 1) {
      if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++
      if (heap[child][0] >= item[0]) break
      heap[i] = heap[child]
      i = child
    }
    heap[i] = item
  }
  return least
}

// Every way through a drawn tier from the reference back to it with less sequence of its own
// than the reference between: a skip, from the end of one reference node to the start of a
// later one, or a turn, between two ends or two starts
function waysOf(graph, ref) {
  const nodes = new Map(graph.nodes.map(node => [node.id, node]))
  const onReference = node => node.stable?.rank === 0 && node.stable.refName === ref
  const startOf = node => node.unclipped?.start ?? node.stable.start
  const lengthOf = node => node.unclipped?.length ?? node.length
  const skips = deletionEdges(graph).filter(d => d.refName === ref)
  const ways = new Map(skips.map(d => [`${d.start} ${d.end}`, { ref, start: d.start, end: d.end, own: 0 }]))
  const leads = new Map()
  const lead = (key, to) => (leads.has(key) ? leads.get(key).push(to) : leads.set(key, [to]))
  const flip = strand => (strand === '+' ? '-' : '+')
  for (const { from, fromStrand, to, toStrand } of graph.edges) {
    if (nodes.has(from) && nodes.has(to)) {
      lead(from + fromStrand, [to, toStrand])
      lead(to + flip(toStrand), [from, flip(fromStrand)])
    }
  }
  for (const node of graph.nodes.filter(onReference)) {
    for (const strand of ['+', '-']) {
      const left = strand === '+' ? startOf(node) + lengthOf(node) : startOf(node)
      const heap = [[0, node.id + strand]]
      const seen = new Set()
      while (heap.length > 0 && seen.size < 4000) {
        const [own, key] = pop(heap)
        if (seen.has(key)) continue
        seen.add(key)
        for (const [to, read] of leads.get(key) ?? []) {
          const next = nodes.get(to)
          if (!onReference(next)) {
            if (next.stable?.rank !== 0) push(heap, [own + lengthOf(next), to + read])
            continue
          }
          const back = read === '+' ? startOf(next) : startOf(next) + lengthOf(next)
          const turns = read === strand ? undefined : strand === '+' ? 'end' : 'start'
          const start = Math.min(left, back)
          const end = Math.max(left, back)
          if ((turns || (strand === '+' && back > left)) && own < end - start) {
            const name = `${start} ${end}${turns ? ` ${turns}` : ''}`
            if (own < (ways.get(name)?.own ?? Infinity)) ways.set(name, { ref, start, end, own, ...(turns ? { turns } : {}) })
          }
        }
      }
    }
  }
  return [...ways.values()]
}

export class Bubbles {
  constructor(url) {
    this.file = new TabixIndexedFile({ filehandle: handle(url), tbiFilehandle: handle(`${url}.tbi`) })
  }

  // The rows that touch a span, as [start, end]. The file has chr11 for canFam4#0#chr11
  async rows(ref, start, end) {
    const rows = []
    const name = among(await this.file.getReferenceSequenceNames(), ref.split('#').at(-1))
    await this.file.getLines(name, start, end, line => rows.push(line.split('\t', 3).slice(1).map(Number)))
    return rows
  }
}

// vcf-nightly.mjs <stack dir> <windows.tsv> <out dir>: every haplotype's call at every top-level (LV=0) record of
// HPRC's raw vg-deconstruct VCF, read from the record's allele traversals (AT) and phased genotypes, held to what
// <stack dir>'s @gmod/gfa-tabix getFormsForRange returns for that haplotype over the record. WALKS and VCF name the
// files. Writes rows.tsv (every call that does not agree), counts.tsv (per window and class) and summary.txt.
// calls.tsv counts the rows per window, haplotype and class, and per window (haplotype *) the records held and the
// calls that agree, on one pass or on one of two. With EXPECTED=<a calls.tsv>, exits 1 where a row count is above
// the one it lists (or it lists none), or a window's records, agreeing calls or twice-agreeing calls differ from it
// at all, so a VCF or walk file read short cannot pass; row counts below it are listed, not red.
//
// A record's span is [POS-1, POS-1+len(REF)) less its padding base, which vg deconstruct adds where an allele's
// traversal has no interior node or the alleles' lengths differ, all of them starting with one base. A departure
// belongs to the record whose span it lies in, a tandem copy to the one its junction lies in. Each call is one of:
//   agree            allele 0 with no departure over the span; or an ALT whose departures lie in the span and net
//                    its length change, and for an ALT sharing no interior node with REF, one departure: the
//                    span and the ALT's length, less the first and last bases REF and ALT share there
//   missing          an ALT with no departure over the span
//   wrong-haplotype  the call fits the sample's other haplotype's allele and the other haplotype's call fits this
//                    one's
//   different        anything else: a departure crossing the span's edge, a net length change other than the
//                    ALT's, a departure where the call is allele 0, or an exact ALT placed or sized otherwise
//   reader-empty     the VCF calls the haplotype but the reader covers none of the span, or gives a departure
//                    with loaded: false that touches it, over contig it did not load or with `gap`, which states no
//                    call
//   reader-partial   the reader covers some of the span, not all
//   not-in-reader    the VCF calls a haplotype the reader does not return
// A record the haplotype passes twice (the reader's passedTwice touches it and it does not hold the stretch whole)
// is not excused: vg deconstruct genotypes it with the allele of one pass, so the haplotype's own steps, every
// walk read in full, are held to that. Each pass is a run of steps from one end node of the record's site to the
// other, either way round:
//   twice-agree      the called allele's traversal is one of the passes
//   twice-different  it is none of them
//   twice-unread     the steps could not be read
// counts.tsv's twice.passesDiffer counts the twice-agree calls whose passes take different alleles, where the
// VCF's one genotype leaves the other pass unsaid.
// Calls the VCF leaves '.', samples it lists in the record's CONFLICT, records over MAXSPAN (200 kb) and records
// whose line is too long to hold are counted apart and held to nothing.
//
// READ=whole reads as jb2hubs' pangenome page does: getWholeFormsForRange over the window itself with the page's
// 150 kb limit and the reader's own budgets. Records the answered window does not hold whole are counted
// vcf.pastRead, a window wider than the page reads window-too-wide and a read past a budget read-refused; each of
// those is held to nothing, since the page draws no rows there.
import { spawn } from 'node:child_process'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

const [stack, windowsFile, out] = process.argv.slice(2)
const WALKS = process.env.WALKS
const VCF = process.env.VCF
const EXPECTED = process.env.EXPECTED
const MAXSPAN = Number(process.env.MAXSPAN ?? 200_000)
const MAX_LINE = 400_000_000
const READ = process.env.READ ?? 'range'
const PAGE_BP = 150_000
const PAGE_EXCLUDE = ['CHM13']
const BAD = ['not-in-reader', 'missing', 'wrong-haplotype', 'different', 'reader-empty', 'reader-partial', 'twice-different', 'twice-unread']
const HELD_EXACT = ['records', 'agree', 'twice-agree']

const gfaTabix = await import(`${stack}/node_modules/@gmod/gfa-tabix/esm/index.js`)
const file = new gfaTabix.WalkFile({ walksPath: WALKS })
const header = await file.getHeader()
const readerHaplotypes = new Set(header.haplotypes)

const STEP = /[<>][^<>,]+/g

function vcfLines(region) {
  const script = `tabix "$1" "$2" | LC_ALL=C awk -v max=${MAX_LINE} '{ if (length($0) > max) print "#SKIP\\t" $1 "\\t" $2; else print }'`
  const child = spawn('sh', ['-c', script, 'sh', VCF, region], { stdio: ['ignore', 'pipe', 'inherit'] })
  return createInterface({ input: child.stdout, crlfDelay: Infinity })
}

async function samplesOf() {
  const child = spawn('tabix', ['-H', VCF], { stdio: ['ignore', 'pipe', 'inherit'] })
  let last = ''
  for await (const line of createInterface({ input: child.stdout, crlfDelay: Infinity })) {
    last = line
  }
  return last.split('\t').slice(9)
}

function parseRecord(line) {
  const f = line.split('\t')
  const info = new Map(
    f[7].split(';').map(kv => {
      const i = kv.indexOf('=')
      return i < 0 ? [kv, ''] : [kv.slice(0, i), kv.slice(i + 1)]
    }),
  )
  const alleles = [f[3], ...f[4].split(',')]
  const at = (info.get('AT') ?? '').split(',').map(p => p.match(STEP) ?? [])
  const pad =
    at.some(p => p.length === 2) ||
    (alleles.some(a => a.length !== alleles[0].length) && alleles.every(a => a[0] === alleles[0][0]))
      ? 1
      : 0
  const start = Number(f[1]) - 1
  return {
    pos: Number(f[1]),
    id: f[2],
    lv: Number(info.get('LV') ?? 0),
    alleles,
    at,
    pad,
    lo: start + pad,
    hi: start + f[3].length,
    conflict: new Set((info.get('CONFLICT') ?? '').split(',')),
    gts: f.slice(9),
  }
}

async function recordsOf(w) {
  const records = []
  const counts = { tooLong: 0, overSpan: 0, nested: 0, atArity: 0 }
  for await (const line of vcfLines(`${w.chrom}:${w.start}-${w.end}`)) {
    if (line.startsWith('#SKIP')) {
      counts.tooLong++
    } else {
      const r = parseRecord(line)
      if (r.lv !== 0) {
        counts.nested++
      } else if (r.hi - r.lo > MAXSPAN) {
        counts.overSpan++
      } else if (r.at.length !== r.alleles.length || r.at.some(p => p.length < 2)) {
        counts.atArity++
      } else {
        records.push(r)
      }
    }
  }
  return { records, counts }
}

const interiorIds = path => new Set(path.slice(1, -1).map(s => s.slice(1)))

// a tandem copy is a point at its junction: the R it walks again is walked once more, as the VCF calls it
const spanOf = d => [Math.min(d.refStart, d.refEnd), Math.max(d.refStart, d.refEnd)]

function indexHaplotype(h, read) {
  const deps = h.departures.map(d => ({ d, span: spanOf(d) })).sort((a, b) => a.span[0] - b.span[0])
  const widest = deps.reduce((m, x) => Math.max(m, x.span[1] - x.span[0]), 0)
  const unloaded = deps.filter(x => x.d.loaded === false).map(x => x.span)
  const unread = deps.filter(x => x.d.loaded === false && !x.d.gap).map(x => x.span)
  return { covered: h.covered, passedTwice: h.passedTwice ?? [], unloaded, unread, read, deps, widest }
}

function overlapping(hx, lo, hi) {
  const from = hx.deps.findIndex(x => x.span[0] >= lo - hx.widest)
  const over = ([a, b]) => (a === b ? a >= lo && a <= hi : a < hi && b > lo)
  return from < 0 ? [] : hx.deps.slice(from).filter(x => x.span[0] <= hi && over(x.span))
}

// A record a departure not loaded touches, a point at either of its ends included, has no call and is
// reader-empty, as @gmod/gfa-tabix's calledOver. Otherwise a record holding a whole stretch of `passedTwice` (R the
// haplotype passes twice), clear of the read's edges, is entered and left once and read by `covered` as any other;
// one inside such a stretch or straddling its end is passed twice. So is one there that a departure with `gap`
// touches (from 14.6.0 over contig the graph left out too): the reader gives it no call either way, and the
// haplotype's steps, read in full, are still held to the VCF's
function coverage(hx, r) {
  const start = r.lo - r.pad
  const touching = hx.passedTwice.filter(([lo, hi]) => lo < r.hi && hi > start)
  const heldWhole = ([lo, hi]) => lo >= start && hi <= r.hi && lo > hx.read.start && hi < hx.read.end
  const notLoaded = ([a, b]) => (a === b ? a >= start && a <= r.hi : a < r.hi && b > start)
  return !touching.every(heldWhole) && !hx.unread.some(notLoaded)
    ? 'twice'
    : hx.unloaded.some(notLoaded)
      ? 'none'
      : hx.covered.some(([a, b]) => a <= start && b >= r.hi)
        ? 'full'
        : hx.covered.some(([a, b]) => a < r.hi && b > start)
          ? 'partial'
          : 'none'
}

const haplotypeOf = name => name.split('#').slice(0, 2).join('#')
const turned = step => `${step[0] === '>' ? '<' : '>'}${step.slice(1)}`

async function stepsRead(w, span, haplotypes) {
  const cut = await file.getCutForRange(w.chrom, span.start, span.end, {
    haplotypes,
    links: 'none',
    unabridged: 'all',
    stepBudget: Infinity,
    byteBudget: Infinity,
    departureByteBudget: Infinity,
  })
  const fragments = cut.fragments.filter(f => haplotypes.includes(haplotypeOf(f.name)))
  const visits = new Map()
  fragments.forEach((f, fi) => {
    f.ids.forEach((id, i) => {
      const list = visits.get(id)
      if (list) {
        list.push(fi, i)
      } else {
        visits.set(id, [fi, i])
      }
    })
  })
  return { fragments, visits }
}

const stepAt = (f, i) => `${f.rev[i] ? '<' : '>'}${f.ids[i]}`

// the allele of each pass a haplotype makes over a record's site, -1 for a traversal that is none of the record's;
// a pass the fragment ends inside is left out
function passesOf(steps, r, haplotype) {
  const first = r.at[0][0]
  const last = r.at[0].at(-1)
  const ends = [Number(first.slice(1)), Number(last.slice(1))]
  const alleles = r.at.map(p => p.join(''))
  const from = (id, enter, leave, forward) => {
    const list = steps.visits.get(id) ?? []
    const found = []
    for (let k = 0; k < list.length; k += 2) {
      const f = steps.fragments[list[k]]
      const i = list[k + 1]
      if (haplotypeOf(f.name) === haplotype && stepAt(f, i) === enter) {
        const path = [enter]
        let j = i + 1
        while (j < f.ids.length && !ends.includes(f.ids[j])) {
          path.push(stepAt(f, j))
          j++
        }
        if (j < f.ids.length && stepAt(f, j) === leave) {
          path.push(leave)
          found.push(alleles.indexOf((forward ? path : path.toReversed().map(turned)).join('')))
        }
      }
    }
    return found
  }
  return [...from(ends[0], first, last, true), ...from(ends[1], turned(last), turned(first), false)]
}

function fits(r, allele, deps) {
  const inside = deps.every(x => x.span[0] >= r.lo && x.span[1] <= r.hi)
  const net = deps.reduce((s, x) => s + x.d.altLength - (x.d.refEnd - x.d.refStart), 0)
  const ref = r.at[0]
  const alt = r.at[allele]
  const refIds = interiorIds(ref)
  const simple = [...interiorIds(alt)].every(id => !refIds.has(id))
  return allele === 0
    ? deps.length === 0
    : inside &&
        deps.length > 0 &&
        net === r.alleles[allele].length - r.alleles[0].length &&
        (!simple || (deps.length === 1 && trimmedAlike(r, allele, deps[0].d)))
}

// one departure for the ALT's interior with as many of its first and last bases left out as REF's interior
// shares there
function trimmedAlike(r, allele, d) {
  const ref = r.alleles[0].slice(r.pad)
  const alt = r.alleles[allele].slice(r.pad)
  const head = d.refStart - r.lo
  const tail = r.hi - d.refEnd
  return (
    head >= 0 &&
    tail >= 0 &&
    d.altLength === alt.length - head - tail &&
    ref.slice(0, head) === alt.slice(0, head) &&
    ref.slice(ref.length - tail) === alt.slice(alt.length - tail)
  )
}

function describe(deps) {
  return deps.length === 0
    ? 'no departure'
    : deps
        .slice(0, 4)
        .map(({ d }) => `${d.refStart}-${d.refEnd}:${d.altLength}${d.repeatedBp ? `+rep${d.repeatedBp}` : ''}${d.invertedBp ? `+inv${d.invertedBp}` : ''}`)
        .join(' ') + (deps.length > 4 ? ` (+${deps.length - 4})` : '')
}

const refusal = (cls, e) => ({ refused: cls, detail: String(e).replaceAll(/\s+/g, ' ').slice(0, 300) })

const rangeRead = (w, records) => {
  const span = {
    start: Math.max(0, records.reduce((m, r) => Math.min(m, r.lo - r.pad), w.start - 1) - 100),
    end: records.reduce((m, r) => Math.max(m, r.hi), w.end) + 100,
  }
  return file
    .getFormsForRange(w.chrom, span.start, span.end, { byteBudget: Infinity, departureByteBudget: Infinity })
    .then(haplotypes => ({ span, haplotypes }))
    .catch(e => refusal('read-error', e))
}

const pastBudget = e => e instanceof gfaTabix.RegionTooLargeError || e instanceof gfaTabix.DepartureReadError

const pageRead = w =>
  w.end - w.start > PAGE_BP
    ? refusal('window-too-wide', `${w.end - w.start} bp`)
    : file
        .getWholeFormsForRange(w.chrom, w.start, w.end, { maxBp: PAGE_BP, exclude: PAGE_EXCLUDE })
        .then(r => ({ span: { start: r.start, end: r.end }, haplotypes: r.haplotypes }))
        .catch(e => refusal(pastBudget(e) ? 'read-refused' : 'read-error', e))

const samples = await samplesOf()
const haplotypeName = (sample, phase) =>
  phase === 0 && !readerHaplotypes.has(`${sample}#1`) && readerHaplotypes.has(`${sample}#0`)
    ? `${sample}#0`
    : `${sample}#${phase + 1}`

const windows = readFileSync(windowsFile, 'utf8')
  .trim()
  .split('\n')
  .filter(l => l !== '' && !l.startsWith('#'))
  .map(l => {
    const [id, kind, chrom, start, end] = l.split('\t')
    return { id, kind, chrom, start: Number(start), end: Number(end) }
  })

const countRows = []
const totals = new Map()
const tally = new Map()
const bump = (counts, k, n = 1) => counts.set(k, (counts.get(k) ?? 0) + n)
writeFileSync(`${out}/rows.tsv`, 'window\tchrom\tpos\tid\thaplotype\tallele\tclass\tdetail\n')
const t0 = Date.now()

for (const w of windows) {
  const tw = Date.now()
  const rows = []
  const emit = (r, haplotype, allele, cls, detail) => {
    bump(tally, `${w.id}\t${haplotype}\t${cls}`)
    rows.push(`${w.id}\t${w.chrom}\t${r?.pos ?? ''}\t${r?.id ?? ''}\t${haplotype}\t${allele}\t${cls}\t${detail}\n`)
  }
  const counts = new Map()
  const { records, counts: skipped } = await recordsOf(w)
  for (const [k, v] of Object.entries(skipped)) {
    bump(counts, `vcf.${k}`, v)
  }
  const read = await (READ === 'whole' ? pageRead(w) : rangeRead(w, records))
  if (read.refused !== undefined) {
    bump(counts, read.refused)
    emit(undefined, '', '', read.refused, read.detail)
  } else {
    const readSpan = read.span
    const byHaplotype = new Map(read.haplotypes.map(h => [h.haplotype, indexHaplotype(h, readSpan)]))
    const twiceHaplotypes = read.haplotypes.filter(h => (h.passedTwice ?? []).length > 0).map(h => h.haplotype)
    let steps
    const passes = async (r, hap) => {
      steps ??= await stepsRead(w, readSpan, twiceHaplotypes).catch(e => refusal('twice-unread', e))
      return steps.refused === undefined ? passesOf(steps, r, hap) : undefined
    }
    const held = records.filter(r => r.lo - r.pad >= readSpan.start && r.hi <= readSpan.end)
    if (held.length < records.length) {
      bump(counts, 'vcf.pastRead', records.length - held.length)
    }
    for (const r of held) {
      bump(counts, 'records')
      const calls = new Map()
      samples.forEach((sample, si) => {
        const phases = r.gts[si].split(':')[0].split(/[|/]/)
        phases.forEach((a, p) => calls.set(haplotypeName(sample, p), { sample, allele: a === '.' ? -1 : Number(a) }))
      })
      const depsOf = new Map()
      const overlap = hap => {
        const hx = byHaplotype.get(hap)
        if (!depsOf.has(hap)) {
          depsOf.set(hap, hx ? overlapping(hx, r.lo, r.hi) : [])
        }
        return depsOf.get(hap)
      }
      for (const [hap, { sample, allele }] of calls) {
        const hx = byHaplotype.get(hap)
        const cls =
          allele < 0
            ? 'vcf-nocall'
            : r.conflict.has(sample)
              ? 'vcf-conflict'
              : !hx
                ? 'not-in-reader'
                : coverage(hx, r) === 'twice'
                  ? await (async () => {
                      const taken = await passes(r, hap)
                      if (taken && taken.includes(allele) && new Set(taken).size > 1) {
                        bump(counts, 'twice.passesDiffer')
                      }
                      return !taken ? 'twice-unread' : taken.includes(allele) ? 'twice-agree' : 'twice-different'
                    })()
                  : coverage(hx, r) === 'none'
                    ? 'reader-empty'
                    : coverage(hx, r) === 'partial'
                      ? 'reader-partial'
                      : fits(r, allele, overlap(hap))
                        ? 'agree'
                        : (() => {
                            const deps = overlap(hap)
                            const sib = `${sample}#${hap.endsWith('#1') ? 2 : 1}`
                            const sibCall = calls.get(sib)
                            const swapped =
                              sibCall !== undefined &&
                              sibCall.allele >= 0 &&
                              sibCall.allele !== allele &&
                              byHaplotype.has(sib) &&
                              fits(r, sibCall.allele, deps) &&
                              fits(r, allele, overlap(sib))
                            return swapped
                              ? 'wrong-haplotype'
                              : allele > 0 && deps.length === 0
                                ? 'missing'
                                : 'different'
                          })()
        bump(counts, cls)
        if (BAD.includes(cls)) {
          const deps = hx ? overlap(hap) : []
          const detail =
            cls === 'twice-different' || cls === 'twice-unread'
              ? `span ${r.lo - r.pad}-${r.hi}; passes ${(await passes(r, hap))?.join(',') ?? steps.detail}`
              : cls === 'reader-empty' || cls === 'reader-partial'
                ? `span ${r.lo - r.pad}-${r.hi}; covered ${hx.covered.map(c => c.join('-')).join(' ') || 'none'}${hx.unloaded.length ? `; not loaded ${hx.unloaded.map(c => c.join('-')).join(' ')}` : ''}`
                : `span ${r.lo}-${r.hi} alleles ${r.alleles.map(a => a.length).join(',')}; reader ${describe(deps)}`
          emit(r, hap, allele, cls, detail)
        }
      }
    }
  }
  appendFileSync(`${out}/rows.tsv`, rows.join(''))
  bump(counts, 'ms', Date.now() - tw)
  countRows.push([w.id, counts])
  for (const k of HELD_EXACT) {
    tally.set(`${w.id}\t*\t${k}`, counts.get(k) ?? 0)
  }
  for (const [k, v] of counts) {
    bump(totals, k, v)
  }
  console.log(w.id, [...counts].map(([k, v]) => `${k}=${v}`).join(' '))
}

const classes = [...totals.keys()].filter(k => k !== 'ms').sort()
writeFileSync(
  `${out}/counts.tsv`,
  `${['window', ...classes, 'ms'].join('\t')}\n${countRows.map(([id, c]) => [id, ...classes.map(k => c.get(k) ?? 0), c.get('ms') ?? 0].join('\t')).join('\n')}\n`,
)

writeFileSync(
  `${out}/calls.tsv`,
  `window\thaplotype\tclass\tcalls\n${[...tally].map(([k, n]) => `${k}\t${n}`).join('\n')}\n`,
)
const expected = new Map(
  EXPECTED
    ? readFileSync(EXPECTED, 'utf8')
        .trim()
        .split('\n')
        .slice(1)
        .map(l => {
          const f = l.split('\t')
          return [f.slice(0, 3).join('\t'), Number(f[3])]
        })
    : [],
)
const whole = k => k.split('\t')[1] === '*'
const unexpected = EXPECTED
  ? [...tally].filter(([k, n]) => (whole(k) ? n !== expected.get(k) : n > (expected.get(k) ?? 0)))
  : []
const fewer = [...expected].filter(([k, n]) => !whole(k) && (tally.get(k) ?? 0) < n)
const red = new Map()
for (const [k, n] of unexpected) {
  bump(red, k.split('\t')[2], whole(k) ? 1 : n - (expected.get(k) ?? 0))
}
const summary = [
  `reader @gmod/gfa-tabix ${JSON.parse(readFileSync(`${stack}/node_modules/@gmod/gfa-tabix/package.json`, 'utf8')).version}`,
  `walks ${WALKS}`,
  `vcf ${VCF}`,
  `windows ${windows.length}, ${Math.round((Date.now() - t0) / 1000)} s`,
  ...classes.map(k => `${k}\t${totals.get(k)}`),
  EXPECTED
    ? `unexpected calls ${[...red.values()].reduce((a, b) => a + b, 0)} over ${unexpected.length} counts${red.size ? ` (${[...red].map(([k, v]) => `${k} ${v}`).join(', ')})` : ''}`
    : 'no EXPECTED given',
  EXPECTED ? `haplotypes with fewer calls than expected ${fewer.length}` : '',
  ...unexpected.slice(0, 40).map(([k, n]) => `unexpected\t${k}\t${n}, expected ${expected.get(k) ?? 0}`),
  ...fewer.slice(0, 20).map(([k, n]) => `fewer\t${k}\t${tally.get(k) ?? 0}, expected ${n}`),
].filter(l => l !== '')
writeFileSync(`${out}/summary.txt`, `${summary.join('\n')}\n`)
console.log(summary.slice(0, 60).join('\n'))
process.exit(unexpected.length > 0 ? 1 : 0)

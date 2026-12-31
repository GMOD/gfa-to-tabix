// inversions.mjs: the length and the first count an inversion's label prints, `inversion, 866 kb, 9 of 463 hap.`, held
// to the walk file: some stretch the drawing turns must have that length, be inverted in just that many haplotypes, and
// in one of them from end to end, but for a tenth of it. A haplotype has a stretch inverted where it
// reads at least half of it the other way from how its contig runs, by what the contig reads in 12 windows spread
// along the reference sequence, since inside one window a contig stored against the reference and a larger inversion
// look alike. A contig in none of the 12 is taken to run along it. The second number is not held. claims-sweep.mjs
// holds each website figure to it; run alone, it draws the windows of inversion-windows.tsv and exits 1 on a wrong
// count, a refused window, or one that lacks what its row needs. A count is looked for in each text of the figure by
// itself: its key may have a row `inversion` too, as it has wherever bandage-core 43 draws an inversion's arrow. A row
// that needs the `word` is held only to the figure naming the inversion somewhere, in that key row or over the arrow.
//
// usage: node inversions.mjs <stack dir> [windows.tsv] [part/parts], a window a row: walk file, region, fold bp, and what
// its drawing must print, `word` or the count, or nothing
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const LABEL = /^inversion(?:, ([\d,.]+) (bp|kb|Mb))?(?:, ([\d,]+)(?: of [\d,]+)? hap\.)?$/
const UNIT = { bp: 1, kb: 1e3, Mb: 1e6 }
const number = digits => Number(digits.replaceAll(',', ''))
// the length a label prints and how far off its last digit leaves it
const printedLength = (digits, unit) => ({ bp: number(digits) * UNIT[unit], within: (0.5001 * UNIT[unit]) / 10 ** (digits.split('.')[1]?.length ?? 0) })
const haplotypeOf = name => name.split('#').slice(0, 2).join('#')

// whether a label's numbers are those of one stretch
const holds = ({ length, count }, { start, end, inverted, whole }) =>
  (count === undefined || inverted === count) && (length === undefined || (whole && Math.abs(end - start - length.bp) <= length.within))

export async function inversionChecker(stack, file, gt) {
  const { turnedStretches } = await import(`${stack}/node_modules/@jbrowse/bandage-core/dist/turnedStretches.js`)
  const lengths = await file.getSequenceLengths()
  const runsOf = (refName, start, end) => file.getRunsForRange(refName, start, end, { context: gt.CUT_PRESETS.browser.context, contained: true })
  const directions = new Map()
  // the contigs of a sequence that run against it in more of the 12 windows than they run along it
  const backwards = refName => {
    if (!directions.has(refName)) {
      const length = lengths.get(refName)
      directions.set(
        refName,
        Promise.all(
          Array.from({ length: 12 }, (_, i) => Math.round((length * (i + 0.5)) / 12)).map(at => runsOf(refName, at, Math.min(length, at + 20_000)).catch(() => runsOf(refName, at, Math.min(length, at + 20_000)))),
        ).then(reads => {
          const votes = new Map()
          for (const { walks, stretches } of reads) {
            for (let w = 1; w < walks.names.length; w++) {
              let along = 0
              for (let k = walks.offsets[w]; k < walks.offsets[w + 1]; k++) along += stretches.against[k] ? -stretches.bp[k] : stretches.bp[k]
              votes.set(walks.names[w], (votes.get(walks.names[w]) ?? 0) + Math.sign(along))
            }
          }
          return new Set([...votes].filter(([, v]) => v < 0).map(([name]) => name))
        }),
      )
    }
    return directions.get(refName)
  }
  return async (w, graph, texts) => {
    const printed = texts.filter(t => t.startsWith('inversion'))
    const counted = printed.flatMap(text => {
      const m = LABEL.exec(text)
      if (!m) return [{ text, unread: true }]
      return m[1] || m[3] ? [{ text, length: m[1] && printedLength(m[1], m[2]), count: m[3] && number(m[3]) }] : []
    })
    if (counted.length === 0) return { printed: printed.length, checked: 0, wrong: [] }
    const back = await backwards(w.refName)
    const { walks, stretches } = await runsOf(w.refName, w.start, w.end)
    const truths = turnedStretches(graph).map(({ start, end }) => {
      const [inverted, spans] = [new Map(), new Map()]
      for (let k = walks.offsets[1], n = 1; n < walks.names.length; n++) {
        for (; k < walks.offsets[n + 1]; k++) {
          const bp = Math.min(end, stretches.starts[k] + stretches.bp[k]) - Math.max(start, stretches.starts[k])
          if (bp > 0 && !!stretches.against[k] !== back.has(walks.names[n])) {
            const haplotype = haplotypeOf(walks.names[n])
            const [from, to] = spans.get(haplotype) ?? [end, start]
            inverted.set(haplotype, (inverted.get(haplotype) ?? 0) + bp)
            spans.set(haplotype, [Math.min(from, Math.max(start, stretches.starts[k])), Math.max(to, Math.min(end, stretches.starts[k] + stretches.bp[k]))])
          }
        }
      }
      return { start, end, inverted: [...inverted.values()].filter(bp => 2 * bp >= end - start).length, whole: [...spans.values()].some(([from, to]) => to - from >= 0.9 * (end - start)) }
    })
    return { printed: printed.length, checked: counted.length, wrong: counted.filter(c => c.unread || !truths.some(t => holds(c, t))).map(c => ({ text: c.text, truths })) }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const here = dirname(fileURLToPath(import.meta.url))
  const [stackArg, list = join(here, 'inversion-windows.tsv'), part = '0/1'] = process.argv.slice(2)
  const stack = resolve(stackArg)
  const [mine, parts] = part.split('/').map(Number)
  const gt = await import(`${stack}/node_modules/@gmod/gfa-tabix/esm/index.js`)
  const { foldThreadRuns } = await import(`${stack}/node_modules/@jbrowse/bandage-core/dist/threadFoldRuns.js`)
  const { printers } = await import('./printed.mjs')
  const print = await printers(stack)
  const rows = readFileSync(list, 'utf8').split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split('\t')).filter((_, i) => i % parts === mine)
  const files = new Map()
  let [checked, wrong, blank, refused] = [0, 0, 0, 0]
  for (const [url, id, belowBp, needs] of rows) {
    if (!files.has(url)) {
      const file = new gt.WalkFile(/^https?:/.test(url) ? { walksUrl: url } : { walksPath: url })
      files.set(url, { file, check: await inversionChecker(stack, file, gt) })
    }
    const { file, check } = files.get(url)
    const at = id.lastIndexOf(':')
    const [start, end] = id.slice(at + 1).split('-').map(Number)
    const w = { refName: id.slice(0, at), start, end }
    const { abridged, ...runs } = await file.getRunsForRange(w.refName, start, end, { context: gt.CUT_PRESETS.browser.context, contained: true })
    const fold = foldThreadRuns(runs, Number(belowBp), { ownRuns: gt.ownRuns(runs) })
    if (!fold.folded) {
      refused++
      console.log(`refused ${id}: ${fold.reason}`)
      continue
    }
    const texts = (await print.website(fold.graph, w, [], abridged)).filter(c => c.surface.startsWith('figure')).map(c => c.text)
    const r = await check(w, fold.graph, texts)
    checked += r.checked
    wrong += r.wrong.length
    const inversions = texts.filter(t => t.startsWith('inversion'))
    const said = inversions.join(' | ')
    const counts = new RegExp(`^inversion(?:, [\\d,.]+ (?:bp|kb|Mb))?, ${needs} `)
    const lacks = needs === 'word' ? r.printed === 0 : needs !== undefined && !inversions.some(t => counts.test(t))
    if (lacks) blank++
    console.log(`${r.wrong.length > 0 ? 'WRONG' : lacks ? 'LACKS' : 'ok   '} ${id} "${said}"${r.wrong.map(x => ` ${x.text} is none of ${x.truths.map(t => `${t.start}-${t.end}: ${t.inverted}${t.whole ? '' : ', none from end to end'}`).join(', ')}`).join('')}`)
  }
  const failed = wrong > 0 || blank > 0 || refused > 0
  console.log(`${failed ? 'FAIL' : 'PASS'}: ${rows.length} windows, ${checked} labels checked, ${wrong} wrong, ${blank} windows without what they need, ${refused} refused`)
  process.exit(failed ? 1 : 0)
}

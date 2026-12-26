// The film. Shapes, counts and byte ranges come from data/*.json, which trace-*.mjs write by running
// the released tools on the hosted files; this file says only when and how they move.
import {
  C, X0, X1, arch, arrow, box, canvas, clamp, count, ctx, curve, during, faded, lerp, line, prog, rainbow, settle,
  sizeText, smooth, text, upTo,
} from './kit.js'

const load = name => fetch(`data/${name}.json`).then(r => r.json())
const [file, drawing, tier, c4, genes, timing] = await Promise.all(
  ['file', 'drawing', 'tier', 'c4', 'genes', 'timing'].map(load),
)
const picture = new Image()
picture.src = 'data/jbrowse.png'
const rowsShot = new Image()
rowsShot.src = 'data/c4-rows.png'
await Promise.all([picture.decode(), rowsShot.decode(), document.fonts.load('500 20px Film')])

const cue = Object.fromEntries(timing.cues.map(c => [c.id, c]))
const from = id => cue[id].start
const to = id => cue[id].end
export const seconds = timing.seconds

const WINDOW = [25_255_000, 25_345_000]
const WIDE = [25_222_000, 25_372_000]
const FAR = [20_400_000, 31_600_000]
const TILE = 65_536
const DEL = [25_265_418, 25_335_744]
const RAMP = [25_161_000, 25_439_000]
const hue = bp => rainbow((bp - RAMP[0]) / (RAMP[1] - RAMP[0]))
const RHD = genes.find(g => g.name === 'RHD')

// ---------------------------------------------------------------- the ruler

function viewAt(t) {
  if (t > from('whole') + 0.8 && t < from('file') + 1.5) return WIDE
  const k = prog(t, from('tier'), 2.2) - prog(t, from('draw') - 1.6, 1.9)
  if (k <= 0) return WINDOW
  const [w0, w1] = [WINDOW, FAR].map(([a, b]) => b - a)
  const w = Math.exp(lerp(Math.log(w0), Math.log(w1), k))
  const a = lerp(WINDOW[0], FAR[0], (w - w0) / (w1 - w0))
  return [a, a + w]
}
const scale = ([a, b]) => bp => X0 + ((bp - a) / (b - a)) * (X1 - X0)

function ruler(view, y, drawn = 1) {
  const x = scale(view)
  const span = view[1] - view[0]
  const step = [10_000, 20_000, 100_000, 200_000, 500_000, 1_000_000, 2_000_000].find(s => span / s < 11)
  const right = lerp(X0, X1, drawn)
  line([[X0, y], [right, y]], C.ink, 3)
  text('chr1', X0 - 24, y, { size: 26, weight: 650, align: 'right' })
  for (let bp = Math.ceil(view[0] / step) * step; bp <= view[1]; bp += step) {
    const at = x(bp)
    const k = clamp((right - at) / 60)
    if (k <= 0) continue
    line([[at, y], [at, y + 12 * k]], C.ink, 2.5)
    faded(k, () => text(count(bp), at, y - 22, { size: 20, color: C.soft, align: 'center' }))
  }
}
function gene(g, view, y, { label = true, drawn = 1 } = {}) {
  const x = scale(view)
  const [a, b] = [Math.max(x(g.start), X0), Math.min(x(g.end), X1)]
  if (b < X0 || a > X1) return
  const edge = lerp(a, b, drawn)
  line([[a, y], [edge, y]], C.gene, 3)
  for (const [s, e] of g.exons) {
    const [p, q] = [Math.max(x(s), X0), Math.min(x(e), X1)]
    if (q >= X0 && p <= X1 && p < edge) box(p - 1, y - 13, Math.max(5, q - p), 26, 2, { fill: C.gene })
  }
  if (label) text(g.name, a, y + 34, { size: 26, weight: 650, color: '#8a5d00' })
}
const headerY = t => lerp(400, 108, prog(t, from('people') - 0.7, 1.1))
function header(t) {
  const on = Math.max(
    Math.min(prog(t, 3.0, 0.4), 1 - prog(t, from('whole') - 0.2, 0.7)),
    during(t, from('anchor') + 0.1, from('file') + 0.7),
    during(t, from('rebuild') + 0.2, from('jbrowse') + 0.3),
  )
  const y = headerY(t)
  const view = viewAt(t)
  faded(on, () => {
    ruler(view, y, prog(t, 3.1, 2.6))
    const shown = (1 - 0.999 * during(t, from('routes') + 0.1, from('jump') + 0.4)) * Math.min(prog(t, from('rhd') + 0.2, 0.3), 1 - prog(t, from('tier') + 0.3, 0.8) + prog(t, from('draw') - 0.4, 0.6))
    faded(shown, () => {
      gene(RHD, view, y + 62, { drawn: prog(t, from('rhd') + 0.2, 1.6) })
    })
  })
}

// ---------------------------------------------------------------- six chromosomes, then the graph of them

const six = file.decoded.walks.map(w => drawing.rows.find(r => r.name === w.name))
const rowY = i => 335 + i * 66 + Math.floor(i / 2) * 62
const BOX_Y = 560
// the routes that jump lie above those that do not, so none cross
const laneOf = six.map((r, i) => (r.lacks ? 0 : 3) + six.slice(0, i).filter(o => o.lacks === r.lacks).length)

function drop(x, y, r, sign, fill) {
  ctx.beginPath()
  ctx.moveTo(x, y - r * 1.55)
  ctx.bezierCurveTo(x + r * 0.55, y - r * 0.75, x + r, y - r * 0.2, x + r, y + r * 0.25)
  ctx.arc(x, y + r * 0.25, r, 0, Math.PI)
  ctx.bezierCurveTo(x - r, y - r * 0.2, x - r * 0.55, y - r * 0.75, x, y - r * 1.55)
  ctx.fillStyle = fill
  ctx.fill()
  line([[x - r * 0.42, y + r * 0.25], [x + r * 0.42, y + r * 0.25]], '#fff', r * 0.17)
  if (sign === '+') line([[x, y - r * 0.17], [x, y + r * 0.67]], '#fff', r * 0.17)
}

function people(t) {
  if (t < from('rhd') - 0.5 || t > from('whole') + 1.2) return
  const x = scale(WINDOW)
  const middle = (x(RHD.start) + x(RHD.end)) / 2
  faded(during(t, from('rhd') + 3.5, from('people') - 0.2, 0.5), () => {
    const rise = 1 - prog(t, from('rhd') + 3.5, 0.8, settle)
    drop(middle - 130, 660 + rise * 30, 80, '+', C.red)
    drop(middle + 130, 660 + rise * 30, 80, '−', C.red)
  })

  const gone = 1 - prog(t, from('whole') - 0.2, 0.9)
  const join = prog(t, from('graph') + 0.9, 2.4)
  faded(gone, () => {
    // the three pieces the six chromosomes share
    const cuts = [[WINDOW[0], DEL[0]], DEL, [DEL[1], WINDOW[1]]]
    faded(prog(t, from('graph') + 2.2, 1), () =>
      cuts.forEach(([a, b], i) => box(x(a) + (i ? 13 : 0), BOX_Y - 72, x(b) - x(a) - (i ? 13 : 0) - (i < 2 ? 13 : 0), 144, 14, { fill: C.piece, stroke: C.pieceEdge })),
    )
    faded(during(t, from('lost') + 1.2, from('graph') + 1.6), () => {
      ctx.fillStyle = 'rgba(200,35,44,.07)'
      ctx.fillRect(x(DEL[0]), 215, x(DEL[1]) - x(DEL[0]), rowY(5) - 215 + 40)
    })
    six.forEach((row, i) => {
      const start = from('people') + 0.5 + i * 0.32 + (i > 1 ? 0.9 : 0)
      const on = prog(t, start, 1.1)
      if (on <= 0) return
      const y = lerp(rowY(i), BOX_Y - 45 + laneOf[i] * 18, join)
      const width = lerp(15, 7, join)
      const red = row.lacks ? prog(t, from('lost') + 0.3, 0.5) : 0
      const color = red > 0.5 ? C.red : C.route
      if (row.lacks) {
        const [a, b, c, d] = [WINDOW[0], ...DEL, WINDOW[1]].map(x)
        line(upTo([[a, y], [b, y]], on * 5), color, width, { cap: 'butt' })
        if (on > 0.2) {
          // over the piece it skips, clear of it at both ends
          const nudge = join * (laneOf[i] - 1) * 5
          const top = lerp(y, BOX_Y - 92 + laneOf[i] * 6, join)
          const over = [[b, y], [b + nudge, y], ...arch(b + nudge, c - nudge, top, join * (150 - laneOf[i] * 20)), [c - nudge, y], [c, y]]
          line(upTo(over, (on - 0.2) * 1.8), color, lerp(3, 7, join), { dash: join < 0.05 ? [4, 12] : undefined })
        }
        if (on > 0.75) line(upTo([[c, y], [d, y]], (on - 0.75) * 4), color, width, { cap: 'butt' })
      } else {
        line(upTo([[x(WINDOW[0]), y], [x(WINDOW[1]), y]], on), color, width, { cap: 'butt' })
      }
      if (i % 2 === 0) {
        faded(on * (1 - join), () => {
          const n = [0, 1].filter(k => !six[i + k].lacks).length
          text(row.name.split('#')[0], X0 - 24, rowY(i) + 10, { size: 26, weight: 650, align: 'right' })
          faded(prog(t, from('lost') + 2.6 + i * 0.2, 0.5), () =>
            text(['no RHD', '1 RHD', '2 RHD'][n], X0 - 24, rowY(i) + 46, { size: 23, color: n ? C.soft : C.red, align: 'right', weight: n ? 450 : 650 }),
          )
        })
      }
    })
    faded(during(t, from('lost') + 1.6, from('graph') + 1.2), () =>
      text('70,326 letters', (x(DEL[0]) + x(DEL[1])) / 2, rowY(5) - 33, { size: 26, color: C.red, weight: 650, align: 'center' }),
    )
  })
}

// ---------------------------------------------------------------- the real graph, put on the ruler and cut

const fitTo = (points, [x0, y0, x1, y1]) => {
  const xs = points.map(p => p[0])
  const ys = points.map(p => p[1])
  const [a, b, c, d] = [Math.min(...bounds(xs)), Math.max(...bounds(xs)), Math.min(...bounds(ys)), Math.max(...bounds(ys))]
  const k = Math.min((x1 - x0) / (b - a), (y1 - y0) / (d - c))
  return ([x, y]) => [(x0 + x1) / 2 + (x - (a + b) / 2) * k, (y0 + y1) / 2 + (y - (c + d) / 2) * k]
}
// the least and most of a long list, which a spread into Math.min cannot take
function bounds(values) {
  let [lo, hi] = [Infinity, -Infinity]
  for (const v of values) {
    if (v < lo) lo = v
    if (v > hi) hi = v
  }
  return [lo, hi]
}
function readied(pieces, frame) {
  const fit = fitTo(pieces.flatMap(p => [[p[0], p[1]], [p[2], p[3]]]), frame)
  return pieces.map(([ax, ay, bx, by, bp, ref, s, e]) => ({ a: fit([ax, ay]), b: fit([bx, by]), bp, ref, mid: ref < 0 ? (s + e) / 2 : ref + bp / 2 }))
}
const wide = readied(drawing.pieces, [260, 190, 1660, 860])
const TINY = 2 // letters; drawn as a tick, since so many side by side would read as a line
const REF_Y = 600
const jumpFrom = wide.find(p => p.ref >= 0 && p.ref + p.bp === DEL[0])
const jumpTo = wide.find(p => p.ref === DEL[1])
const inRhd = wide.find(p => p.ref > 25_300_000)
// where the film first looks at the graph, near enough to see its pieces
const CLOSE = 190
const closeUp = wide.find(p => p.ref > 25_303_000).a
const lift = bp => 14 + 7.2 * Math.log2(bp + 1)

function onRuler(p, x, y = REF_Y, folded = 0) {
  if (p.ref >= 0) return [[x(p.ref), y], [x(p.ref + p.bp), y]]
  const at = x(p.mid)
  if (p.bp <= TINY) return [[at, y - 9 * (1 - folded)], [at, y - 20 * (1 - folded)]]
  const half = clamp((x(p.bp) - x(0)) / 2, 1.5, 26)
  const up = lift(p.bp) * (1 - folded)
  return [[at - half, y - up], [at + half, y - up]]
}
function strokePieces(pieces, ends, { ref = C.route, own = C.own, refWidth = 10, ownWidth = 4, tinyWidth = 1.2, tinyAlpha = 0.6 } = {}) {
  const kinds = [
    [p => p.ref >= 0, ref, refWidth, 1],
    [p => p.ref < 0 && p.bp > TINY, own, ownWidth, 1],
    [p => p.ref < 0 && p.bp <= TINY, own, tinyWidth, tinyAlpha],
  ]
  for (const [has, color, width, alpha] of kinds) {
    ctx.beginPath()
    for (const p of pieces) {
      if (!has(p)) continue
      const [a, b] = ends(p)
      ctx.moveTo(a[0], a[1])
      ctx.lineTo(b[0] + (has(p) && p.ref >= 0 ? 0.6 : 0.01), b[1])
    }
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.lineCap = width > 2 && width !== refWidth ? 'round' : 'butt'
    faded(alpha, () => ctx.stroke())
  }
}

function wholeGraph(t) {
  const [begin, end] = [from('whole') - 0.1, from('file') + 0.9]
  if (t < begin || t > end) return
  const x = scale(WIDE)
  const settled = t > to('anchor') + 0.4
  const quiet = during(t, from('routes') + 0.1, from('jump') + 0.4, 0.7)
  const alpha = Math.min(prog(t, begin, 1.1), 1 - prog(t, end - 0.9, 0.8)) * (1 - quiet)
  const sway = Math.sin((t - begin) * 0.35) * 10

  // tiles
  const cuts = [25_231_360, 25_231_360 + TILE, 25_231_360 + 2 * TILE]
  const fall = i => prog(t, from('tiles') + 0.4 + i * 0.35, 0.8)
  faded((1 - prog(t, end - 0.9, 0.8)) * (1 - quiet), () => {
    for (const i of [0, 1]) {
      faded(prog(t, from('tiles') + 1.3 + i * 0.25, 0.8), () => {
        ctx.fillStyle = i ? C.tileB : C.tileA
        ctx.fillRect(x(cuts[i]), 215, x(cuts[i + 1]) - x(cuts[i]), 625)
        text(`${count(TILE)} letters`, (x(cuts[i]) + x(cuts[i + 1])) / 2, 808, { size: 24, color: C.soft, align: 'center' })
      })
    }
    cuts.forEach((bp, i) => {
      const k = fall(i)
      if (k > 0) line([[x(bp), 120], [x(bp), lerp(120, 840, k)]], C.ink, 2.5, { dash: [10, 8] })
    })
  })

  faded(alpha, () => {
    const back = prog(t, begin + 1.4, 4.2)
    const zoom = Math.exp(lerp(Math.log(CLOSE), 0, back))
    const middle = [lerp(1060, closeUp[0], back), lerp(520, closeUp[1], back)]
    const seen = ([px, py]) => [middle[0] + (px - closeUp[0]) * zoom, middle[1] + (py - closeUp[1]) * zoom + sway]
    const ends = p => {
      const k = settled ? 1 : prog(t, from('anchor') + 0.3 + 2.6 * clamp((p.mid - WIDE[0]) / (WIDE[1] - WIDE[0])), 1.9)
      const [a, b] = [seen(p.a), seen(p.b)]
      if (k <= 0) return [a, b]
      const [c, d] = onRuler(p, x)
      return [[lerp(a[0], c[0], k), lerp(a[1], c[1], k)], [lerp(b[0], d[0], k), lerp(b[1], d[1], k)]]
    }
    const flat = prog(t, from('anchor') + 0.6, 4)
    strokePieces(wide, ends, { refWidth: lerp(lerp(20, 6, back), 12, flat), ownWidth: lerp(lerp(20, 3, back), 3.5, flat), tinyWidth: lerp(lerp(20, 3, back), 1.2, flat), tinyAlpha: lerp(1, 0.6, flat) })
    faded(prog(t, to('anchor') - 1.2, 0.8), () => {
      text('reference', X0 - 24, REF_Y, { size: 24, color: C.route, weight: 650, align: 'right' })
      text('detours', X0 - 24, REF_Y - 78, { size: 24, color: C.own, weight: 650, align: 'right' })
      text('longer ones higher', X0 - 24, REF_Y - 48, { size: 19, color: C.own, align: 'right' })
    })
    // the jump over RHD is a link, with no piece of its own
    const strong = prog(t, from('jump') + 0.2, 0.6)
    const landed = prog(t, from('anchor') + 1.4, 3)
    const [a] = [ends(jumpFrom)[1]]
    const [b] = [ends(jumpTo)[0]]
    faded(prog(t, begin + 5.2, 0.8), () => {
      const over = arch(0, 1, 0, 1).map(([k, up]) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k) + up * 250 * landed - 6 * landed])
      line(over, C.red, lerp(4, 9, strong))
      faded(1 - prog(t, from('anchor') + 0.3, 0.6), () => {
        const [m] = ends(inRhd)
        text('RHD', m[0], m[1] - 34, { size: 30, weight: 700, color: '#8a5d00', align: 'center' })
        text('the jump over RHD', lerp(a[0], b[0], 0.42), lerp(a[1], b[1], 0.42) + 38, { size: 26, weight: 650, color: C.red, align: 'center' })
      })
    })
  })
  faded(during(t, begin + 0.5, begin + 3.1, 0.4), () => {
    text('the reference', 420, 330, { size: 34, color: C.route, weight: 650 })
    text('what someone else has there', 420, 640, { size: 34, color: C.own, weight: 650 })
  })
  faded(during(t, begin + 5.4, from('anchor') + 0.4), () => {
    text('71 thousand extra letters', 1700, 770, { size: 26, color: C.own, weight: 650, align: 'right' })
    text('in one chromosome', 1700, 804, { size: 26, color: C.own, align: 'right' })
  })
  faded(during(t, begin + 1.2, from('anchor') + 0.5), () => {
    const say = (big, small, y, at) =>
      faded(prog(t, at, 0.6), () => {
        text(big, 120, y, { size: 74, weight: 700 })
        text(small, 122, y + 56, { size: 28, color: C.soft })
      })
    say(count(wide.length), 'pieces here', 150, from('whole') + 3.6)
    say('139 million', 'in the whole graph', 310, from('whole') + 6.4)
  })

  // one note of the jump beside each tile
  for (const i of [0, 1]) {
    const k = prog(t, from('jump') + 2.4 + i * 0.7, 0.9, settle)
    faded(k * (1 - prog(t, end - 0.9, 0.8)), () => {
      const w = 330
      const cx = (x(cuts[i]) + x(cuts[i + 1])) / 2
      const y = lerp(420, 668, k)
      box(cx - w / 2, y, w, 98, 8, { fill: '#fff', stroke: C.red, width: 3 })
      text(`leaves at ${count(DEL[0])}`, cx, y + 32, { size: 23, align: 'center' })
      text(`rejoins at ${count(DEL[1])}`, cx, y + 66, { size: 23, align: 'center' })
    })
  }
}

// ---------------------------------------------------------------- a tile: detours once, and a list for each chromosome

const columns = [...new Set(file.decoded.walks.flatMap(w => w.choices))].sort((a, b) => a - b).slice(0, 15)

function tile(t) {
  const alpha = during(t, from('routes') + 0.3, from('jump') + 0.3, 0.6)
  faded(alpha, () => {
    const at = i => X0 + 74 + i * 98
    const x = scale(WIDE)
    ctx.beginPath()
    ctx.moveTo(x(25_231_360), 122)
    ctx.lineTo(x(25_231_360 + TILE), 122)
    ctx.lineTo(X1, 240)
    ctx.lineTo(X1, 900)
    ctx.lineTo(X0, 900)
    ctx.lineTo(X0, 240)
    ctx.closePath()
    ctx.fillStyle = C.tileA
    ctx.fill()
    text('detours', X0 - 24, 330, { size: 26, weight: 650, align: 'right', color: C.own })
    const numbered = to('routes') - 3.5
    columns.forEach((n, i) => {
      const k = prog(t, from('routes') + 0.4 + i * 0.09, 0.5, settle)
      faded(k, () => {
        const { leave, rejoin, own } = file.decoded.routes[n]
        const [x, y] = [at(i), 300 + (1 - k) * 20]
        // the reference with what this detour does to it: other letters, letters skipped, or letters added
        line([[x - 36, y], [x - 13, y]], C.route, 9, { cap: 'butt' })
        line([[x + 13, y], [x + 36, y]], C.route, 9, { cap: 'butt' })
        if (own > 0) {
          if (rejoin > leave) line([[x - 10, y], [x + 10, y]], '#c3cfdb', 9, { cap: 'butt' })
          line([[x - 13, y - 3], [x - 7, y - 26], [x + 7, y - 26], [x + 13, y - 3]], C.own, 6)
        } else {
          line(arch(x - 14, x + 14, y, 24, 14), C.own, 5)
        }
        faded(prog(t, from('routes') + 1.7 + i * 0.05, 0.4), () => chip(n, x, 356, C.own))
      })
    })
    file.decoded.walks.forEach((w, row) => {
      const y = 468 + row * 68 + Math.floor(row / 2) * 14
      const k = prog(t, numbered + row * 0.14, 0.7)
      faded(prog(t, numbered - 0.5 + row * 0.1, 0.5), () => {
        const lacks = six[row].lacks
        text(row % 2 ? '' : w.name.split('#')[0], X0 - 24, y + 34, { size: 26, weight: 650, align: 'right' })
        line([[X0 + 26, y], [X1 - 30, y]], '#dbe3eb', 2)
        let packed = 0
        columns.forEach((n, i) => {
          if (!w.choices.includes(n)) return
          const slid = prog(t, to('routes') - 1.7 + row * 0.1, 0.9)
          faded(k, () => chip(n, lerp(at(i), at(packed), slid), lerp(356, y, k), C.own))
          packed++
        })
        faded(prog(t, to('routes') - 0.9 + row * 0.1, 0.5), () => {
          const x = at(packed) - 30
          box(x, y - 22, Math.min(470, X1 - 4 - x), 44, 0, { fill: C.tileA })
          text(lacks ? `… ${w.choices.length} numbers, then it jumps out of the tile` : `… ${w.choices.length} numbers in place of ${count(w.steps)} pieces`, x, y, { size: 24, color: lacks ? C.red : C.soft })
        })
      })
    })
  })
}
function chip(n, x, y, color) {
  box(x - 37, y - 20, 74, 40, 20, { fill: color })
  text(String(n), x, y + 1, { size: 23, weight: 600, color: '#fff', align: 'center' })
}

// ---------------------------------------------------------------- the file and the bytes read from it

const starts = file.chroms.map((c, i) => (i ? file.chroms[i - 1].tableAt + file.chroms[i - 1].tableN : 0))
const tiles = file.tiles
const LIT = [tiles[0].at, tiles.at(-1).at + tiles.at(-1).n]
const [S0, S1] = [120, 1800]
const STRIP = { y: 520, h: 130 }

function strip(t) {
  const [begin, end] = [from('file') - 0.1, from('rebuild') + 1.1]
  if (t < begin || t > end) return
  const k = prog(t, from('fetch') + 0.5, 4)
  const focus = (LIT[0] + LIT[1]) / 2
  const span = Math.exp(lerp(Math.log(file.bytes), Math.log((LIT[1] - LIT[0]) * 2.6), k))
  const homeX = S0 + (focus / file.bytes) * (S1 - S0)
  const focusX = lerp(homeX, 960, prog(t, from('fetch') + 0.5, 2.2))
  const left = focus - ((focusX - S0) / (S1 - S0)) * span
  const x = b => S0 + ((b - left) / span) * (S1 - S0)
  const { y, h } = STRIP
  const grow = prog(t, begin + 0.4, 1.8)
  const leave = prog(t, from('rebuild') + 0.1, 0.9)

  faded(1 - leave, () => {
    ctx.save()
    ctx.beginPath()
    ctx.rect(S0, 0, (S1 - S0) * grow, 1080)
    ctx.clip()
    file.chroms.forEach((c, i) => {
      const [a, b] = [Math.max(x(starts[i]), S0), Math.min(x(c.tableAt + c.tableN), S1)]
      if (b <= a) return
      ctx.fillStyle = i % 2 ? '#d3dbe4' : '#e6ebf1'
      ctx.fillRect(a, y, b - a, h)
      faded((1 - prog(t, from('fetch') + 0.5, 0.8)) * clamp((b - a - 22) / 8), () =>
        text(c.name.slice(3), (a + b) / 2, y + h + 26, { size: 21, color: C.soft, align: 'center' }),
      )
    })
    if (span < 4e7) {
      faded(clamp((4e7 - span) / 3e7), () => {
        for (const [, , kind, at, n] of file.units) {
          const [a, b] = [x(at), x(at + n)]
          if (b < S0 || a > S1 || kind === 'detail' || kind === 'blocks') continue
          ctx.fillStyle = kind === 'tile' ? '#dbe3ec' : '#eec9cb'
          ctx.fillRect(Math.max(a, S0), y, Math.min(b, S1) - Math.max(a, S0), h)
          if (b - a > 5) line([[b, y], [b, y + h]], '#fff', 2, { cap: 'butt' })
        }
      })
    }
    ctx.restore()

    faded(prog(t, from('file') + 1, 0.7) * (1 - prog(t, from('fetch') + 0.5, 0.6)), () => {
      text(sizeText(file.bytes), S1, y - 62, { size: 74, weight: 700, align: 'right' })
      text('chromosome', S1, y + h + 62, { size: 22, color: C.soft, align: 'right' })
    })

    // the index, and where it sends the browser
    const index = { x: S0, y: 170, w: 210, h: 120 }
    const opened = prog(t, from('open') + 1.1, 0.6)
    const away = 1 - prog(t, from('fetch') + 0.4, 0.6)
    faded(prog(t, from('open'), 0.6) * away, () => {
      box(index.x, index.y, index.w, index.h, 8, { fill: opened > 0.5 ? C.lit : '#fff', stroke: opened > 0.5 ? C.litEdge : C.pieceEdge, width: 3 })
      text('index', index.x + index.w / 2, index.y + 42, { size: 28, weight: 650, align: 'center' })
      text(sizeText(file.requests[0].n), index.x + index.w / 2, index.y + 82, { size: 24, color: C.soft, align: 'center' })
      const table = file.chroms.find(c => c.name === 'chr1')
      const tx = x(table.tableAt)
      const reach = prog(t, from('open') + 3.4, 1)
      if (reach > 0.04) arrow(upTo(curve([index.x + index.w + 8, index.y + 60], [tx + 210, index.y + 60], [tx + 20, y - 190], [tx + 1, y - 14]), reach), C.litEdge, 4)
      faded(prog(t, from('open') + 4.3, 0.5), () => {
        box(tx - 4, y - 6, 9, h + 12, 2, { fill: C.lit, stroke: C.litEdge, width: 3 })
        text('chromosome 1’s table', tx + 110, y - 92, { size: 28, weight: 650 })
        text(sizeText(table.tableN), tx + 110, y - 56, { size: 24, color: C.soft })
      })
      const back = prog(t, from('open') + 7.2, 1)
      if (back > 0.04) arrow(upTo(curve([tx, y + h + 46], [tx - 6, y + h + 150], [homeX + 8, y + h + 150], [homeX + 1, y + h + 14]), back), C.litEdge, 4)
    })
    // the two tiles and the note beside each
    const found = Math.max(prog(t, from('open') + 8, 0.5), k > 0 ? 1 : 0)
    faded(found, () => {
      for (const u of tiles) {
        const [a, b] = [x(u.at), x(u.at + u.n)]
        box(a, y - 6, Math.max(4, b - a), h + 12, 2, { fill: C.lit, stroke: C.litEdge, width: 3 })
      }
    })
    faded(prog(t, from('fetch') + 4, 0.6), () => {
      const names = ['tile', 'note', 'tile', 'note']
      tiles.forEach((u, i) => {
        const cx = (x(u.at) + x(u.at + u.n)) / 2
        text(names[i], cx, y - 62, { size: 26, weight: 650, align: 'center', color: i % 2 ? C.red : C.ink })
        text(sizeText(u.n), cx, y - 30, { size: 22, color: C.soft, align: 'center' })
      })
      text('51 KB', 960, y + h + 86, { size: 74, weight: 700, align: 'center' })
    })
  })
}

// ---------------------------------------------------------------- every route back, then folded

const ROWS = { y: 250, h: 580 }
const rowsPicture = (() => {
  const off = new OffscreenCanvas(1920, ROWS.h * 2)
  const c = off.getContext('2d')
  const x = scale(WINDOW)
  const rows = [...drawing.rows].sort((a, b) => a.lacks - b.lacks)
  const step = off.height / rows.length
  rows.forEach((r, i) => {
    const y = i * step
    for (const [a, b] of r.covers) {
      const parts = r.lacks ? [[a, DEL[0]], [DEL[1], b]] : [[a, b]]
      c.fillStyle = r.lacks ? '#dd8f93' : '#b5c2d0'
      for (const [p, q] of parts) {
        const [xp, xq] = [Math.max(x(p), X0), Math.min(x(q), X1)]
        if (xq > xp) c.fillRect(xp, y + 0.3, xq - xp, step * 0.74)
      }
    }
    c.fillStyle = 'rgba(255,255,255,.55)'
    for (const m of r.marks) if (x(m) > X0 && x(m) < X1) c.fillRect(x(m), y + 0.3, 1.4, step * 0.74)
  })
  return off
})()
const without = drawing.rows.filter(r => r.lacks).length

function routes(t) {
  const [begin, end] = [from('rebuild') + 0.4, from('fold') + 1.6]
  if (t < begin || t > end) return
  const shown = prog(t, begin + 0.8, 5.2, k => k)
  const down = prog(t, from('fold') + 0.1, 1.2)
  const [y, h] = [lerp(ROWS.y, REF_Y - 6, down), lerp(ROWS.h, 12, down)]
  faded(1 - prog(t, end - 0.4, 0.4), () => {
    ctx.save()
    ctx.beginPath()
    ctx.rect(X0, y, (X1 - X0) * shown, h)
    ctx.clip()
    ctx.drawImage(rowsPicture, 0, y, 1920, h)
    ctx.restore()
    faded(prog(t, begin + 2.2, 0.6) * (1 - down), () => {
      text('a row is one', X0 - 24, ROWS.y + 40, { size: 22, color: C.soft, align: 'right' })
      text('chromosome', X0 - 24, ROWS.y + 68, { size: 22, color: C.soft, align: 'right' })
      text('white marks', X0 - 24, ROWS.y + 118, { size: 22, color: C.soft, align: 'right' })
      text('are detours', X0 - 24, ROWS.y + 146, { size: 22, color: C.soft, align: 'right' })
    })
    faded(prog(t, begin + 5.4, 0.6) * (1 - down), () => {
      const share = without / drawing.rows.length
      const top = ROWS.y + ROWS.h * (1 - share)
      text(`${without}`, X0 - 24, top + (ROWS.h * share) / 2 - 16, { size: 44, weight: 700, color: C.red, align: 'right' })
      text('without RHD', X0 - 24, top + (ROWS.h * share) / 2 + 24, { size: 22, color: C.red, align: 'right' })
    })
  })
}

const TURNED = '#7a4fb5'
const large = drawing.events.filter(e => e.start !== DEL[0])

function folding(t) {
  const [begin, end] = [from('fold') + 0.9, from('draw') + 1.2]
  if (t < begin || t > end) return
  const view = viewAt(t)
  const x = scale(view)
  const zoomed = clamp(Math.log((view[1] - view[0]) / (WINDOW[1] - WINDOW[0])) / Math.log((FAR[1] - FAR[0]) / (WINDOW[1] - WINDOW[0])))
  const foldFrom = from('fold') + 8.2
  // the fold's threshold climbs from one letter to 500
  const threshold = Math.exp(lerp(0, Math.log(drawing.foldBp), prog(t, foldFrom, 2.6)))
  const done = prog(t, foldFrom + 2.6, 0.3)
  const near1 = 1 - clamp((zoomed - 0.05) / 0.3)
  const alpha = Math.min(prog(t, begin, 0.6), 1 - prog(t, end - 0.7, 0.7))

  faded(alpha, () => {
    faded(near1, () => {
      ctx.save()
      ctx.beginPath()
      ctx.rect(X0, 0, X1 - X0, 1080)
      ctx.clip()
      strokePieces(wide.filter(p => p.ref >= 0 || (done < 1 && p.bp > threshold * 0.7)), p => onRuler(p, x, REF_Y, p.ref < 0 && p.bp < drawing.foldBp ? clamp((threshold / p.bp - 0.7) / 0.6) : done), { refWidth: 12, ownWidth: 4 })
      // what is left: loops for what is added, the jump for what is missing
      faded(done, () => {
        const turned = large.find(e => e.kind === 'inversion')
        const [p, q] = [x(turned.start), Math.min(x(turned.end), X1)]
        arrow([[q, REF_Y - 26], [p + 6, REF_Y - 26]], TURNED, 4)
        text('flipped', q, REF_Y - 52, { size: 24, weight: 650, color: TURNED, align: 'right' })
        for (const { start: a, end: b, own, haplotypes: n } of large.filter(e => e !== turned)) {
          const cx = x((a + b) / 2)
          const r = own ? 9 + 13 * Math.log2(own / 400) : 0
          if (own) line(Array.from({ length: 41 }, (_, i) => { const w = (i / 40) * Math.PI * 2; return [cx + r * 0.62 * Math.sin(w), REF_Y + r - r * Math.cos(w)] }), C.own, n > 1 ? 4 : 3)
          else line(arch(x(a) - 3, x(b) + 3, REF_Y - 6, 34, 20), C.red, 3)
        }
      })
      ctx.restore()
      line(arch(x(DEL[0]), x(DEL[1]), REF_Y - 6, 250 * clamp((x(DEL[1]) - x(DEL[0])) / 700, 0.1)), C.red, 5)
    })
    faded(prog(t, begin + 0.5, 0.6) * near1, () => {
      const left = done > 0.5
      text(count(left ? drawing.events.length : drawing.sites.length), X1, 250, { size: 74, weight: 700, align: 'right' })
      text('differences', X1, 306, { size: 28, color: C.soft, align: 'right' })
    })
    faded(Math.max(done, clamp(zoomed * 3)), () => {
      text('missing', X0 - 24, REF_Y - 44, { size: 26, color: C.red, weight: 650, align: 'right' })
      text('added', X0 - 24, REF_Y + 44, { size: 26, color: C.own, weight: 650, align: 'right' })
    })
    // the coarse file, whose changes are 10,000 letters or more
    faded(clamp((zoomed - 0.45) / 0.35), () => {
      ctx.save()
      ctx.beginPath()
      ctx.rect(X0, 0, X1 - X0, 1080)
      ctx.clip()
      line([[X0, REF_Y], [X1, REF_Y]], C.route, 12, { cap: 'butt' })
      for (const jump of tierJumps) line(arch(x(jump[0]), x(jump[1]), REF_Y - 6, clamp(24 + 20 * Math.log2((jump[1] - jump[0]) / 10_000), 30, 260)), Math.abs(jump[0] - DEL[0]) < 2 ? C.red : '#b9707a', Math.abs(jump[0] - DEL[0]) < 2 ? 6 : 3)
      for (const [at, bp] of tierLoops) {
        const r = 12 + 9 * Math.log2(bp / 5000)
        line(Array.from({ length: 41 }, (_, i) => { const w = (i / 40) * Math.PI * 2; return [x(at) + r * 0.55 * Math.sin(w), REF_Y + r - r * Math.cos(w)] }), C.own, 3)
      }
      ctx.restore()
      faded(clamp((zoomed - 0.8) / 0.2), () => {
        const at = x(DEL[0])
        text('RHD', at, REF_Y - 118, { size: 26, weight: 650, color: C.red, align: 'center' })
      })
    })
  })
}
// a link between two places on the reference that are not side by side, and an allele off it
const tierJumps = tier.links
  .filter(l => l[5] === 0 && l[9] === 0 && l[0].endsWith('+') && l[1].endsWith('+') && l[7] - l[4] > 5000)
  .map(l => [l[4], l[7]])
const tierLoops = tier.nodes.filter(n => n[3] > 0).map(n => [(n[0] + n[1]) / 2, n[6] - n[5]]).filter(([, bp]) => bp >= 5000)

// ---------------------------------------------------------------- the graph drawn, in both of the viewer's layouts

const N = 70
const sampled = points => Array.from({ length: N + 1 }, (_, i) => {
  const at = (i / N) * (points.length - 1)
  const j = Math.min(points.length - 2, Math.floor(at))
  return [lerp(points[j][0], points[j + 1][0], at - j), lerp(points[j][1], points[j + 1][1], at - j)]
})
const bent = (() => {
  const nodes = [...drawing.bent.nodes].sort((a, b) => a.start - b.start)
  const route = Object.values(drawing.bent.routes)[0].map(p => [p.x, p.y])
  const fit = fitTo([...nodes.flatMap(n => n.points), ...route], [420, 330, 1610, 880])
  const low = route[Math.floor(route.length / 2)][1] > nodes[1].points[Math.floor(nodes[1].points.length / 2)][1]
  const place = p => { const [x, y] = fit(p); return [x, low ? 1210 - y : y] }
  return { nodes: nodes.map(n => ({ start: n.start, bp: n.bp, points: sampled(n.points).map(place) })), route: sampled(route).map(place) }
})()

function drawn(t) {
  const [begin, end] = [from('draw') + 0.1, from('jbrowse') + 0.7]
  if (t < begin || t > end) return
  const x = scale(WINDOW)
  const f = bp => (bp - WINDOW[0]) / (WINDOW[1] - WINDOW[0])
  const bend = prog(t, from('draw') + 5.4, 2) - prog(t, to('draw') - 0.5, 1.5)
  const colored = prog(t, begin + 0.9, 1.8, k => k)
  faded(Math.min(prog(t, begin, 0.9), 1 - prog(t, end - 0.7, 0.7)), () => {
    // the strip under the ruler, in the colors of the pieces
    for (let i = 0; i < 90; i++) {
      const [a, b] = [i / 90, (i + 1) / 90]
      if (b <= colored) { ctx.fillStyle = hue(lerp(...WINDOW, (a + b) / 2)); ctx.fillRect(lerp(X0, X1, a), 226, (X1 - X0) / 90 + 0.7, 16) }
    }
    const places = []
    for (const node of bent.nodes) {
      const points = node.points.map((p, i) => {
        const bp = node.start + (node.bp * i) / N
        const s = [clamp(x(bp), X0, X1), REF_Y]
        return { bp, at: [lerp(s[0], p[0], bend), lerp(s[1], p[1], bend)] }
      })
      places.push(...points)
      for (let i = 0; i < N; i++) {
        const lit = colored >= 1 || f(points[i].bp) <= colored
        line([points[i].at, points[i + 1].at], lit ? hue(points[i].bp) : C.route, node.bp > 50_000 ? 14 : 24, { cap: 'round' })
      }
    }
    const straight = arch(x(DEL[0]), x(DEL[1]), REF_Y - 8, 210, N)
    line(straight.map((p, i) => [lerp(p[0], bent.route[i][0], bend), lerp(p[1], bent.route[i][1], bend)]), `color-mix(in srgb, ${C.soft} ${colored * 100}%, ${C.red})`, 5)
    const mid = straight[N / 2]
    const label = [lerp(mid[0], bent.route[N / 2][0], bend), lerp(mid[1], bent.route[N / 2][1], bend)]
    box(label[0] - 136, label[1] - 20, 272, 40, 4, { fill: '#fff' })
    text('skips 70,326 letters', label[0], label[1], { size: 26, align: 'center', color: C.ink })
    // each color's place on the ruler and in the drawing
    faded(clamp(bend * 1.4) * 0.6, () => {
      for (let i = 0; i < 15; i++) {
        const bp = lerp(WINDOW[0], WINDOW[1], (i + 0.5) / 15)
        const p = places.reduce((best, q) => (Math.abs(q.bp - bp) < Math.abs(best.bp - bp) ? q : best))
        line([[x(bp), 246], p.at], hue(bp), 2)
      }
    })
  })
}

// where the capture has the ends of the deletion: under its ruler, and in its graph. In its own css px
const SHOT = { w: 1440, h: 918, ends: [[[171, 322], [289, 540]], [[1287, 322], [1018, 540]]] }
function jbrowse(t) {
  faded(during(t, from('jbrowse') - 0.1, from('c4') + 0.1, 0.8), () => {
    const near = prog(t, from('jbrowse') + 1.8, 1.8)
    const k = lerp(0.965, 1.275, near)
    const [px, py] = [960 - (SHOT.w * k) / 2, lerp(26, -98, near)]
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, 1920, 930)
    ctx.clip()
    ctx.save()
    ctx.shadowColor = 'rgba(29,39,51,.28)'
    ctx.shadowBlur = 36
    box(px, py, SHOT.w * k, SHOT.h * k, 8, { fill: '#fff' })
    ctx.restore()
    const cut = SHOT.h / (picture.height / (picture.width / SHOT.w))
    ctx.drawImage(picture, 0, 0, picture.width, picture.height * cut, px, py, SHOT.w * k, SHOT.h * k)
    const link = prog(t, to('jbrowse') - 2.4, 0.9)
    for (const [a, b] of SHOT.ends) {
      const on = ([x, y]) => [px + x * k, py + y * k]
      if (link > 0) line(upTo([on(a), on(b)], link), C.ink, 4, { dash: [3, 10] })
    }
    ctx.restore()
  })
}

// ---------------------------------------------------------------- C4: a loop, and the same chromosomes laid out straight

const LOOK = {
  'HG00438#2': { color: '#5a6673', name: 'HG00438', rounds: 1 },
  'GRCh38#0': { color: '#1c8f3a', name: 'reference', rounds: 2 },
  'HG04157#1': { color: '#ad3bc6', name: 'HG04157', rounds: 3 },
}
const loops = (() => {
  const fit = fitTo(c4.flatMap(c => c.line.map(p => [p[1], p[2]])), [720, 90, 1540, 820])
  let lane = 0
  return c4.map(c => {
    const copies = [6450, ...c.units.filter((u, i) => i && u[0] - c.units[i - 1][1] === 400).map(u => u[0] - 200)]
    const first = lane
    lane += copies.length
    const pts = c.line.map(p => fit([p[1], p[2]]))
    const points = pts.map(([x, y], i) => {
      const [a, b] = [pts[Math.max(0, i - 4)], pts[Math.min(pts.length - 1, i + 4)]]
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const s = c.line[i][0]
      // one lane for each round, changed over where a round ends
      const round = copies.reduce((sum, start, n) => (n ? sum + smooth(clamp((s - start) / 2500 + 0.5)) : sum), 0)
      const off = (first + round - 2.5) * 11
      return [x - ((b[1] - a[1]) / d) * off, y + ((b[0] - a[0]) / d) * off]
    })
    return { ...c, ...LOOK[c.name], copies, points, middle: pts }
  })
})()
const longest = Math.max(...c4.map(c => c.bp))
// the reference on top, as in JBrowse's rows
const c4Y = i => 250 + [1, 0, 2][i] * 240
const c4X = s => X0 + (s / longest) * (X1 - X0)

function geneAt(g, x, y) {
  const color = g.name === 'C4A' ? '#1f5fa8' : '#c0143c'
  line([[x(g.start), y], [x(g.end), y]], color, 3)
  for (const [s, bp] of g.exons) box(x(s), y - 14, Math.max(2.5, x(s + bp) - x(s)), 28, 1, { fill: color })
  text(g.name, x(g.start), y - 32, { size: 26, weight: 650, color })
}

function repeats(t) {
  const [begin, end] = [from('c4') - 0.1, from('end') + 0.6]
  if (t < begin || t > end) return
  const pull = from('unroll') + 1.6
  const live = prog(t, to('unroll') + 0.1, 0.8)
  faded(live * (1 - prog(t, end - 0.7, 0.7)), () => {
    const [w, h] = [1560, (1560 * rowsShot.height) / rowsShot.width]
    ctx.drawImage(rowsShot, 960 - w / 2, 56, w, h)
    text('the same rows in JBrowse, with two more people', 960, 56 + h + 52, { size: 32, weight: 600, align: 'center' })
  })
  faded(Math.min(prog(t, begin, 0.9), 1 - prog(t, end - 0.7, 0.7), 1 - live), () => {
    // the reference's two copies side by side, then the same line bent to where the graph merges them
    const curl = from('c4') + 5.7
    faded(1 - prog(t, from('rounds') - 0.3, 0.6), () => {
      const c = loops[1]
      line(c.middle.map((p, j) => {
        const s = c.line[j][0]
        const k = prog(t, curl + (1 - s / c.bp) * 0.7, 1.7)
        return [lerp(X0 + (s / c.bp) * (X1 - X0), p[0], k), lerp(520, p[1], k)]
      }), C.route, 12)
      faded(1 - prog(t, curl - 0.3, 0.5), () => {
        const x = s => X0 + (s / c.bp) * (X1 - X0)
        c.genes.forEach((g, n) => faded(prog(t, begin + 0.9 + n * 0.5, 0.5), () => geneAt(g, x, 462)))
        text('reference', X0 - 24, 520, { size: 26, weight: 650, color: C.route, align: 'right' })
      })
    })
    faded(Math.min(prog(t, curl + 2.2, 0.8), 1 - prog(t, pull - 0.2, 0.9)), () => {
      line(loops[2].middle, C.piece, 88)
      faded(prog(t, from('rounds') - 0.6, 0.6), () => {
        text('once round is', 1082, 640, { size: 28, color: C.soft, align: 'center' })
        text('one C4', 1082, 684, { size: 44, weight: 700, color: '#8a5d00', align: 'center' })
      })
    })
    const flat = prog(t, pull + 2.6, 0.8)
    const spoken = to('rounds') - from('rounds')
    const when = [0.1, 0.36, 0.68].map(k => from('rounds') + spoken * k)
    loops.forEach((c, i) => {
      const run = prog(t, when[i], [1.5, 1.9, 2.6][i], k => k * k * (3 - 2 * k))
      if (run <= 0) return
      const points = c.points.map((p, j) => {
        const s = c.line[j][0]
        const k = prog(t, pull + (s / longest) * 1.2 + i * 0.12, 1.5)
        return [lerp(p[0], c4X(s), k), lerp(p[1], c4Y(i), k)]
      })
      const shown = upTo(points, run)
      line(shown, c.color, 8)
      if (run < 1) { ctx.beginPath(); ctx.arc(...shown.at(-1), 15, 0, 7); ctx.fillStyle = c.color; ctx.fill() }
      const done = c.copies.filter((_, n) => run * c.bp > (n + 1 < c.copies.length ? c.copies[n + 1] : c.units.at(-1)[1])).length
      const beside = 1 - prog(t, pull - 0.2, 0.7)
      faded(beside * prog(t, when[i], 0.3), () => {
        const y = 330 + i * 130
        text(String(done), 180, y, { size: 84, weight: 700, color: c.color, align: 'center' })
        text(c.name, 250, y, { size: 30, weight: 600, color: c.color })
      })
      faded(flat, () => {
        text(c.name, X0 - 24, c4Y(i), { size: 26, weight: 650, color: c.color, align: 'right' })
        c.genes.forEach((g, n) => faded(prog(t, pull + 3 + n * 0.25 + i * 0.1, 0.5), () => geneAt(g, c4X, c4Y(i) - 38)))
      })
    })
  })
}

// ---------------------------------------------------------------- the four steps in one line

function summary(t) {
  const at = from('end') + 0.2
  faded(prog(t, at, 0.7), () => {
    const said = to('end') - from('end')
    const w = 385
    const gap = 62
    const left = (1920 - 4 * w - 3 * gap) / 2
    const y = 340
    ;['cut along a ruler', 'stored as tiles', 'fetched a few at a time', 'drawn as a graph'].forEach((name, i) => {
      const k = prog(t, at + 0.2 + i * said * 0.23, 0.8, settle)
      const x = left + i * (w + gap)
      faded(k, () => {
        ctx.save()
        ctx.translate(x, y + (1 - k) * 24)
        if (i === 0) {
          line([[0, 0], [w, 0]], C.ink, 3)
          for (let j = 0; j <= 6; j++) line([[(j * w) / 6, 0], [(j * w) / 6, 10]], C.ink, 2.5)
          line([[0, 130], [w, 130]], C.route, 12, { cap: 'butt' })
          line(arch(w * 0.2, w * 0.78, 126, 74), C.red, 5)
          for (const c of [0.06, 0.5, 0.94]) line([[w * c, 24], [w * c, 170]], C.ink, 2.5, { dash: [9, 7] })
        } else if (i < 3) {
          for (let j = 0; j < 12; j++) box((j * w) / 12 + 2, 85, w / 12 - 4, 90, 2, { fill: i === 2 && (j === 4 || j === 5) ? C.lit : '#dbe3ec', stroke: i === 2 && (j === 4 || j === 5) ? C.litEdge : undefined, width: 3 })
          if (i === 2) arrow([[w * 0.415, 76], [w * 0.415, 6]], C.litEdge, 4)
        } else {
          const s = w / 1190
          const place = p => [(p[0] - 420) * s, (p[1] - 330) * s + 10]
          line(bent.route.map(place), C.soft, 4)
          for (const n of bent.nodes) for (let j = 0; j < N; j++) line([place(n.points[j]), place(n.points[j + 1])], hue(n.start + (n.bp * j) / N), n.bp > 50_000 ? 8 : 13)
        }
        text(name, w / 2, 250, { size: 31, weight: 600, align: 'center' })
        ctx.restore()
      })
    })
    faded(prog(t, to('end') - 0.6, 0.6), () =>
      text('github.com/GMOD/gfa-to-tabix', 960, 760, { size: 34, color: C.soft, align: 'center' }),
    )
  })
}

// ---------------------------------------------------------------- the words

function title(t) {
  faded(during(t, 0.15, 3.3, 0.6), () => text('A genome graph in a genome browser', 960, 520, { size: 78, weight: 700, align: 'center' }))
}
const captions = timing.cues.flatMap(c => {
  const parts = c.text.split(/(?<=[.?!])\s+/)
  const total = c.text.length
  let done = 0
  return parts.map(s => {
    const start = c.start + ((c.end - c.start) * done) / total
    done += s.length + 1
    return { text: s, start, end: Math.min(c.end + 0.35, c.start + ((c.end - c.start) * done) / total) }
  })
})
function caption(t) {
  const now = captions.find(c => t >= c.start - 0.05 && t < c.end)
  if (!now) return
  ctx.font = '500 34px Film'
  const words = now.text.split(' ')
  const wide = s => ctx.measureText(s).width
  // one line, or two broken where they come out most even
  const breaks = words.map((_, i) => [words.slice(0, i).join(' '), words.slice(i).join(' ')])
  const lines =
    wide(now.text) <= 1360 ? [now.text] : breaks.reduce((a, b) => (Math.max(...b.map(wide)) < Math.max(...a.map(wide)) ? b : a))
  lines.forEach((l, i) => text(l, 960, 984 + (i - (lines.length - 1) / 2) * 44, { size: 34, weight: 500, align: 'center' }))
}

window.draw = t => {
  ctx.setTransform(canvas.width / 1920, 0, 0, canvas.width / 1920, 0, 0)
  ctx.globalAlpha = 1
  ctx.fillStyle = C.bg
  ctx.fillRect(0, 0, 1920, 1080)
  for (const scene of [wholeGraph, people, tile, strip, routes, folding, drawn, header, jbrowse, repeats, summary, title, caption]) scene(t)
}
window.film = { seconds: timing.seconds, cues: timing.cues }
window.draw(0)
window.ready = true

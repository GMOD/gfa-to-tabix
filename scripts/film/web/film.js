// The film. Shapes, counts and byte ranges come from data/*.json, which trace-*.mjs write by running
// the released tools on the hosted files; this file says only when and how they move.
//
// Color is position on chromosome 1 in every scene, on the ramp JBrowse uses for the same view.
import {
  C, arch, box, captioner, clamp, count, ctx, curve, during, faded, lerp, line, play, prog, rainbow, settle, sizeText,
  smooth, text, upTo,
} from './kit.js'

const load = name => fetch(`data/${name}.json`).then(r => r.json())
const [file, drawing, paths, cut, genes, timing] = await Promise.all(
  ['file', 'drawing', 'paths', 'cut', 'genes', 'timing'].map(load),
)
// JBrowse itself, recorded while it was panned and zoomed: `record-live.mjs`. Shown at the speed it ran at
const liveTimes = await load('live/times')
// JBrowse redraws after the zoom, piece by piece. The film dissolves from the picture before to the one after, in the
// time it took
const REDRAWN = [192, 208]
const live = new Map()
let liveNow = []
async function loadLive(t) {
  if (t < LIVE.start - 0.1 || t > LIVE.end + 0.1) return
  const n = Math.max(0, liveTimes.findLastIndex(s => s <= t - LIVE.play))
  const [before, after] = REDRAWN
  liveNow = n >= before && n < after ? REDRAWN : [n]
  for (const [k, picture] of live) if (!liveNow.includes(k)) { picture.close(); live.delete(k) }
  for (const k of liveNow) {
    if (!live.has(k)) live.set(k, await createImageBitmap(await (await fetch(`data/live/${String(k).padStart(4, '0')}.jpg`)).blob()))
  }
}
const shot = async name => {
  // a busy machine can fail to decode a picture that is sound
  for (let tries = 1; ; tries++) {
    const image = new Image()
    image.src = `data/${name}.png?${tries}`
    try {
      await image.decode()
      return image
    } catch (e) {
      if (tries === 8) throw e
      await new Promise(resolve => setTimeout(resolve, 500))
    }
  }
}
const [rhdShot, chr1Shot, pageShot] = await Promise.all(['jbrowse-rhd', 'jbrowse-chr1', 'page-rhd'].map(shot))
await document.fonts.load('500 20px Film')

const cue = Object.fromEntries(timing.cues.map(c => [c.id, c]))
const from = id => cue[id].start
const to = id => cue[id].end
// a moment inside a line, as a share of it
const at = (id, k) => lerp(from(id), to(id), k)
// when a line's words are said, near enough, by how far into it they stand
const says = (id, words) => {
  const found = cue[id].text.indexOf(words)
  if (found < 0) throw new Error(`"${words}" is not said in ${id}`)
  return at(id, found / cue[id].text.length)
}

const LIVE = { start: from('hook') - 0.7, play: from('hook') - 0.4, end: from('ruler') - 0.5 }
const BG = '#f4f6f8'
const WINDOW = [25_255_000, 25_345_000]
const WIDE = [25_222_000, 25_372_000]
const CHR1 = [0, 248_956_422]
const DEL = [25_265_418, 25_335_744]
const RAMP = [25_161_000, 25_439_000]
const CUTS = [25_231_360, 25_296_896, 25_362_432]
const hue = (bp, alpha = 1, ramp = RAMP) => rainbow((bp - ramp[0]) / (ramp[1] - ramp[0]), alpha)
const RHD = genes.find(g => g.name === 'RHD')
const GENE = '#8a5d00'
const TURNED = '#7a4fb5'

const scale = ([a, b], [left, right]) => bp => left + ((bp - a) / (b - a)) * (right - left)
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k))

// ---------------------------------------------------------------- shapes used all through

function card(x, y, w, h, { r = 18, fill = '#fff', lift = 1 } = {}) {
  ctx.save()
  ctx.shadowColor = `rgba(29,39,51,${0.16 * lift})`
  ctx.shadowBlur = 34
  ctx.shadowOffsetY = 10
  box(x, y, w, h, r, { fill })
  ctx.restore()
}
// a stretch of chromosome, from pixel p to q, in the colors of the letters from a to b
function ribbon(p, q, y, h, a, b, { r = h / 2, alpha = 1, ramp = RAMP, ends = [r, r] } = {}) {
  if (q - p < 0.5) return
  const [left, right] = ends.map(e => Math.max(0, Math.min(e, h / 2, (q - p) / 2)))
  const fill = ctx.createLinearGradient(p, 0, q, 0)
  for (let i = 0; i <= 16; i++) fill.addColorStop(i / 16, hue(lerp(a, b, i / 16), 1, ramp))
  faded(alpha, () => {
    ctx.beginPath()
    ctx.roundRect(p, y - h / 2, q - p, h, [left, right, right, left])
    ctx.fillStyle = fill
    ctx.fill()
  })
}
function ruler(view, edges, y, { drawn = 1, name = true } = {}) {
  const x = scale(view, edges)
  const span = view[1] - view[0]
  const step = [1, 2, 5].flatMap(n => [1e4, 1e5, 1e6, 1e7].map(p => n * p)).sort((a, b) => a - b).find(s => span / s < 9)
  const right = lerp(...edges, drawn)
  if (name) text('chr1', edges[0] - 26, y + 53, { size: 28, weight: 650, align: 'right' })
  for (let bp = Math.ceil(view[0] / step) * step; bp <= view[1]; bp += step) {
    const px = x(bp)
    const k = clamp((right - px) / 60) * clamp((px - edges[0]) / 70) * clamp((edges[1] - px) / 70)
    faded(k, () => {
      line([[px, y + 6], [px, y + 14]], C.pieceEdge, 2.5)
      text(span > 5e6 ? `${bp / 1e6} Mb` : count(bp), px, y - 10, { size: 21, color: C.soft, align: 'center' })
    })
  }
}
function gene(x, y, { drawn = 1, label = true, size = 28 } = {}) {
  const [a, b] = [x(RHD.start), x(RHD.end)]
  const edge = lerp(a, b, drawn)
  line([[a, y], [edge, y]], C.gene, 3.5)
  for (const [s, e] of RHD.exons) if (x(s) < edge) box(x(s) - 1, y - 13, Math.max(6, x(e) - x(s)), 26, 3, { fill: C.gene })
  if (label) faded(clamp(drawn * 3), () => text('RHD', a - 16, y, { size, weight: 700, color: GENE, align: 'right' }))
}

// ---------------------------------------------------------------- the ruler at the top

const NARROW = [330, 1790]
const FULL = [130, 1790]

function header(t) {
  const early = Math.min(prog(t, from('ruler') - 0.8, 0.7), 1 - prog(t, from('whole') - 0.3, 0.8))
  const late = Math.min(during(t, says('key', 'position on') - 1.6, from('edge') + 0.1, 0.7), 1 - during(t, from('detour') - 0.3, from('anchor') + 0.6, 0.7))
  if (t < from('ruler') - 1.2 || (early <= 0 && late <= 0)) return
  const edges = early > 0 ? NARROW : FULL
  const view = early > 0 ? WINDOW : WIDE
  const x = scale(view, edges)
  const up = prog(t, from('people') - 0.5, 1.2)
  const y = early > 0 ? lerp(500, 112, up) : 112
  const drawn = prog(t, from('ruler') - 0.6, 2.4)
  faded(Math.max(early, late), () => {
    ruler(view, edges, y - 52, { drawn: early > 0 ? drawn : 1, name: early > 0 })
    // it opens from the middle
    const open = early > 0 ? prog(t, from('ruler') - 1, 1.4) : 1
    const [p, q] = [lerp(1060, edges[0], open), lerp(1060, edges[1], open)]
    ribbon(p, q, y, early > 0 ? lerp(8, lerp(58, 26, up), open) : 26, ...view)
    if (early <= 0) gene(x, y + 44)
  })
}

function title(t) {
  faded(during(t, 0.1, from('hook') - 0.4, 0.6), () => {
    const k = prog(t, 0.1, 0.9, settle)
    text('A genome graph', 960, lerp(420, 392, k), { size: 92, weight: 700, align: 'center' })
    text('in a genome browser', 960, lerp(500, 494, k), { size: 54, weight: 500, color: C.soft, align: 'center' })
  })
  faded(1 - prog(t, from('hook') - 1, 0.6), () => {
    const k = prog(t, 0.6, 1.3)
    ribbon(960 - 250 * k, 960 + 250 * k, 590, 8, ...WINDOW)
  })
}
function opening(t) {
  faded(during(t, LIVE.start, LIVE.end, 0.7), () => {
    const [x, y, w] = [130, 36, 1660]
    const [now, next] = liveNow.map(k => live.get(k))
    const h = (w * now.height) / now.width
    card(x, y, w, h)
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 18)
    ctx.clip()
    ctx.drawImage(now, x, y, w, h)
    const [a, b] = REDRAWN.map(k => liveTimes[k])
    if (next) faded(prog(t - LIVE.play, a, b - a), () => ctx.drawImage(next, x, y, w, h))
  })
}

// ---------------------------------------------------------------- six chromosomes, then the graph of them

const six = file.decoded.walks.map(w => drawing.rows.find(r => r.name === w.name))
const rowY = i => 286 + i * 78 + Math.floor(i / 2) * 58
const MID = 590
// the routes that skip lie above those that do not, so none cross
const laneOf = six.map((r, i) => (r.lacks ? 0 : 3) + six.slice(0, i).filter(o => o.lacks === r.lacks).length)
const laneY = lane => MID - 45 + lane * 18

function person(x, y, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y - 15, 13, 0, 7)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x, y + 22, 23, Math.PI, 0)
  ctx.closePath()
  ctx.fill()
}

function people(t) {
  if (t < from('people') - 0.4 || t > from('whole') + 0.9) return
  const x = scale(WINDOW, NARROW)
  const [x0, x1, x2, x3] = [WINDOW[0], ...DEL, WINDOW[1]].map(x)
  const join = prog(t, says('graph', 'share a piece'), 2.4)
  const away = prog(t, from('whole') - 0.4, 1)
  const named = prog(t, says('skip', 'one piece to'), 0.9)
  ctx.save()
  // the camera falls into the graph as the real one takes over
  ctx.translate(960, MID)
  ctx.scale(1 + away * 0.5, 1 + away * 0.5)
  ctx.translate(-960, -MID)
  faded(1 - away, () => {
    // the three pieces they share
    faded(prog(t, says('graph', 'share a piece') + 1.3, 1), () =>
      [[x0, x1, WINDOW[0], DEL[0]], [x1, x2, ...DEL], [x2, x3, DEL[1], WINDOW[1]]].forEach(([p, q, a, b], i) =>
        ribbon(p + (i ? 9 : 0), q - (i < 2 ? 9 : 0), MID, 134, a, b, { r: 22 }),
      ),
    )
    const way = i => {
      const [y, nudge] = [laneY(laneOf[i]), laneOf[i] * 11]
      return six[i].lacks
        ? [[x0, y], [x1 - 6 - nudge, y], ...arch(x1 - 6 - nudge, x2 + 6 + nudge, MID - 66, 206 - laneOf[i] * 26, 60), [x2 + 6 + nudge, y], [x3, y]]
        : [[x0, y], [x3, y]]
    }
    six.forEach((row, i) => {
      const on = prog(t, from('people') + 0.3 + i * 0.28 + Math.floor(i / 2) * 0.6, 1.2)
      if (on <= 0) return
      const y = lerp(lerp(112, rowY(i), on), laneY(laneOf[i]), join)
      const h = lerp(lerp(26, 40, on), 7, join)
      const thread = prog(t, says('graph', 'share a piece') + 1.6, 0.8)
      faded(clamp(on * 2) * (1 - thread), () => {
        if (!row.lacks) return ribbon(x0, x3, y, h, ...WINDOW)
        ribbon(x0, x1, y, h, WINDOW[0], DEL[0], { ends: [h / 2, 6] })
        ribbon(x2, x3, y, h, DEL[1], WINDOW[1], { ends: [6, h / 2] })
      })
      // once they share the pieces, each is a line through them
      faded(thread, () => {
        const nudge = laneOf[i] * 11
        if (row.lacks) {
          line([[x0, y], [x1 - 6 - nudge, y], [x1 - 6 - nudge, MID - 66]], '#fff', 7)
          line([[x2 + 6 + nudge, MID - 66], [x2 + 6 + nudge, y], [x3, y]], '#fff', 7)
          const over = arch(x1 - 6 - nudge, x2 + 6 + nudge, MID - 66, 206 - laneOf[i] * 26, 60)
          line(over, '#b9c4cf', 7)
          faded(named, () => line(over, C.red, 7))
        } else {
          line([[x0, y], [x3, y]], '#fff', 7)
        }
      })
      if (i % 2) return
      faded(on * (1 - join), () => {
        person(196, rowY(i) + 25, C.route)
        text(row.name.split('#')[0], 196, rowY(i) + 75, { size: 21, color: C.soft, align: 'center' })
      })
    })
    faded(during(t, says('graph', 'share a piece') + 2.4, from('route') + 0.4, 0.5), () => {
      ;[[x0, x1], [x1, x2], [x2, x3]].forEach(([p, q]) => text('piece', (p + q) / 2, MID + 104, { size: 30, weight: 650, color: C.soft, align: 'center' }))
    })
    // a chromosome runs through it: first one that takes every piece, then one that skips
    const runs = [[six.findIndex(r => !r.lacks), from('route') + 0.5, 3.6, C.ink], [six.findIndex(r => r.lacks), from('skip') + 0.6, 4.4, C.red]]
    for (const [i, start, long, color] of runs) {
      const run = prog(t, start, long, k => k * k * (3 - 2 * k))
      if (run <= 0 || run >= 1) continue
      const [px, py] = along(way(i), run)
      dot([px, py], color, 21)
      dot([px, py], '#fff', 13)
    }
    faded(prog(t, says('skip', 'call that a skip'), 0.6) * (1 - prog(t, at('rhd', 0.02), 0.5)), () => text('a skip', (x1 + x2) / 2, MID - 304, { size: 44, weight: 700, color: C.red, align: 'center' }))
    faded(prog(t, says('rhd', 'three of'), 0.6), () => text('3 of the 6 routes skip RHD', (x1 + x2) / 2, MID - 304, { size: 44, weight: 700, color: C.red, align: 'center' }))
    faded(prog(t, says('rhd', 'a gene called'), 0.6), () => gene(x, MID + 112, { drawn: prog(t, says('rhd', 'a gene called'), 1.4), size: 34 }))
  })
  ctx.restore()
}
// the point a share of the way along a line, by its length
function along(points, k) {
  const steps = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]))
  let left = k * steps.reduce((a, b) => a + b, 0)
  for (const [i, d] of steps.entries()) {
    if (left <= d) return mix(points[i], points[i + 1], d ? left / d : 0)
    left -= d
  }
  return points.at(-1)
}

// ---------------------------------------------------------------- the real graph, put on the ruler and cut

// the least and most of a long list, which a spread into Math.min cannot take
function bounds(values) {
  let [lo, hi] = [Infinity, -Infinity]
  for (const v of values) {
    if (v < lo) lo = v
    if (v > hi) hi = v
  }
  return [lo, hi]
}
const fitTo = (points, [x0, y0, x1, y1]) => {
  const [a, b] = bounds(points.map(p => p[0]))
  const [c, d] = bounds(points.map(p => p[1]))
  const k = Math.min((x1 - x0) / (b - a), (y1 - y0) / (d - c))
  return ([x, y]) => [(x0 + x1) / 2 + (x - (a + b) / 2) * k, (y0 + y1) / 2 + (y - (c + d) / 2) * k]
}
const TINY = 2 // letters; drawn as a tick, since so many side by side would read as a line
const pieces = (() => {
  const fit = fitTo(drawing.pieces.flatMap(p => [[p[0], p[1]], [p[2], p[3]]]), [250, 200, 1670, 880])
  return drawing.pieces.map(([ax, ay, bx, by, bp, ref, s, e]) => ({ a: fit([ax, ay]), b: fit([bx, by]), bp, ref, mid: ref < 0 ? (s + e) / 2 : ref + bp / 2 }))
})()
// drawn by color, so that a frame has some hundred strokes and not eight thousand
const BINS = 60
const KINDS = [p => p.ref >= 0, p => p.ref < 0 && p.bp > TINY, p => p.ref < 0 && p.bp <= TINY]
const grouped = list => KINDS.map(has => {
  const bins = Array.from({ length: BINS }, () => [])
  for (const p of list) if (has(p)) bins[clamp(Math.floor(((p.mid - WIDE[0]) / (WIDE[1] - WIDE[0])) * BINS), 0, BINS - 1)].push(p)
  return bins
})
const allPieces = grouped(pieces)
function strokePieces(groups, ends, widths, alphas = [1, 1, 1]) {
  groups.forEach((bins, kind) => bins.forEach((list, i) => {
    if (!list.length) return
    ctx.beginPath()
    for (const p of list) {
      const e = ends(p)
      if (!e) continue
      ctx.moveTo(e[0][0], e[0][1])
      ctx.lineTo(e[1][0] + (kind ? 0.01 : 0.7), e[1][1])
    }
    ctx.strokeStyle = hue(lerp(...WIDE, (i + 0.5) / BINS))
    ctx.lineWidth = widths[kind]
    ctx.lineCap = kind === 1 ? 'round' : 'butt'
    faded(alphas[kind], () => ctx.stroke())
  }))
}
const REF_Y = 640
const jumpFrom = pieces.find(p => p.ref >= 0 && p.ref + p.bp === DEL[0])
const jumpTo = pieces.find(p => p.ref === DEL[1])
const inRhd = pieces.find(p => p.ref > 25_300_000)
const CLOSE = 150
const closeUp = pieces.find(p => p.ref > 25_303_000).a
const lift = bp => 20 + 8.5 * Math.log2(bp + 1)

function onRuler(p, x, y, folded = 0) {
  if (p.ref >= 0) return [[x(p.ref), y], [x(p.ref + p.bp), y]]
  const px = x(p.mid)
  if (p.bp <= TINY) return [[px, y - 16 * (1 - folded)], [px, y - 28 * (1 - folded)]]
  const half = clamp((x(p.bp) - x(0)) / 2, 1.5, 26)
  const up = lift(p.bp) * (1 - folded)
  return [[px - half, y - up], [px + half, y - up]]
}
// where the ruler is once the tiles have come apart
const GAP = 34
const apart = (bp, k) => (bp < CUTS[0] ? -1.5 : bp < CUTS[1] ? -0.5 : bp < CUTS[2] ? 0.5 : 1.5) * GAP * k
const CARD = { y: 292, h: 600 }
const tileRect = i => {
  const x = scale(WIDE, FULL)
  const shift = (i - 0.5) * GAP
  return [x(CUTS[i]) + shift, CARD.y, x(CUTS[i + 1]) - x(CUTS[i]), CARD.h]
}

const ends0 = pieces.filter(p => p.ref >= 0).sort((a, b) => a.ref - b.ref)
const alongRef = ends0.filter((_, i) => i % 12 === 0)

function wholeGraph(t) {
  const [begin, end] = [from('whole') - 0.3, from('routes') + 0.5]
  if (t < begin || t > end) return
  // away while a detour, the edge and the parts of a route are looked at alone
  const shown = Math.min(prog(t, begin, 0.9), 1 - prog(t, end - 0.6, 0.6), 1 - during(t, from('detour') - 0.2, from('anchor') + 0.5, 0.7), 1 - during(t, from('edge') - 0.3, from('note') + 0.4, 0.7))
  if (shown <= 0) return
  const split = prog(t, from('tiles') + 2.2, 1.2)
  const plain = scale(WIDE, FULL)
  const x = bp => plain(bp) + apart(bp, split)
  const laid = from('anchor') + 0.7
  const settled = t > laid + 5.2
  const key = during(t, says('key', 'also a route') - 0.8, from('anchor') + 1.4, 0.9)

  faded(shown, () => {
    // the cuts, then a card under each tile
    for (const i of [0, 1]) faded(split, () => { const [a, b, w, h] = tileRect(i); card(a, b, w, h, { lift: split }) })
    CUTS.forEach((bp, i) => {
      const k = prog(t, from('tiles') + 1 + i * 0.25, 0.8)
      faded(k * (1 - split), () => line([[plain(bp), 180], [plain(bp), lerp(180, CARD.y + CARD.h, k)]], C.ink, 3))
    })
    const back = prog(t, begin + 1.4, 4)
    const zoom = Math.exp(lerp(Math.log(CLOSE), 0, back))
    const middle = mix([960, 560], closeUp, back)
    const turn = 0.07 * Math.sin((t - begin - 1) * 0.3) * back
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    const seen = ([px, py]) => {
      const [u, v] = [middle[0] + (px - closeUp[0]) * zoom - 960, middle[1] + (py - closeUp[1]) * zoom - 540]
      return [960 + u * cos - v * sin, 540 + u * sin + v * cos]
    }
    const ends = p => {
      const k = settled ? 1 : prog(t, laid + 2.6 * clamp((p.mid - WIDE[0]) / (WIDE[1] - WIDE[0])), 2.5)
      if (k >= 1) return onRuler(p, x, REF_Y)
      const [a, b] = [seen(p.a), seen(p.b)]
      if (k <= 0) return zoom > 1.5 && (a[0] < -900 || a[0] > 2800 || a[1] < -900 || a[1] > 2000) ? undefined : [a, b]
      const [c, d] = onRuler(p, x, REF_Y)
      // they swing in, and do not slide
      const arc = Math.sin(Math.PI * k) * -70
      return [[lerp(a[0], c[0], k), lerp(a[1], c[1], k) + arc], [lerp(b[0], d[0], k), lerp(b[1], d[1], k) + arc]]
    }
    const flat = prog(t, laid + 0.3, 4.4)
    ctx.save()
    if (split > 0) {
      const edge = plain(CUTS[1])
      ctx.beginPath()
      ctx.rect(0, 0, edge - (GAP / 2) * split, 1080)
      ctx.rect(edge + (GAP / 2) * split, 0, 1920, 1080)
      ctx.clip()
    }
    const off = 1 - 0.86 * key
    strokePieces(allPieces, ends, [lerp(lerp(30, 13, back), 26, flat), lerp(lerp(26, 6, back), 5, flat), lerp(lerp(26, 5, back), 1.6, flat)], [1, off, off * lerp(1, 0.75, flat)])
    ctx.restore()
    faded(Math.min(prog(t, laid + 4.8, 0.6), 1 - split), () => {
      text('detours', plain(25_240_000), REF_Y - 150, { size: 30, weight: 650, color: C.soft, align: 'center' })
      text('reference', plain(25_240_000), REF_Y + 46, { size: 30, color: C.soft, align: 'center' })
      line([[plain(25_329_400), REF_Y + 18], [plain(25_329_400), REF_Y + 74]], C.soft, 3)
      text('one chromosome has extra DNA here', plain(25_329_400), REF_Y + 100, { size: 28, weight: 650, color: C.soft, align: 'center' })
    })
    // the skip over RHD is a link, with no piece of its own
    const landed = prog(t, laid + 1, 3)
    const strong = prog(t, from('note'), 0.6)
    const a = ends(jumpFrom)?.[1]
    const b = ends(jumpTo)?.[0]
    if (a && b) {
      faded(prog(t, begin + 4.6, 0.7) * (1 - 0.8 * key), () => {
        line(arch(0, 1, 0, 1, 60).map(([k, up]) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k) + up * 230 * landed - 13 * landed]), C.red, lerp(6, 10, strong))
      })
      faded(during(t, begin + 4.8, from('problem') + 0.3), () => {
        const [m] = ends(inRhd)
        text('RHD', m[0], m[1] - 40, { size: 34, weight: 700, color: GENE, align: 'center' })
        text('the skip over RHD', lerp(a[0], b[0], 0.42), lerp(a[1], b[1], 0.42) + 44, { size: 28, weight: 650, color: C.red, align: 'center' })
        text('extra DNA', 1690, 760, { size: 28, weight: 650, color: C.soft })
        text('in one chromosome', 1690, 796, { size: 22, color: C.soft })
      })
    }
    // a view of some part of it: which bytes would that be?
    faded(during(t, at('problem', 0.04), from('key') + 0.2, 0.6), () => {
      const stops = [[560, 500], [960, 400], [1440, 620]]
      const spot = mix(mix(stops[0], stops[1], prog(t, says('problem', 'region of the'), 1.3)), stops[2], prog(t, says('problem', 'left or right') - 1, 1.4))
      box(spot[0] - 190, spot[1] - 110, 380, 220, 18, { stroke: C.ink, width: 7 })
      faded(prog(t, says('problem', 'How can'), 0.5), () => text('?', spot[0], spot[1] + 190, { size: 110, weight: 700, align: 'center' }))
    })
    faded(during(t, says('problem', 'gigabytes'), from('key') + 0.2), () => {
      text('gigabytes', 1790, 130, { size: 80, weight: 700, align: 'right' })
      text('in the whole graph', 1788, 192, { size: 30, color: C.soft, align: 'right' })
    })
    // the reference's own way through, and where that puts its pieces on the ruler
    if (key > 0) {
      const way = alongRef.map(p => seen(p.a))
      const run = prog(t, says('key', 'also a route'), 3.8, k => k * k * (3 - 2 * k))
      faded(key, () => {
        if (run > 0 && run < 1) { const spot = along(way, run); dot(spot, C.ink, 21); dot(spot, '#fff', 13) }
        faded(prog(t, says('key', 'also a route'), 0.6), () => text('the reference route', way[0][0] + 10, way[0][1] + 62, { size: 32, weight: 650, color: C.soft }))
        for (let i = 0; i < 11; i++) {
          const p = alongRef[Math.round(((i + 0.5) / 11) * (alongRef.length - 1))]
          line(upTo([seen(p.a), [plain(p.ref), 128]], prog(t, says('key', 'already has') + i * 0.12, 0.9)), hue(p.ref), 4)
        }
      })
    }
    // the stretches beside the two tiles belong to others
    if (split > 0) {
      ctx.fillStyle = BG
      const [l, r] = [tileRect(0)[0], tileRect(1)[0] + tileRect(1)[2]]
      faded(0.85 * split, () => { ctx.fillRect(0, CARD.y, l - 1, CARD.h); ctx.fillRect(r + 1, CARD.y, 1920 - r, CARD.h) })
      for (const i of [0, 1]) {
        const [l, , w] = tileRect(i)
        faded(split, () => text(`tile ${i + 1}`, l + w / 2, CARD.y + 46, { size: 36, weight: 700, align: 'center' }))
        faded(during(t, says('tiles', 'about 65'), from('edge')), () => text('65 thousand letters', l + w / 2, CARD.y + CARD.h - 60, { size: 32, weight: 650, color: C.soft, align: 'center' }))
      }
    }
  })
  faded(during(t, begin + 0.5, begin + 2.8, 0.4), () => text('each block is a piece', 960, 330, { size: 38, weight: 650, color: C.soft, align: 'center' }))
  faded(during(t, says('whole', 'more than'), says('problem', 'But the')), () => {
    text(count(prog(t, says('whole', 'more than'), 1.8) * pieces.length), 130, 130, { size: 92, weight: 700 })
    text('pieces', 134, 196, { size: 32, color: C.soft })
  })
  // each tile's note of the skip
  asked(t, 'note', 'A skip that crosses a cut')
  for (const i of [0, 1]) {
    const k = prog(t, says('note', 'writes a note') + i * 0.5, 0.9, settle)
    faded(k * (1 - prog(t, from('routes') - 0.1, 0.5)), () => {
      const [l, , w] = tileRect(i)
      const [w1, y] = [450, lerp(600, 730, k)]
      box(l + w / 2 - w1 / 2, y, w1, 112, 14, { fill: '#fff', stroke: C.red, width: 4 })
      text('the skip over RHD', l + w / 2, y + 37, { size: 27, weight: 650, color: C.red, align: 'center' })
      text('starts in tile 1, ends in tile 2', l + w / 2, y + 77, { size: 27, align: 'center' })
    })
  }
}
// what a viewer may worry about, over the answer to it
function asked(t, id, words, till) {
  faded(during(t, from(id) - 0.1, till ?? to(id) + 1.4, 0.6), () => text(words, 130, 128, { size: 54, weight: 700 }))
}

// ---------------------------------------------------------------- a detour has a place too

function detour(t) {
  faded(during(t, from('detour') - 0.1, from('anchor') + 0.6, 0.7), () => {
    const [p, q] = [760, 1160]
    const y = 560
    text('for example', FULL[0], 128, { size: 34, color: C.soft })
    ribbon(...FULL, y, 40, ...WIDE)
    text('reference', FULL[0], y + 62, { size: 32, color: C.soft })
    const placed = prog(t, says('detour', 'has a position'), 0.9)
    const hump = arch(p, q, y - 26, 250, 60)
    line(upTo(hump, prog(t, at('detour', 0.05), 1.4)), '#aab6c2', 28)
    faded(placed, () => line(hump, hue(lerp(...WIDE, (960 - FULL[0]) / (FULL[1] - FULL[0]))), 28))
    for (const [px, when, words, align, off] of [[p, 'starts at', 'starts here', 'right', -24], [q, 'ends at', 'ends here', 'left', 24]]) {
      const k = prog(t, says('detour', when), 0.8)
      if (k <= 0) continue
      line(upTo([[px, y], [px, y + 170]], k), C.ink, 5)
      dot([px, y], C.ink, 16)
      faded(k, () => text(words, px + off, y + 160, { size: 40, weight: 650, align }))
    }
    faded(prog(t, says('detour', 'A detour'), 0.6), () => text('a detour', 960, y - 150, { size: 40, weight: 650, color: C.soft, align: 'center' }))
  })
}

// ---------------------------------------------------------------- what a cut does to a piece, and to a route

function edge(t) {
  asked(t, 'edge', 'A piece that crosses a cut')
  faded(during(t, from('edge') - 0.1, from('parts') + 0.1, 0.7), () => {
    const near = [25_296_560, 25_297_240]
    const x = scale(near, FULL)
    const y = 590
    const open = prog(t, says('edge', 'so the whole'), 1.2)
    const shift = bp => (bp < CUTS[1] ? -1 : 1) * 36 * open
    const seam = x(cut.last.end)
    faded(open, () => {
      card(60, 330, seam - 36 - 60 + 8, 520)
      card(seam + 36 - 8, 330, 1860 - seam - 28, 520)
      text('tile 1', (60 + seam) / 2, 800, { size: 34, weight: 650, color: C.soft, align: 'center' })
      text('tile 2', (seam + 1860) / 2, 800, { size: 34, weight: 650, color: C.soft, align: 'center' })
    })
    for (const p of ends0) {
      if (p.ref + p.bp < near[0] || p.ref > near[1]) continue
      const [a, b] = [Math.max(x(p.ref), FULL[0]) + shift(p.ref), Math.min(x(p.ref + p.bp), FULL[1]) + shift(p.ref)]
      const it = p.ref === cut.last.start
      ribbon(a + 1.5, Math.max(a + 3, b - 1.5), y, it ? 150 : 110, p.ref, p.ref + p.bp, { r: 10 })
      if (it) {
        const mark = prog(t, says('edge', 'keeps the piece') - 1.6, 0.6)
        faded(mark, () => {
          box(a, y - 78, b - a, 156, 14, { stroke: C.ink, width: 6 })
          text(`one piece, ${cut.last.end - cut.last.start} letters`, (a + b) / 2, y - 112, { size: 32, weight: 650, align: 'center' })
        })
      }
    }
    const down = prog(t, from('edge') + 0.5, 0.9)
    faded(1 - open, () => line([[x(CUTS[1]), 505], [x(CUTS[1]), lerp(505, 860, down)]], C.red, 6))
    faded(down * (1 - open), () => text('the cut', x(CUTS[1]) + 20, 840, { size: 30, weight: 650, color: C.red }))
  })
}

function routeParts(t) {
  asked(t, 'parts', 'A route that crosses a cut')
  faded(during(t, from('parts') - 0.1, from('note') + 0.1, 0.7), () => {
    const together = prog(t, says('parts', 'can join'), 1.4)
    const plain = scale(WIDE, FULL)
    const x = bp => plain(bp) + apart(bp, 1 - together)
    for (const i of [0, 1]) {
      const [l, y, w, h] = tileRect(i)
      card(l + (0.5 - i) * GAP * together, y - 62, w, h + 72)
      text(`tile ${i + 1}`, l + w / 2, y - 20, { size: 36, weight: 700, align: 'center' })
    }
    const across = cut.parts.filter(p => p.left[1] !== DEL[0])
    const who = across.map(p => p.name.split('#')[0])
    across.forEach((p, i) => {
      const y = 405 + i * 120 + new Set(who.slice(0, i + 1)).size * 60 - 60
      // one figure for a person, between the rows of their two chromosomes
      const own = who.filter(w => w === who[i]).length
      faded(prog(t, from('parts') + 0.4 + i * 0.2, 0.7), () => {
        if (who.indexOf(who[i]) === i) {
          person(120, y + (own - 1) * 60, C.route)
          text(who[i], 120, y + (own - 1) * 60 + 52, { size: 20, color: C.soft, align: 'center' })
        }
        const seam = plain(CUTS[1])
        const gap = (GAP / 2) * (1 - together)
        ribbon(x(p.left[0]), seam - gap, y, 70, p.left[0], p.left[1], { ends: [10, 10 * (1 - together)] })
        ribbon(seam + gap, x(p.right[1] - 200), y, 70, p.right[0], p.right[1], { ends: [10 * (1 - together), 10] })
        faded(prog(t, says('parts', 'splits the') + 0.6, 0.5), () => {
          text('part 1', seam - gap - 26, y + 1, { size: 38, weight: 700, align: 'right' })
          text('part 2', seam + gap + 26, y + 1, { size: 38, weight: 700 })
        })
      })
    })
  })
}

// ---------------------------------------------------------------- what the file leaves out

function leftOut(t) {
  asked(t, 'lost', 'What the tiles leave out', from('file') - 0.6)
  faded(during(t, from('lost') - 0.1, from('file') + 0.2, 0.7), () => {
    const shown = ['DNA letters', 'unknown letters', 'never touches'].map(k => prog(t, says('lost', k), 0.7, settle))
    const left = [130, 700, 1270]
    const words = [['the DNA letters', '(the tile has the length)'], ['DNA with', 'unknown letters'], ['DNA that never', 'touches the reference']]
    shown.forEach((k, i) => faded(k, () => {
      card(left[i], 250 + (1 - k) * 30, 520, 470)
      words[i].forEach((w, n) => text(w, left[i] + 260, 612 + n * 42, { size: 30, weight: 600, color: C.soft, align: 'center' }))
    }))
    faded(shown[0], () => {
      const gone = prog(t, says('lost', 'store only'), 1)
      ribbon(170, 610, 420, 110, cut.last.start, cut.last.end, { r: 16 })
      faded(clamp(1 - gone * 2), () => [...cut.letters].slice(0, 12).forEach((c, i) => text(c, 197 + i * 35, 420, { size: 36, weight: 700, align: 'center' })))
      faded(clamp(gone * 2 - 1), () => text(`${cut.last.end - cut.last.start} letters`, 390, 421, { size: 38, weight: 700, align: 'center' }))
    })
    faded(shown[1], () => {
      ribbon(740, 890, 420, 44, WIDE[0], WIDE[0] + 50_000, { ends: [22, 4] })
      ribbon(1030, 1180, 420, 44, WIDE[1] - 50_000, WIDE[1], { ends: [4, 22] })
      text('N N N N', 960, 421, { size: 30, weight: 700, color: '#8d9aa8', align: 'center' })
    })
    faded(shown[2], () => {
      ribbon(1320, 1740, 500, 34, ...WIDE)
      line(Array.from({ length: 61 }, (_, i) => [1390 + i * 4.7, 360 + 34 * Math.sin(i / 6 + t * 0.7)]), '#aab6c2', 20)
    })
    faded(prog(t, says('lost', 'less than'), 0.7), () => {
      line([[700, 758], [1790, 758]], C.pieceEdge, 4)
      text('less than 1 letter in 20,000', 1245, 832, { size: 66, weight: 700, align: 'center' })
    })
  })
}

// ---------------------------------------------------------------- a tile: detours once, and a list for each chromosome

const columns = [...new Set(file.decoded.walks.flatMap(w => w.choices))].sort((a, b) => a - b).slice(0, 13)

const places = columns.map(n => (file.decoded.routes[n].leave + file.decoded.routes[n].rejoin) / 2)
const START = [Math.min(...places) - 700, Math.max(...places) + 700]

function tile(t) {
  const alpha = during(t, from('routes') - 0.2, from('lost') + 0.2, 0.7)
  if (alpha <= 0) return
  const grow = prog(t, from('routes') - 0.2, 1)
  const [cx, cy, cw, ch] = mix(tileRect(0), [130, 60, 1660, 850], grow)
  faded(alpha, () => {
    card(cx, cy, cw, ch)
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(cx, cy, cw, ch, 18)
    ctx.clip()
    faded(clamp(grow * 2 - 1), () => {
      // the numbers stand side by side, and a line goes from each to where its detour is on the ruler
      const px = i => 430 + i * 101
      const row0 = 160
      const bar = scale(START, [380, 1700])
      ribbon(380, 1700, row0, 26, ...START)
      text('detours', 340, row0 - 46, { size: 28, weight: 650, align: 'right', color: C.ink })
      text('reference', 340, row0, { size: 28, color: C.soft, align: 'right' })
      text('start of tile 1', 340, row0 + 34, { size: 21, color: C.soft, align: 'right' })
      const numbered = says('routes', 'The route of')
      columns.forEach((n, i) => {
        const k = prog(t, from('routes') + 0.6 + i * 0.07, 0.6, settle)
        const color = hue(places[i])
        const on = bar(places[i])
        // a detour leaves the reference and comes back to it
        line(arch(on - 13, on + 13, row0 - 16, 38 * k, 24), color, 6)
        faded(prog(t, says('routes', 'gives the') + i * 0.05, 0.4), () => {
          line(curve([on, row0 + 15], [on, row0 + 46], [px(i), row0 + 32], [px(i), row0 + 68]), color, 3)
          chip(i + 1, px(i), row0 + 92, color)
        })
      })
      file.decoded.walks.forEach((w, row) => {
        const y = 366 + row * 80 + Math.floor(row / 2) * 26
        faded(prog(t, numbered - 0.2 + row * 0.08, 0.5), () => {
          if (row % 2 === 0) {
            person(216, y + 26, C.route)
            text(w.name.split('#')[0], 216, y + 76, { size: 20, color: C.soft, align: 'center' })
          }
        })
        const mine = columns.map((n, i) => [n, i]).filter(([n]) => w.choices.includes(n))
        const slide = prog(t, says('routes', 'a list of') + row * 0.07, 0.9)
        mine.forEach(([, i], packed) => {
          const k = prog(t, numbered + row * 0.1 + i * 0.02, 0.8)
          faded(k, () => chip(i + 1, lerp(px(i), px(packed), slide), lerp(row0 + 92, y, k), hue(places[i])))
        })
        const rest = w.choices.length - mine.length
        faded(prog(t, says('routes', 'a list of') + 1 + row * 0.07, 0.5), () => {
          const x = px(mine.length) - 42
          box(x, y - 22, 1706 - x, 44, 0, { fill: '#fff' })
          text(`and ${rest} more`, x + 6, y, { size: 26, color: C.soft })
          // three of them leave this tile by the skip, which has a row of its own and no number
          if (six[row].lacks) {
            faded(prog(t, to('routes') - 0.2 + row * 0.07, 0.5), () => {
              line([[x + 170, y], [x + 214, y]], C.red, 5)
              text('note: skips RHD', x + 232, y, { size: 26, weight: 650, color: C.red })
            })
          }
        })
        // each route is read back, and is the same
        const read = prog(t, says('check', 'turns each list') + row * 0.55, 0.9)
        if (read > 0) {
          faded(0.16 * Math.sin(Math.PI * read), () => box(370, y - 34, 1330 * read, 68, 12, { fill: C.ink }))
          line(upTo([[1628, y], [1642, y + 15], [1670, y - 17]], clamp(read * 3 - 2)), '#1c8f3a', 8)
        }
      })
    })
    ctx.restore()
  })
}
function chip(n, x, y, color) {
  box(x - 41, y - 23, 82, 46, 23, { fill: '#fff', stroke: color, width: 5 })
  text(String(n), x, y + 1, { size: 25, weight: 650, align: 'center' })
}

// ---------------------------------------------------------------- the file, and the bytes a browser reads from it

const starts = file.chroms.map((c, i) => (i ? file.chroms[i - 1].tableAt + file.chroms[i - 1].tableN : 0))
const parts = file.tiles
const LIT = [parts[0].at, parts.at(-1).at + parts.at(-1).n]
const STRIP = { l: 130, r: 1790, h: 120 }
const stripY = t => lerp(430, 190, prog(t, from('open') - 0.5, 1.1))
const TABLE = file.chroms.find(c => c.name === 'chr1')
const partColor = u => hue((u.start + u.end) / 2)

const SMALL = { x: 440, y: 560, w: 1040, h: 340 }
const BIG = { x: 130, y: 36, w: 1660, h: 890 }
const LOW = { x: 210, y: 30, w: 1500, h: 671 }
// JBrowse's picture of RHD is 1440 wide, and its ruler runs from 7 to 1433. That of chr1 is 960 wide, cut above the key
const inPicture = (win, [x, y]) => [win.x + (x / 1440) * win.w, win.y + (y / 1440) * win.w]
function browserAt(t) {
  const up = prog(t, from('open') - 0.2, 1, settle)
  const big = prog(t, from('rebuild') - 0.2, 1.3)
  const low = prog(t, from('far') - 0.2, 1.3)
  const pick = k => lerp(lerp(SMALL[k], BIG[k], big), LOW[k], low)
  const win = { x: pick('x'), y: pick('y') + (1 - up) * 420, w: pick('w'), h: pick('h') }
  return { win, big, low, up, edges: [inPicture(win, [7, 0])[0], inPicture(win, [1433, 0])[0]] }
}

function strip(t) {
  const [begin, end] = [from('file') - 0.1, from('rebuild') + 1]
  if (t < begin || t > end) return
  const k = prog(t, from('fetch') + 0.2, 2.1)
  const focus = (LIT[0] + LIT[1]) / 2
  const span = Math.exp(lerp(Math.log(file.bytes), Math.log((LIT[1] - LIT[0]) * 1.9), k))
  const { l, r, h } = STRIP
  const y = stripY(t)
  const homeX = l + (focus / file.bytes) * (r - l)
  const focusX = lerp(homeX, 960, prog(t, from('fetch') + 0.2, 1.3))
  const left = focus - ((focusX - l) / (r - l)) * span
  const x = b => l + ((b - left) / span) * (r - l)
  const grow = prog(t, begin + 0.9, 1.7)
  faded(1 - prog(t, from('rebuild') - 0.1, 0.7), () => {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(l, y, Math.max(1, (r - l) * grow), h, 16)
    ctx.clip()
    file.chroms.forEach((c, i) => {
      const [a, b] = [Math.max(x(starts[i]), l), Math.min(x(c.tableAt + c.tableN), r)]
      if (b <= a) return
      ctx.fillStyle = i % 2 ? '#c5cfda' : '#d9e0e8'
      ctx.fillRect(a, y, b - a, h)
      faded((1 - prog(t, from('fetch') + 0.2, 0.6)) * clamp((b - a - 24) / 8), () => text(c.name.slice(3), (a + b) / 2, y + h / 2, { size: 24, weight: 600, color: '#7b8896', align: 'center' }))
    })
    if (span < 4e7) {
      faded(clamp((4e7 - span) / 3e7), () => {
        for (const [, , , a0, n] of file.units) {
          const [a, b] = [x(a0), x(a0 + n)]
          if (b < l || a > r || b - a < 5) continue
          line([[b, y], [b, y + h]], '#fff', 3, { cap: 'butt' })
        }
      })
    }
    ctx.restore()
    faded(prog(t, begin + 1.4, 0.7) * (1 - prog(t, from('fetch') + 0.1, 0.5)), () => {
      text('one file on a web server', r - 316, y + h + 72, { size: 30, weight: 600, color: C.soft, align: 'right' })
      text(sizeText(grow * file.bytes), r, y + h + 64, { size: 84, weight: 700, align: 'right' })
    })
    // the two tiles arrive where they lie in it
    for (const i of [0, 1]) {
      const land = prog(t, begin + 0.1 + i * 0.12, 1.1)
      if (land < 1) {
        const rect = mix(tileRect(i), [homeX - 3, y, 6, h], land)
        ribbon(rect[0], rect[0] + rect[2], rect[1] + rect[3] / 2, rect[3], CUTS[i], CUTS[i + 1], { r: lerp(18, 3, land), alpha: prog(t, begin, 0.4) })
      }
    }
  })
}

// what has been fetched, in turn. A thing goes up to ask, and the bytes come down
const [idx, head, table, body] = file.requests
const ASKS = [
  { ask: says('open', 'loads an index'), name: 'index', n: idx.n, more: head.n },
  { ask: says('open', 'a table for'), name: 'chromosome 1’s table', n: table.n },
]
const FETCHED = says('fetch', 'The two tiles')

function reading(t) {
  const { l, h } = STRIP
  const y = stripY(t)
  const { win, up } = browserAt(t)
  if (t < from('open') - 0.2) return
  const x = b => l + (b / file.bytes) * (STRIP.r - l)
  const homeX = x((LIT[0] + LIT[1]) / 2)
  const out = 1 - prog(t, from('fetch') + 0.1, 0.6)
  const tableX = x(TABLE.tableAt)
  faded(out, () => {
    // the index is a small file of its own, above the start of the large one
    faded(up * (1 - prog(t, from('fetch') + 0.1, 0.5)), () => {
      box(l, 66, 176, 78, 14, { fill: '#fff', stroke: C.pieceEdge, width: 3 })
      text('index', l + 88, 106, { size: 28, weight: 650, align: 'center' })
      const lit = prog(t, ASKS[1].ask + 0.3, 0.4)
      faded(lit, () => box(tableX - 5, y - 8, 10, h + 16, 4, { fill: C.lit, stroke: C.litEdge, width: 3 }))
    })
    ASKS.forEach(({ ask, name }, i) => {
      const source = i ? [tableX, y + h / 2] : [l + 88, 106]
      const slot = [win.x + 190 + i * 330, win.y + 262]
      const asked = prog(t, ask - 0.5, 0.8)
      const landed = prog(t, ask + 0.45, 1)
      const path = curve(slot, [slot[0], slot[1] - 260], [source[0], source[1] + 240], source)
      if (asked > 0 && asked < 1) dot(along(path, asked), C.ink)
      if (landed > 0) {
        const [px, py] = along([...path].reverse(), landed)
        const w = lerp(16, 300, landed)
        const hh = lerp(40, 92, landed)
        box(px - w / 2, py - hh / 2, w, hh, 14, { fill: C.lit, stroke: C.litEdge, width: 3 })
        faded(clamp(landed * 3 - 2), () => {
          text(name, px, py + 2, { size: i ? 25 : 28, weight: 650, align: 'center' })
        })
      }
    })
    // the table says where the tiles are
    const found = prog(t, says('open', 'where each'), 0.9)
    if (found > 0) {
      faded(1 - prog(t, from('fetch') + 0.1, 0.5), () => {
        const way = curve([tableX, y + h + 14], [tableX, y + h + 96], [homeX, y + h + 96], [homeX, y + h + 16])
        line(upTo(way, found), C.litEdge, 5)
        if (found >= 1) dot([homeX, y + h + 16], C.litEdge, 9)
      })
    }
  })
}
function dot([x, y], color, r = 13) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 7)
  ctx.fillStyle = color
  ctx.fill()
}

// the two tiles, lit in the strip, come down into the browser at their place on its ruler
const rowsPicture = (() => {
  const off = new OffscreenCanvas(1660, drawing.rows.length * 2)
  const c = off.getContext('2d')
  const x = scale(WINDOW, [0, off.width])
  const fill = c.createLinearGradient(0, 0, off.width, 0)
  for (let i = 0; i <= 20; i++) fill.addColorStop(i / 20, hue(lerp(...WINDOW, i / 20)))
  c.fillStyle = fill
  c.fillRect(0, 0, off.width, off.height)
  const rows = [...drawing.rows].sort((a, b) => a.lacks - b.lacks)
  rows.forEach((r, i) => {
    if (r.lacks) c.clearRect(x(DEL[0]), i * 2, x(DEL[1]) - x(DEL[0]), 2)
    c.fillStyle = 'rgba(255,255,255,.6)'
    for (const m of r.marks) if (!(r.lacks && m > DEL[0] && m < DEL[1])) c.fillRect(x(m), i * 2, 2, 2)
  })
  return off
})()
const lacking = drawing.rows.filter(r => r.lacks).length
const GRAPH_Y = 413 // where JBrowse's picture has its graph, and RHD's skip
const ARC = [[331, 405], [348, 387], [376, 365.5], [404, 344.5], [432, 326], [460, 309.5], [488, 295], [516, 283.5], [544, 274], [572, 266.5], [600, 261], [628, 258], [661, 257], [695, 258], [723, 261], [751, 266.5], [779, 274], [807, 283.5], [835, 295], [863, 309.5], [891, 326], [919, 344.5], [947, 365.5], [975, 387], [992, 405]]

function browser(t) {
  if (t < from('open') - 0.2 || t > from('rows') + 0.4) return
  const { win, big, low, up, edges } = browserAt(t)
  const view = farView(t)
  const x = scale(view, edges)
  const u = win.w / 1440 // a pixel of JBrowse's picture
  faded(up * (1 - prog(t, from('rows') - 0.4, 0.7)), () => {
    card(win.x, win.y, win.w, win.h)
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(win.x, win.y, win.w, win.h, 18)
    ctx.clip()
    const bar = lerp(46, 58, big)
    ctx.fillStyle = '#e9edf1'
    ctx.fillRect(win.x, win.y, win.w, bar)
    for (const i of [0, 1, 2]) dot([win.x + 30 + i * 26, win.y + bar / 2], '#c3ccd6', 8)
    const ribbonY = lerp(lerp(win.y + 134, win.y + 203 * u, big), win.y + (203 / 960) * win.w, low)
    faded(clamp(big * 2 - 1) * (1 - low), () => {
      box(win.x + win.w / 2 - 230, win.y + bar + 20, 460, 46, 23, { stroke: C.pieceEdge, width: 2.5 })
      text('chr1:25,255,000-25,345,000', win.x + win.w / 2, win.y + bar + 44, { size: 24, color: C.soft, align: 'center' })
    })
    ruler(view, edges, ribbonY - 48, { name: false })
    ribbon(edges[0], edges[1], ribbonY, lerp(16, 14, big), ...view, { r: 4, ramp: farRamp(t) })
    faded(1 - prog(t, from('fetch') + 2.2, 0.5), () => gene(x, ribbonY + 34, { size: 24 }))

    const area = { y: ribbonY + 26, h: win.y + win.h - ribbonY - 44 }
    // the tiles land, then open into a row for each chromosome
    const open = prog(t, from('rebuild') + 0.5, 2.4, k => k)
    const down = prog(t, from('fold') + 0.1, 1.1)
    const graphY = win.y + GRAPH_Y * u
    parts.filter(p => p.kind === 'tile').forEach((p, i) => {
      const land = prog(t, FETCHED + 1.35 + i * 0.25, 0.4)
      const [a, b] = [Math.max(x(p.start), edges[0]), Math.min(x(p.end), edges[1])]
      faded(land * (1 - prog(t, from('rebuild') + 0.3, 0.5)), () => ribbon(a + 2, b - 2, area.y + area.h / 2, area.h, Math.max(p.start, WINDOW[0]), Math.min(p.end, WINDOW[1]), { r: 10 }))
      if (open <= 0 || t > from('fold') + 1.4) return
      const [ry, rh] = [lerp(area.y, graphY - 9, down), lerp(area.h, 18, down)]
      const share = v => ((v - edges[0]) / (edges[1] - edges[0])) * rowsPicture.width
      faded(prog(t, from('rebuild') + 0.3, 0.5) * (1 - prog(t, from('fold') + 1, 0.4)), () => {
        ctx.save()
        ctx.beginPath()
        ctx.rect(a, ry, b - a, rh * open)
        ctx.clip()
        ctx.drawImage(rowsPicture, share(a), 0, share(b) - share(a), rowsPicture.height, a, ry, b - a, rh)
        ctx.restore()
      })
    })
    faded(during(t, from('rebuild') + 2.6, from('fold') + 0.3, 0.5), () => {
      const share = lacking / drawing.rows.length
      const mid = (x(DEL[0]) + x(DEL[1])) / 2
      text(`${lacking} chromosomes skip RHD`, mid, area.y + area.h * (1 - share / 2), { size: 38, weight: 700, color: C.red, align: 'center' })
      const y = area.y + area.h * (1 - share) * 0.5
      box(mid - 262, y - 38, 524, 76, 38, { fill: '#fff' })
      text('a row for each chromosome', mid, y, { size: 32, weight: 650, align: 'center' })
    })
    if (t > from('fold') + 0.7 && t < from('jbrowse') + 1.6) folding(t, x, graphY, win)

    // JBrowse itself, drawn over what the film drew
    faded(prog(t, from('jbrowse') + 0.35, 0.6) * (1 - prog(t, from('far') + 0.4, 0.9)), () => {
      // the camera goes in to the graph
      const near = prog(t, at('jbrowse', 0.16), 1.6) * (1 - low)
      const zoom = lerp(1, 1440 / 1010, near)
      ctx.translate(win.x, win.y)
      ctx.scale(zoom, zoom)
      ctx.translate(-win.x - 180 * u * near, -win.y - 170 * u * near)
      ctx.drawImage(rhdShot, win.x, win.y, win.w, (win.w * rhdShot.height) / rhdShot.width)
      // its key goes out of the picture
      faded(clamp(near * 2), () => { ctx.fillStyle = '#fff'; ctx.fillRect(win.x + 6 * u, win.y + 668 * u, 1428 * u, 95 * u) })
      const swept = prog(t, says('jbrowse', 'The arc'), 1.2)
      const over = ARC.map(p => inPicture(win, p))
      if (swept > 0) {
        ctx.beginPath()
        ctx.rect(win.x, win.y, 638 * u, win.h)
        ctx.rect(win.x + 686 * u, win.y, win.w, win.h)
        ctx.clip()
        line(upTo(over, swept), C.red, 6)
      }
    })
    // the picture says "hap."
    faded(prog(t, says('jbrowse', 'The arc'), 0.6) * (1 - prog(t, from('far') - 0.3, 0.4)), () => {
      text('hap. is haplotype: one of a', win.x + 50, win.y + win.h - 92, { size: 28, color: C.soft })
      text('person’s two copies of a chromosome', win.x + 50, win.y + win.h - 54, { size: 28, color: C.soft })
    })
    // the picture has RHD again, on the largest loop
    faded(prog(t, says('jbrowse', 'and color'), 0.6) * (1 - prog(t, from('far') - 0.3, 0.4)), () => {
      text('extra DNA', win.x + 1262, win.y + 610, { size: 28, weight: 650, color: C.soft })
      text('in one chromosome,', win.x + 1262, win.y + 648, { size: 28, color: C.soft })
      text('with a second RHD', win.x + 1262, win.y + 686, { size: 28, color: C.soft })
    })
    faded(prog(t, from('far') + 0.9, 0.6), () => {
      const y = win.y + (340 / 960) * win.w
      ctx.fillStyle = '#fff'
      ctx.fillRect(win.x, ribbonY + 14, win.w, win.h)
      ribbon(edges[0], edges[1], y, 26, ...view, { r: 5, ramp: farRamp(t) })
      const wide = view[1] - view[0]
      const mark = clamp((x(DEL[1]) - x(DEL[0])) / 2, 0, 700)
      line(arch(x(DEL[0]) - 3, x(DEL[1]) + 3, y - 14, clamp(mark * 0.35, 26, 104)), C.red, 5)
      text('RHD', x((DEL[0] + DEL[1]) / 2), y - clamp(mark * 0.35, 26, 104) - 34, { size: 28, weight: 700, color: GENE, align: 'center' })
      faded(wide > 2.4e8 ? prog(t, from('far') + 4.6, 0.5) : 0, () => ctx.drawImage(chr1Shot, win.x, win.y, win.w, (win.w * chr1Shot.height) / chr1Shot.width))
    })
    ctx.restore()
  })
  reading(t)
  falling(t, x, win)
  tally(t)
  secondFile(t)
}
// zooming out from RHD to the whole chromosome, by a steady factor
function farK(t) { return prog(t, from('far') + 1.3, 3.2) }
function farView(t) {
  const k = farK(t)
  if (k <= 0) return WINDOW
  const [w0, w1] = [WINDOW[1] - WINDOW[0], CHR1[1]]
  const w = Math.exp(lerp(Math.log(w0), Math.log(w1), k))
  const a = lerp(WINDOW[0], 0, (w - w0) / (w1 - w0))
  return [a, a + w]
}
function farRamp(t) {
  const k = farK(t)
  if (k <= 0) return RAMP
  const v = farView(t)
  // the ramp reaches three views wide near RHD and one view wide at the end, as JBrowse has it
  const pad = (v[1] - v[0]) * (1 - k)
  return [Math.max(0, v[0] - pad), Math.min(CHR1[1], v[1] + pad)]
}

function falling(t, x, win) {
  const lit = prog(t, from('fetch') + 1.9, 0.4)
  if (lit <= 0 || t > from('rebuild') + 0.3) return
  const { l, r, h } = STRIP
  const y = stripY(t)
  const span = (LIT[1] - LIT[0]) * 1.9
  const sx = b => 960 + ((b - (LIT[0] + LIT[1]) / 2) / span) * (r - l)
  const area = { y: win.y + 160, h: win.h - 178 }
  parts.forEach((p, i) => {
    const isTile = p.kind === 'tile'
    const k = prog(t, FETCHED + 0.55 + Math.floor(i / 2) * 0.25, 1.15)
    if (k >= 1) return
    const home = [sx(p.at), y - 8, sx(p.at + p.n) - sx(p.at), h + 16]
    const [a, b] = [Math.max(x(p.start), 0), Math.min(x(p.end), 1920)]
    const there = isTile ? [clamp(a, win.x + 6, 2000) + 2, area.y, Math.min(b, win.x + win.w - 6) - clamp(a, win.x + 6, 2000) - 4, area.h] : [x(DEL[i > 1 ? 1 : 0]) - 5, area.y, 10, area.h]
    const [bx, by, bw, bh] = mix(home, there, k)
    faded(lit * (isTile ? 1 : 1 - prog(t, FETCHED + 1.3, 0.4)), () => {
      if (isTile) ribbon(bx, bx + bw, by + bh / 2, bh, lerp(p.start, Math.max(p.start, WINDOW[0]), k), lerp(p.end, Math.min(p.end, WINDOW[1]), k), { r: 10 })
      else box(bx, by, bw, bh, 4, { fill: C.red })
      faded((1 - prog(t, FETCHED + 0.4, 0.4)), () => text(isTile ? `tile ${i ? 2 : 1}` : 'note', home[0] + home[2] / 2, y + h + 44, { size: 30, weight: 650, color: isTile ? C.ink : C.red, align: 'center' }))
    })
  })
}
// how much has come so far, beside the whole
function tally(t) {
  const got = ASKS.reduce((sum, { ask, n, more = 0 }) => sum + (n + more) * prog(t, ask + 0.6, 0.8), 0) + body.n * prog(t, FETCHED + 0.8, 1.1)
  faded(Math.min(prog(t, ASKS[0].ask + 0.6, 0.5), 1 - prog(t, from('rebuild') - 0.2, 0.5)), () => {
    text(`${Math.round(got / 1e3)} KB`, 1790, 640, { size: 76, weight: 700, align: 'right' })
    text('loaded so far', 1790, 700, { size: 28, color: C.soft, align: 'right' })
  })
  faded(during(t, says('fetch', '51 kilo'), from('rebuild') - 0.1, 0.5), () => {
    text(`${Math.round(body.n / 1e3)} KB`, 130, 640, { size: 76, weight: 700 })
    text('tile 1 and tile 2', 134, 700, { size: 28, color: C.soft })
  })
}
// what a whole chromosome costs, from the file of routes without their small changes
function secondFile(t) {
  faded(Math.min(prog(t, says('far', 'one and a half'), 0.7), 1 - prog(t, from('rows') - 0.4, 0.6)), () => {
    text(`${(paths.requests.at(-1).n / 1e6).toFixed(1)} MB`, 1710, 820, { size: 104, weight: 700, align: 'right' })
    text('chromosome 1, for 231 people', 1370, 832, { size: 34, weight: 600, color: C.soft, align: 'right' })
  })
  faded(during(t, from('far') + 5, from('rows') - 0.2), () => text('At this zoom level, JBrowse draws only differences of 2.9 million letters or more.', 210, 740, { size: 26, color: C.soft }))
}

// ---------------------------------------------------------------- every route back, folded

const large = drawing.events.filter(e => e.start !== DEL[0])
function folding(t, x, y, win) {
  const begin = from('fold') + 0.7
  const start = says('fold', 'At this zoom')
  // the fold's threshold climbs from under one letter, where every tick stands, to where JBrowse has it at this width
  const threshold = Math.exp(lerp(Math.log(0.6), Math.log(drawing.foldBp), prog(t, start, 2.6)))
  const done = prog(t, start + 2.6, 0.4)
  const morph = prog(t, from('jbrowse') - 0.5, 1)
  faded(prog(t, begin, 0.6) * (1 - prog(t, from('jbrowse') + 0.5, 0.4)), () => {
    strokePieces(allPieces, p => {
      if (p.ref < 0 && (done >= 1 || p.bp <= threshold * 0.7)) return undefined
      if (p.ref < 0 && (p.mid < WINDOW[0] || p.mid > WINDOW[1])) return undefined
      return onRuler(p, x, y, p.ref < 0 && p.bp < drawing.foldBp ? clamp((threshold / p.bp - 0.7) / 0.6) : done)
    }, [18, 6, 2.4], [1, 1, 1])
    faded(done, () => {
      const turned = large.find(e => e.kind === 'inversion')
      line([[x(turned.start), y - 34], [win.x + win.w - 14, y - 34]], TURNED, 6)
      line([[x(turned.start) + 16, y - 46], [x(turned.start), y - 34], [x(turned.start) + 16, y - 22]], TURNED, 6)
      for (const e of large.filter(e => e !== turned)) {
        const cx = x((e.start + e.end) / 2)
        const r = (9 + 19 * Math.log2(e.own / 400)) * settle(done)
        line(Array.from({ length: 41 }, (_, i) => { const w = (i / 40) * Math.PI * 2; return [cx + r * 0.62 * Math.sin(w), y + 9 + r - r * Math.cos(w)] }), C.soft, 5)
      }
      faded((1 - morph) * prog(t, start + 2.7, 0.5), () => {
        text('turned around', win.x + win.w - 16, y - 66, { size: 26, weight: 650, color: TURNED, align: 'right' })
        text('extra DNA', x(25_329_400) - 110, y + 190, { size: 26, weight: 650, color: C.soft, align: 'right' })
        text('skips RHD', x((DEL[0] + DEL[1]) / 2), y - 182, { size: 26, weight: 650, color: C.red, align: 'center' })
      })
    })
    const [a, m, b] = [ARC[0], ARC[ARC.length >> 1], ARC.at(-1)].map(p => inPicture(win, p))
    const [p, q] = [lerp(x(DEL[0]), a[0], morph), lerp(x(DEL[1]), b[0], morph)]
    line(arch(p, q, y - 9, lerp(210, a[1] - m[1], morph), 60), C.red, 8)
    faded(prog(t, begin + 0.5, 0.6) * (1 - morph), () => {
      const size = threshold > drawing.foldBp * 0.94 ? drawing.foldBp : Math.max(1, Math.round(threshold))
      text(count(size === drawing.foldBp ? drawing.events.length : drawing.sites.filter(([a, b, own]) => Math.max(b - a, own) >= size).length), win.x + 40, win.y + win.h - 118, { size: 92, weight: 700 })
      text(size > 1 ? `differences of ${size} letters or more` : 'differences', win.x + 44, win.y + win.h - 50, { size: 32, color: C.soft })
    })
  })
}

// ---------------------------------------------------------------- the live page at RHD, down to its rows

// where the page's picture, 740 wide, has its rows: all of them, then the three that differ
const PAGE = { x: 16, y: 914, w: 708, h: 145 }
const PAGE_ROWS = [[954, 987], [988, 1022], [1023, 1057]]
function rows(t) {
  faded(during(t, from('rows') - 0.4, from('end') + 0.1, 0.7), () => {
    const zoom = 1660 / PAGE.w
    const [x, y, h] = [130, 370 + 30 * (1 - prog(t, from('rows') - 0.4, 1, settle)), PAGE.h * zoom]
    text('RHD on the JBrowse pangenome page', x, 230, { size: 54, weight: 700 })
    text('genomes.jbrowse.org/pangenomes', x, 292, { size: 30, color: C.soft })
    text('haplotype: one of a person’s two copies of a chromosome', x, y + h + 62, { size: 30, color: C.soft })
    card(x - 14, y - 14, 1688, h + 28)
    const k = pageShot.width / 740
    ctx.drawImage(pageShot, PAGE.x * k, PAGE.y * k, PAGE.w * k, PAGE.h * k, x, y, 1660, h)
    const told = ['In the second row', 'In the third row', 'In the last row'].map(k => says('rows', k))
    PAGE_ROWS.forEach(([a, b], i) => {
      const on = Math.min(prog(t, told[i], 0.35), 1 - prog(t, told[i + 1] ?? to('rows') + 0.4, 0.35))
      faded(on, () => box(x - 6, y + (a - PAGE.y) * zoom, 1672, (b - a) * zoom, 8, { stroke: C.red, width: 5 }))
    })
  })
}

function ending(t) {
  const begin = from('end') + 0.1
  faded(prog(t, begin, 0.8), () => {
    const k = prog(t, begin + 0.2, 1.6)
    ribbon(960 - 560 * k, 960 + 560 * k, 420, 14, ...CHR1, { ramp: CHR1 })
    text('genomes.jbrowse.org/pangenomes', 960, 520, { size: 52, weight: 700, align: 'center' })
    text('github.com/GMOD/gfa-to-tabix', 960, 592, { size: 34, color: C.soft, align: 'center' })
    faded(prog(t, begin + 1.2, 0.8), () => text('Genomes: Human Pangenome Reference Consortium, release 2', 960, 700, { size: 26, color: C.soft, align: 'center' }))
  })
}

play(timing, [opening, wholeGraph, detour, people, header, edge, routeParts, tile, leftOut, strip, browser, rows, ending, title, captioner(timing)], BG, loadLive)

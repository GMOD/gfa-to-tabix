// The film. Shapes, counts and byte ranges come from data/*.json, which trace-*.mjs write by running
// the released tools on the hosted files; this file says only when and how they move.
//
// Color is position on chromosome 1 in every scene, on the ramp JBrowse uses for the same view.
import {
  C, arch, arrow, box, clamp, count, ctx, curve, during, faded, lerp, line, prog, rainbow, settle,
  smooth, text, upTo,
} from './kit.js'

const load = name => fetch(`data/${name}.json`).then(r => r.json())
const [file, drawing, cut, genes, timing] = await Promise.all(
  ['file', 'drawing', 'cut', 'genes', 'timing'].map(load),
)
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
const jbrowseShot = await shot('rhd-jbrowse')
const threadShot = await shot('rhd-threads')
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

const BG = '#f4f6f8'
const WINDOW = [25_255_000, 25_345_000]
const WIDE = [25_222_000, 25_372_000]
const DEL = [25_265_418, 25_335_744]
const RAMP = [25_161_000, 25_439_000]
const CUTS = [25_231_360, 25_296_896, 25_362_432]
const hue = (bp, alpha = 1, ramp = RAMP) => rainbow((bp - ramp[0]) / (ramp[1] - ramp[0]), alpha)
const RHD = genes.find(g => g.name === 'RHD')
const GENE = '#8a5d00'
// DNA that is not on the reference has no position there, so it has no color of the ramp. JBrowse draws it dark grey too
const OFF = '#56616d'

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
  faded(Number(name), () => {
    text('chr1', edges[0] - 26, y + 53, { size: 28, weight: 650, align: 'right' })
    text('GRCh38', edges[0] - 26, y + 84, { size: 20, color: C.soft, align: 'right' })
  })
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
  const early = 1 - prog(t, from('whole') - 0.3, 0.8)
  const late = Math.min(during(t, says('key', 'has a position') - 1.6, from('parts') + 0.1, 0.7), 1 - during(t, from('detour') - 0.3, from('anchor') + 0.6, 0.7), 1 - during(t, from('turn') - 0.3, from('limit') + 0.6, 0.7))
  if (t < from('reference') - 1.2 || (early <= 0 && late <= 0)) return
  const edges = early > 0 ? NARROW : FULL
  const view = early > 0 ? WINDOW : WIDE
  const x = scale(view, edges)
  const up = prog(t, from('people') - 0.5, 1.2)
  // it waits under the title until the title has gone
  const y = early > 0 ? lerp(lerp(590, 500, prog(t, from('reference') - 0.7, 0.9)), 112, up) : 112
  const drawn = prog(t, from('reference') - 0.6, 2.4)
  faded(Math.max(early, late), () => {
    ruler(view, edges, y - 52, { drawn: early > 0 ? drawn : 1, name: early > 0 ? prog(t, from('reference') - 0.1, 0.4) : 0 })
    // it grows out of the line under the title
    const open = early > 0 ? prog(t, from('reference') - 1, 1.4) : 1
    const [p, q] = [lerp(710, edges[0], open), lerp(1210, edges[1], open)]
    ribbon(p, q, y, early > 0 ? lerp(8, lerp(58, 26, up), open) : 26, ...view)
    if (early <= 0) gene(x, y + 44)
  })
}

function title(t) {
  faded(during(t, 0.1, from('reference') - 0.7, 0.5), () => {
    const k = prog(t, 0.1, 0.9, settle)
    text('How gfa-to-tabix works', 960, lerp(500, 472, k), { size: 104, weight: 700, align: 'center' })
  })
  if (t < from('reference') - 1) {
    const k = prog(t, 0.6, 1.3)
    ribbon(960 - 250 * k, 960 + 250 * k, 590, 8, ...WINDOW)
  }
}

// ---------------------------------------------------------------- six haplotypes, then the graph of them

const six = file.decoded.walks.map(w => drawing.rows.find(r => r.name === w.name))
const rowY = i => 286 + i * 78 + Math.floor(i / 2) * 58
const MID = 590
// the routes that skip lie above those that do not, so none cross
const laneOf = six.map((r, i) => (r.lacks ? 0 : 3) + six.slice(0, i).filter(o => o.lacks === r.lacks).length)
const laneY = lane => MID - 45 + lane * 18
// the top one turns up first and has the widest arch, so none cross
const nudgeOf = i => (2 - laneOf[i]) * 11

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
      const [y, nudge] = [laneY(laneOf[i]), nudgeOf(i)]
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
        const nudge = nudgeOf(i)
        if (row.lacks) {
          line([[x0, y], [x1 - 6 - nudge, y], [x1 - 6 - nudge, MID - 66]], '#fff', 7)
          line([[x2 + 6 + nudge, MID - 66], [x2 + 6 + nudge, y], [x3, y]], '#fff', 7)
          const over = arch(x1 - 6 - nudge, x2 + 6 + nudge, MID - 66, 206 - laneOf[i] * 26, 60)
          line(over, C.red, 7) // red from the start, since grey is for DNA off the reference
        } else {
          line([[x0, y], [x3, y]], '#fff', 7)
        }
      })
      // the word is put on the first person's two copies as it is said
      if (i < 2) faded(during(t, says('people', 'each copy') + 0.2 + i * 0.3, from('graph') + 0.6, 0.5), () =>
        text(`haplotype ${i + 1}`, (x0 + x3) / 2, rowY(i) + 1, { size: 28, weight: 700, align: 'center' }))
      if (i % 2) return
      faded(on * (1 - join), () => {
        person(196, rowY(i) + 25, C.route)
        text(row.name.split('#')[0], 196, rowY(i) + 75, { size: 21, color: C.soft, align: 'center' })
      })
    })
    faded(during(t, says('graph', 'share a piece') + 2.4, from('route') + 0.4, 0.5), () => {
      ;[[x0, x1], [x1, x2], [x2, x3]].forEach(([p, q], i) => text(i === 1 ? 'piece, or node' : 'piece', (p + q) / 2, MID + 104, { size: 30, weight: 650, color: C.soft, align: 'center' }))
    })
    // a haplotype runs through it: first one that takes every piece, then one that skips
    const runs = [[six.findIndex(r => !r.lacks), from('route') + 0.5, 3.6, C.ink], [six.findIndex(r => r.lacks), from('skip') + 0.6, 4.4, C.red]]
    for (const [i, start, long, color] of runs) {
      const run = prog(t, start, long, k => k * k * (3 - 2 * k))
      if (run <= 0 || run >= 1) continue
      const [px, py] = along(way(i), run)
      dot([px, py], color, 21)
      dot([px, py], '#fff', 13)
    }
    faded(during(t, from('route') + 0.6, from('skip') + 0.4, 0.5), () => text('each line is the route, or walk, of one haplotype', (x1 + x2) / 2, MID + 104, { size: 34, weight: 650, align: 'center' }))
    faded(prog(t, says('skip', 'call that a skip'), 0.6) * (1 - prog(t, from('rhd') - 0.2, 0.4)), () => text('a skip', (x1 + x2) / 2, MID - 304, { size: 44, weight: 700, color: C.red, align: 'center' }))
    faded(prog(t, from('rhd') + 0.25, 0.5), () => text('3 of the 6 routes skip RHD', (x1 + x2) / 2, MID - 304, { size: 44, weight: 700, color: C.red, align: 'center' }))
    faded(prog(t, says('rhd', 'a gene called'), 0.6), () => gene(x, MID + 112, { drawn: prog(t, says('rhd', 'a gene called'), 1.4), size: 34 }))
    faded(prog(t, says('rhd', 'a gene called') + 1.4, 0.5), () => text('bars are exons', x(RHD.end) + 20, MID + 112, { size: 24, color: GENE }))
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
  // the reference goes on top, or the many short pieces beside it would be specks on its line
  for (const kind of [2, 1, 0]) groups[kind].forEach((list, i) => {
    if (!list.length) return
    ctx.beginPath()
    for (const p of list) {
      const e = ends(p)
      if (!e) continue
      ctx.moveTo(e[0][0], e[0][1])
      ctx.lineTo(e[1][0] + (kind ? 0.01 : 0.7), e[1][1])
    }
    ctx.strokeStyle = kind ? OFF : hue(lerp(...WIDE, (i + 0.5) / BINS))
    ctx.lineWidth = widths[kind]
    ctx.lineCap = kind === 1 ? 'round' : 'butt'
    faded(alphas[kind], () => ctx.stroke())
  })
}
const REF_Y = 640
const jumpFrom = pieces.find(p => p.ref >= 0 && p.ref + p.bp === DEL[0])
const jumpTo = pieces.find(p => p.ref === DEL[1])
const inRhd = pieces.find(p => p.ref > 25_300_000)
const CLOSE = 150
const closeUp = pieces.find(p => p.ref > 25_303_000).a

const REF_TOP = 13 // half the height of the reference's bar
function onRuler(p, x, y) {
  if (p.ref >= 0) return [[x(p.ref), y], [x(p.ref + p.bp), y]]
  const px = x(p.mid)
  // a letter or two is a nub on the reference. A longer piece comes down to it, and its detour's arc takes over
  if (p.bp <= TINY) return [[px, y - REF_TOP], [px, y - REF_TOP - 9]]
  return [[px - 2, y - REF_TOP], [px + 2, y - REF_TOP]]
}
// the detours of more than two letters, each an arc that leaves the reference and comes back to it, as the film has just
// shown one. Taller is longer. At this scale nearly all would be narrower than a pixel, so the widths follow the heights
const detours = (() => {
  const places = new Map()
  for (const [, , , , bp, ref, s, e] of drawing.pieces) {
    if (ref >= 0) continue
    const at = places.get(`${s} ${e}`) ?? { mid: (s + e) / 2, bp: 0 }
    at.bp += bp
    places.set(`${s} ${e}`, at)
  }
  return [...places.values()].filter(d => d.bp > TINY).map(d => ({ ...d, h: 9 + 0.55 * Math.log2(d.bp) ** 2 })).sort((a, b) => b.h - a.h)
})()
function detourArcs(x, grown) {
  for (const { mid, h } of detours) {
    const k = grown(mid)
    if (k <= 0) continue
    const half = (5 + h * 0.3) * lerp(0.5, 1, k)
    line(arch(x(mid) - half, x(mid) + half, REF_Y - REF_TOP, h * k, 24), OFF, h > 60 ? 6 : 3.5)
  }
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

const alone = t => prog(t, says('note', 'only one of'), 0.8)
function wholeGraph(t) {
  const [begin, end] = [from('whole') - 0.3, from('open') + 0.5]
  if (t < begin || t > end) return
  // away while a detour and the parts of a route are looked at alone
  const shown = Math.min(prog(t, begin, 0.9), 1 - prog(t, end - 0.6, 0.6), 1 - during(t, from('detour') - 0.2, from('anchor') + 0.5, 0.7), 1 - during(t, from('turn') - 0.3, from('limit') + 0.5, 0.7), 1 - during(t, from('parts') - 0.3, from('note') + 0.4, 0.7))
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
    const down = bp => laid + 2.6 * clamp((bp - WIDE[0]) / (WIDE[1] - WIDE[0])) // when what stands there starts to come down
    const ends = p => {
      const k = settled ? 1 : prog(t, down(p.mid), 2.5)
      if (k >= 1) return p.ref < 0 && p.bp > TINY ? undefined : onRuler(p, x, REF_Y)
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
    detourArcs(x, mid => (settled ? 1 : prog(t, down(mid) + 2.3, 0.8)))
    ctx.restore()
    faded(Math.min(prog(t, laid + 4.8, 0.6), 1 - split), () => {
      text('detours', plain(25_240_000), REF_Y - 92, { size: 30, weight: 650, color: C.soft, align: 'center' })
      text('extra DNA', plain(25_335_200), REF_Y - 158, { size: 28, weight: 650, color: C.soft })
      text('71 thousand letters,', plain(25_335_200), REF_Y - 124, { size: 22, color: C.soft })
      text('in one haplotype', plain(25_335_200), REF_Y - 96, { size: 22, color: C.soft })
      text('reference', plain(25_240_000), REF_Y + 46, { size: 30, color: C.soft, align: 'center' })
    })
    // the skip over RHD is a link, with no piece of its own
    let drawSkip
    const landed = prog(t, laid + 1, 3)
    const strong = prog(t, from('note'), 0.6)
    const a = ends(jumpFrom)?.[1]
    const b = ends(jumpTo)?.[0]
    if (a && b) {
      drawSkip = () => faded(prog(t, begin + 4.6, 0.7) * (1 - 0.8 * key), () => {
        line(arch(0, 1, 0, 1, 60).map(([k, up]) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k) + up * 230 * landed - 13 * landed]), C.red, lerp(6, 10, strong))
      })
      drawSkip()
      faded(during(t, begin + 4.8, from('problem') + 0.3), () => {
        const [m] = ends(inRhd)
        text('RHD', m[0], m[1] - 40, { size: 34, weight: 700, color: GENE, align: 'center' })
        text('the skip over RHD', lerp(a[0], b[0], 0.42), lerp(a[1], b[1], 0.42) + 44, { size: 28, weight: 650, color: C.red, align: 'center' })
        text('extra DNA', 1690, 760, { size: 28, weight: 650, color: C.soft })
        text('71 thousand letters,', 1690, 796, { size: 22, color: C.soft })
        text('in one haplotype', 1690, 824, { size: 22, color: C.soft })
      })
    }
    // a view of some part of it: which bytes would that be?
    faded(during(t, at('problem', 0.04), from('key') + 0.2, 0.6), () => {
      const stops = [[560, 500], [960, 400], [1440, 620]]
      const spot = mix(mix(stops[0], stops[1], prog(t, says('problem', 'region of the'), 1.3)), stops[2], prog(t, says('problem', 'the pieces of'), 1.4))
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
          // none through the gene's name
          if (plain(p.ref) > plain(RHD.start) - 110 && plain(p.ref) < plain(RHD.start)) continue
          line(upTo([seen(p.a), [plain(p.ref), 128]], prog(t, says('key', 'already has') + i * 0.12, 0.9)), hue(p.ref), 4)
        }
      })
    }
    // the stretches beside the two tiles belong to others
    if (split > 0) {
      ctx.fillStyle = BG
      const [l, r] = [tileRect(0)[0], tileRect(1)[0] + tileRect(1)[2]]
      faded(0.85 * split, () => { ctx.fillRect(0, CARD.y, l - 1, CARD.h); ctx.fillRect(r + 1, CARD.y, 1920 - r, CARD.h) })
      // a browser that has only tile 1 still has the whole skip
      if (alone(t) > 0) {
        const [a, b, , h] = tileRect(1)
        faded(0.9 * alone(t), () => ctx.fillRect(a - GAP / 2, b - 40, 1920, h + 90))
        drawSkip?.()
      }
      for (const i of [0, 1]) {
        const [l, , w] = tileRect(i)
        faded(split * (i ? 1 - 0.85 * alone(t) : 1), () => text(`tile ${i + 1}`, l + w / 2, CARD.y + 46, { size: 36, weight: 700, align: 'center' }))
        faded(during(t, says('tiles', 'about 65'), i ? from('parts') : says('tiles', 'In tile 1') + 0.3), () => text('65 thousand letters', l + w / 2, CARD.y + CARD.h - 60, { size: 32, weight: 650, color: C.soft, align: 'center' }))
      }
    }
  })
  faded(during(t, begin + 0.5, begin + 2.8, 0.4), () => text('each block is a piece', 960, 330, { size: 38, weight: 650, color: C.soft, align: 'center' }))
  faded(during(t, says('whole', 'more than'), says('problem', 'But the')), () => {
    const most = Math.floor(pieces.length / 1000) * 1000
    const shown = Math.round(prog(t, says('whole', 'more than'), 1.8) * most)
    text(`${count(shown)}${shown === most ? '+' : ''}`, 130, 130, { size: 92, weight: 700 })
    text('pieces, along 150 thousand letters of the reference', 134, 196, { size: 32, color: C.soft })
  })
  // whose graph it is
  faded(during(t, says('whole', 'Human Pangenome'), says('whole', 'Human Pangenome') + 6), () =>
    text('HPRC v2.1, Lucas et al. 2026', 1790, 120, { size: 26, color: C.soft, align: 'right' }))
  // what its rows would be, written out in full, and what they are
  faded(during(t, says('tiles', 'the routes take'), from('parts')), () => {
    const mid = tileRect(0)[0] + tileRect(0)[2] / 2
    const tile = file.tiles.find(p => p.kind === 'tile')
    const thousands = n => `${Math.floor(n / 1000)} thousand`
    text(`${thousands(tile.steps)} steps, written as`, mid, CARD.y + CARD.h - 96, { size: 32, weight: 650, align: 'center' })
    faded(prog(t, says('tiles', 'gfa-to-tabix writes'), 0.5), () => text(`${thousands(tile.choices)} numbers and ${count(tile.routes)} differences`, mid, CARD.y + CARD.h - 50, { size: 32, weight: 650, align: 'center' }))
  })
  faded(during(t, from('tiles') + 2.4, from('parts') + 0.1, 0.5), () => {
    text('walk file', tileRect(0)[0], 244, { size: 46, weight: 700 })
    text('two of its many tiles', tileRect(0)[0] + 226, 248, { size: 30, color: C.soft })
  })
  // each tile's note of the skip
  asked(t, 'note', 'Walk file: a skip that spans two tiles')
  for (const i of [0, 1]) {
    const k = prog(t, says('note', 'writes a note') + i * 0.5, 0.9, settle)
    faded(k * (1 - prog(t, from('open') - 0.1, 0.5)) * (i ? 1 - 0.9 * alone(t) : 1), () => {
      const [l, , w] = tileRect(i)
      const [w1, y] = [560, lerp(590, 726, k)]
      box(l + w / 2 - w1 / 2, y, w1, 122, 14, { fill: '#fff', stroke: C.red, width: 4 })
      text(`note: ${file.carriers.length} haplotypes skip`, l + w / 2, y + 40, { size: 34, weight: 650, color: C.red, align: 'center' })
      text(`chr1:${count(DEL[0] + 1)}-${count(DEL[1])}`, l + w / 2, y + 84, { size: 34, weight: 500, align: 'center' })
    })
  }
}
// what a viewer may worry about, over the answer to it
function asked(t, id, words, till) {
  faded(during(t, from(id) - 0.1, till ?? to(id) + 1.4, 0.6), () => text(words, 130, 128, { size: 54, weight: 700 }))
}

// ---------------------------------------------------------------- a detour has a place too

function detour(t) {
  faded(during(t, from('detour') - 0.1, from('anchor') + 0.2, 0.7), () => {
    const [p, q] = [760, 1160]
    const y = 560
    text('for example', FULL[0], 128, { size: 34, color: C.soft })
    ribbon(...FULL, y, 40, ...WIDE)
    text('reference', FULL[0], y + 62, { size: 32, color: C.soft })
    const placed = prog(t, says('detour', 'we know where'), 0.9)
    const hump = arch(p, q, y - 26, 250, 60)
    line(upTo(hump, prog(t, at('detour', 0.05), 1.4)), OFF, 28)
    // the two points give it a place
    line(upTo([[p, y + 170], [q, y + 170]], placed), C.ink, 5)
    faded(placed, () => text('its place on the reference', 960, y + 212, { size: 32, weight: 650, align: 'center' }))
    for (const [px, when, words, align, off] of [[p, 'starts at', 'starts here', 'right', -24], [q, 'ends at', 'ends here', 'left', 24]]) {
      const k = prog(t, says('detour', when), 0.8)
      if (k <= 0) continue
      line(upTo([[px, y], [px, y + 170]], k), C.ink, 5)
      dot([px, y], C.ink, 16)
      faded(k, () => text(words, px + off, y + 160, { size: 40, weight: 650, align }))
    }
    faded(prog(t, says('detour', 'A detour'), 0.6), () => {
      text('a detour', 960, y - 150, { size: 40, weight: 650, color: C.soft, align: 'center' })
      text('off the reference', 960, y - 106, { size: 26, color: C.soft, align: 'center' })
    })
  })
}

// ---------------------------------------------------------------- what the program does, in one picture

function turned(t) {
  faded(during(t, from('turn') + 0.35, from('locus') - 0.2, 0.6), () => {
    const y = 500
    const label = (words, x) => text(words, x, 730, { size: 38, weight: 650, align: 'center' })
    // the graph of the first scenes: three pieces, and the skip over the middle one
    const edges = [170, 690]
    const x = scale(WINDOW, edges)
    line(arch(x(DEL[0]) - 6, x(DEL[1]) + 6, y - 34, 110, 60), C.red, 6)
    for (const [a, b] of [[WINDOW[0], DEL[0]], DEL, [DEL[1], WINDOW[1]]]) ribbon(x(a) + 4, x(b) - 4, y, 56, a, b, { r: 12 })
    label('the graph (GFA)', 430)
    // each file comes from the graph, by an arrow of its own
    const go = prog(t, says('turn', 'transforms') - 0.2, 0.9)
    const [l, w] = [1210, 540]
    const [tabixY, walkY] = [y - 130, y + 150]
    if (go > 0.05) for (const to of [tabixY, walkY]) arrow(upTo(curve([740, y], [940, y], [960, to], [1180, to]), go), C.ink, 6)
    faded(go, () => text('gfa-to-tabix', 900, y - 150, { size: 38, weight: 700, align: 'center' }))
    // the two files, in the order of the later scene: the tabix file, then the walk file in tiles
    const made = k => prog(t, says('turn', 'statically') + k, 0.5)
    for (let i = 0; i < 6; i++) {
      const [a, b] = [0, 1].map(j => lerp(...WIDE, (i + j) / 6))
      faded(made(0.3 + i * 0.08), () => ribbon(l + (i * w) / 6 + 4, l + ((i + 1) * w) / 6 - 4, walkY, 84, a, b, { r: 8 }))
    }
    faded(made(0), () => ribbon(l + 4, l + w - 4, tabixY, 84, ...WIDE, { r: 8 }))
    faded(prog(t, says('turn', 'a tabix file'), 0.5), () => {
      text('tabix file', l + 4, tabixY - 76, { size: 38, weight: 700 })
      text('pieces and links', l + w - 4, tabixY - 76, { size: 32, color: C.soft, align: 'right' })
    })
    faded(prog(t, says('turn', 'a walk file'), 0.5), () => {
      text('walk file', l + 4, walkY + 80, { size: 38, weight: 700 })
      text('routes, in tiles', l + w - 4, walkY + 80, { size: 32, color: C.soft, align: 'right' })
    })
  })
}

// ---------------------------------------------------------------- a route that never touches the reference

function unplaced(t) {
  faded(during(t, from('limit') - 0.1, from('tiles') + 0.3, 0.6), () => {
    const gone = prog(t, says('limit', 'leaves them'), 0.8)
    text('walk file', FULL[0], 244, { size: 46, weight: 700 })
    const way = arch(700, 1220, 810, 44, 60)
    faded(1 - 0.72 * gone, () => {
      // in pieces, as every route is
      for (let i = 0; i < 60; i += 12) line(way.slice(i, i + 11), OFF, 20)
    })
    const label = (words, k) => faded(k, () => text(words, 960, 868, { size: 34, weight: 650, color: C.soft, align: 'center' }))
    label('never touches the reference', 1 - prog(t, says('limit', 'leaves them') - 0.2, 0.4))
    label('left out of the walk file: 0.0044% of the DNA in the whole graph', prog(t, says('limit', 'leaves them') + 0.3, 0.5))
  })
}

// ---------------------------------------------------------------- what a cut does to a route

function routeParts(t) {
  asked(t, 'parts', 'Walk file: a region that spans two tiles')
  faded(during(t, from('parts') - 0.1, from('note') + 0.1, 0.7), () => {
    const together = prog(t, says('parts', 'can join'), 1.4)
    const plain = scale(WIDE, FULL)
    const x = bp => plain(bp) + apart(bp, 1 - together)
    for (const i of [0, 1]) {
      const [l, y, w, h] = tileRect(i)
      card(l + (0.5 - i) * GAP * together, y - 62, w, h + 72)
      text(`tile ${i + 1}`, l + w / 2, y - 20, { size: 36, weight: 700, align: 'center' })
    }
    const p = cut.parts.find(p => p.left[1] !== DEL[0])
    const y = 545
    faded(prog(t, from('parts') + 0.4, 0.7), () => {
      person(120, y, C.route)
      text(p.name.split('#')[0], 120, y + 52, { size: 20, color: C.soft, align: 'center' })
      const seam = plain(CUTS[1])
      const gap = (GAP / 2) * (1 - together)
      ribbon(x(p.left[0]), seam - gap, y, 110, p.left[0], p.left[1], { ends: [10, 10 * (1 - together)] })
      ribbon(seam + gap, x(p.right[1] - 200), y, 110, p.right[0], p.right[1], { ends: [10 * (1 - together), 10] })
      faded(prog(t, says('parts', 'numbers the'), 0.5), () => {
        text('part 1', seam - gap - 26, y + 1, { size: 46, weight: 700, align: 'right' })
        text('part 2', seam + gap + 26, y + 1, { size: 46, weight: 700 })
      })
    })
    // what the viewer looks at, which takes in some of both tiles
    faded(prog(t, from('parts') + 0.5, 0.6), () => {
      const [l, r] = WINDOW.map(x)
      box(l, y - 105, r - l, 210, 18, { stroke: C.ink, width: 7 })
      text('the region on the screen', (l + r) / 2, y + 150, { size: 34, weight: 650, align: 'center' })
    })
  })
}

// ---------------------------------------------------------------- the file, and the bytes a browser reads from it

const parts = file.tiles
const LIT = [parts[0].at, parts.at(-1).at + parts.at(-1).n]
const STRIP = { l: 130, r: 1790, h: 120 }
// the tiles go into the file first, then a browser asks for a region
const QUERY = from('open') + 1.9
const stripY = t => lerp(520, 190, prog(t, QUERY - 0.3, 1.1))
const partColor = u => hue((u.start + u.end) / 2)

const SMALL = { x: 440, y: 560, w: 1040, h: 340 }
const BIG = { x: 130, y: 36, w: 1660, h: 890 }
// JBrowse's picture of RHD is 1440 wide, and its ruler runs from 7 to 1433
const inPicture = (win, [x, y]) => [win.x + (x / 1440) * win.w, win.y + (y / 1440) * win.w]
function browserAt(t) {
  const up = prog(t, QUERY + 0.5, 0.8, settle)
  const big = prog(t, from('rebuild') - 0.2, 1.3)
  const pick = k => lerp(SMALL[k], BIG[k], big)
  const win = { x: pick('x'), y: pick('y') + (1 - up) * 40, w: pick('w'), h: pick('h') }
  return { win, big, up, edges: [inPicture(win, [7, 0])[0], inPicture(win, [1433, 0])[0]] }
}

const BLOCKS = 36
function indexBox(y) {
  box(STRIP.l, y, 176, 78, 14, { fill: '#fff', stroke: C.pieceEdge, width: 3 })
  text('index', STRIP.l + 88, y + 40, { size: 28, weight: 650, align: 'center' })
}
function strip(t) {
  const [begin, end] = [from('open') - 0.1, from('rebuild') + 1]
  if (t < begin || t > end) return
  const k = prog(t, from('fetch') + 0.2, 2.1)
  const focus = (LIT[0] + LIT[1]) / 2
  const span = Math.exp(lerp(Math.log(file.bytes), Math.log((LIT[1] - LIT[0]) * 1.9), k))
  const { l, r, h } = STRIP
  const y = stripY(t)
  const homeX = l + (focus / file.bytes) * (r - l)
  const focusX = lerp(homeX, 960, prog(t, from('fetch') + 0.2, 1.3))
  const left = Math.max(0, focus - ((focusX - l) / (r - l)) * span) // the file has nothing before its start
  const x = b => l + ((b - left) / span) * (r - l)
  const grow = prog(t, begin + 0.9, 1.7)
  faded((1 - prog(t, from('rebuild') - 0.1, 0.7)), () => {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(l, y, Math.max(1, (r - l) * grow), h, 16)
    ctx.clip()
    // all one grey: a band for each chromosome would be taken for a tile
    ctx.fillStyle = '#d9e0e8'
    ctx.fillRect(Math.max(x(0), l), y, Math.min(x(file.bytes), r) - Math.max(x(0), l), h)
    if (span < 2e6) {
      faded(clamp((2e6 - span) / 1.5e6), () => {
        for (const [, , , a0, n] of file.units) {
          const [a, b] = [x(a0), x(a0 + n)]
          if (b < l || a > r || b - a < 5) continue
          line([[b, y], [b, y + h]], '#fff', 3, { cap: 'butt' })
        }
      })
    }
    ctx.restore()
    faded(prog(t, begin + 1.2, 0.6), () => {
      faded(1 - prog(t, from('fetch') + 0.1, 0.5), () =>
        text('the route of every haplotype, in tiles', r - 222, y + h + 52, { size: 32, weight: 500, color: C.soft, align: 'right' }))
      // the name stays while tiles are fetched, since it is this file that is queried
      text('walk file', r, y + h + 50, { size: 46, weight: 700, align: 'right' })
    })
    faded(during(t, from('fetch') + 1.9, from('rebuild'), 0.5), () => text('zoomed in', l, y + h + 50, { size: 30, color: C.soft }))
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

// the tabix file: blocks, and an index that points to a chunk of them. Not to scale, since the real blocks would be hairlines
function tabixFile(t) {
  faded(during(t, from('blocks') - 0.1, from('repeat') - 0.2, 0.6), () => {
    const { l, r } = STRIP
    const [y, h] = [470, 110]
    const edge = i => l + ((r - l) * i) / BLOCKS
    const sorted = prog(t, says('blocks', 'sorted by'), 1.2)
    text('tabix file', l, 200, { size: 54, weight: 700 })
    text('a row for each piece and each link', l + 270, 204, { size: 32, color: C.soft })
    box(l, y, r - l, h, 16, { fill: '#d9e0e8' })
    faded(sorted, () => {
      ribbon(l, lerp(l, r, sorted), y + h + 46, 20, ...WIDE)
      text('sorted by start position on the reference', l, y + h + 96, { size: 32, weight: 650 })
      text('a piece on a detour is filed where its detour belongs', l, y + h + 142, { size: 28, color: C.soft })
    })
    faded(prog(t, says('blocks', 'compressed blocks'), 0.6), () => {
      for (let i = 1; i < BLOCKS; i++) line([[edge(i), y], [edge(i), y + h]], BG, 4, { cap: 'butt' })
      text('not to scale', r, y + h + 96, { size: 28, color: C.soft, align: 'right' })
      text('compressed blocks', r, y - 34, { size: 32, weight: 650, align: 'right' })
    })
    // where RHD is on the ramp below
    const [a, b] = [Math.floor, Math.ceil].map((round, i) => edge(round(((([RHD.start, RHD.end][i] - WIDE[0]) / (WIDE[1] - WIDE[0]))) * BLOCKS)))
    const pointed = prog(t, says('blocks', 'lists the blocks'), 0.9)
    faded(prog(t, from('blocks') + 0.2, 0.5), () => indexBox(330))
    if (pointed > 0.05) arrow([[l + 190, 369], [lerp(l + 210, (a + b) / 2 - 90, pointed), 369]], C.ink, 5)
    faded(prog(t, says('blocks', 'lists the blocks') + 0.5, 0.5), () => {
      box(a, y - 10, b - a, h + 20, 10, { stroke: C.ink, width: 6 })
      text('the blocks for RHD', (a + b) / 2 - 70, 370, { size: 34, weight: 700 })
      line([[(a + b) / 2, 396], [(a + b) / 2, y - 14]], C.ink, 5)
    })
  })
}

// ---------------------------------------------------------------- why there are two files

// a locus is a small part of either file
function locus(t) {
  faded(during(t, from('locus') - 0.1, from('rows') - 0.2, 0.6), () => {
    const { l, r } = STRIP
    const spot = lerp(l, r, 0.36)
    const win = { x: 560, y: 600, w: 800, h: 290 }
    const got = prog(t, says('locus', 'downloads the data'), 0.9)
    // one file at first, which then parts into the two
    const two = prog(t, says('locus', 'gfa-to-tabix stores'), 1)
    for (const [i, name, has] of [[1, 'walk file', 'routes'], [0, 'tabix file', 'pieces and links']]) {
      const y = lerp(240, 130 + i * 220, two)
      faded(i ? 1 : two, () => {
        box(l, y + 40, r - l, 84, 14, { fill: '#d9e0e8' })
        faded(got * (1 - two), () => ribbon(spot - 16, spot + 16, y + 82, 100, ...WINDOW, { r: 6 }))
        faded(prog(t, says('locus', 'leaves the rest'), 0.5) * (1 - two), () => text('stays on the server', r - 30, y + 83, { size: 30, weight: 650, color: C.soft, align: 'right' }))
      })
      faded(two, () => {
        text(name, l, y, { size: 44, weight: 700 })
        text(has, l + 250, y + 2, { size: 34, weight: 650, color: C.soft })
      })
    }
    faded(1 - two, () => text('a file on a web server', l, 240, { size: 44, weight: 700 }))
    card(win.x, win.y, win.w, win.h)
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(win.x, win.y, win.w, win.h, 18)
    ctx.clip()
    ctx.fillStyle = '#e9edf1'
    ctx.fillRect(win.x, win.y, win.w, 46)
    ctx.restore()
    for (const i of [0, 1, 2]) dot([win.x + 30 + i * 26, win.y + 23], '#c3ccd6', 8)
    const x = scale(WINDOW, [win.x + 24, win.x + win.w - 24])
    ribbon(win.x + 24, win.x + win.w - 24, win.y + 96, 16, ...WINDOW, { r: 4 })
    gene(x, win.y + 132, { size: 26 })
    faded(Math.max(1 - got, two), () => text('a browser at RHD', 960, win.y + 220, { size: 34, weight: 650, color: C.soft, align: 'center' }))
    faded(got * (1 - two), () => text('the data for RHD', 960, win.y + 220, { size: 34, weight: 650, align: 'center' }))
    if (got > 0.05) faded(1 - two, () => arrow(upTo([[spot, 384], [spot, 480], [960, 480], [960, win.y - 10]], got), C.ink, 5))
  })
}

// the rows of a graph of nine pieces along the reference, a detour and a skip, with the stretch gfa-to-tabix 6.9.0 files
// each under, and whether `tabix` returns it for 42 to 58 kb
const ROWS = [
  [0, 10, 'piece'], [0, 30, 'link'], [0, 40, 'link'], [10, 20, 'piece'], [10, 60, 'link', 1], [20, 30, 'piece'], [20, 60, 'link', 1],
  [20, 70, 'link', 1], [30, 40, 'piece'], [30, 60, 'link', 1], [30, 70, 'link', 1], [30, 70, 'link', 1], [30, 80, 'link', 1],
  [40, 50, 'piece', 1], [40, 60, 'piece', 1], [50, 60, 'piece', 1], [50, 90, 'link', 1], [60, 70, 'piece'], [60, 90, 'link'], [70, 80, 'piece'], [80, 90, 'piece'],
]
function tabixRows(t) {
  faded(during(t, from('rows') - 0.1, from('blocks') - 0.3, 0.6), () => {
    const x = scale([0, 90], [330, 1790])
    const color = kb => lerp(...WIDE, kb / 90)
    const y = i => 210 + i * 31
    text('tabix file', 130, 76, { size: 54, weight: 700 })
    text('for example', 1790, 76, { size: 34, color: C.soft, align: 'right' })
    ribbon(330, 1790, 150, 20, ...WIDE)
    text('reference', 130, 151, { size: 30, color: C.soft })
    const asked = prog(t, says('rows', 'A tabix query'), 0.7)
    faded(prog(t, says('rows', 'Each row makes'), 0.5), () => text('a link’s row covers its two pieces and their neighbors', 130, y(ROWS.length) + 28, { size: 28, color: C.soft }))
    faded(asked, () => {
      box(x(42), 128, x(58) - x(42), y(ROWS.length) - 128, 12, { stroke: C.ink, width: 5 })
      text('the locus', x(50), y(ROWS.length) + 28, { size: 34, weight: 700, align: 'center' })
    })
    const found = prog(t, says('rows', 'returns the rows'), 0.7)
    ROWS.forEach(([a, b, kind, hit], i) => faded(prog(t, says('rows', 'each one gets') + i * 0.06, 0.4) * (hit ? 1 : 1 - 0.78 * found), () => {
      text(kind, 130, y(i), { size: 24, weight: hit ? 450 + 200 * found : 450, color: hit && found > 0.5 ? C.ink : C.soft })
      if (kind === 'piece') ribbon(x(a) + 2, x(b) - 2, y(i), 20, color(a), color(b), { r: 5 })
      else line([[x(a) + 6, y(i)], [x(b) - 6, y(i)]], C.route, 6)
    }))
    faded(prog(t, says('rows', 'and the browser draws'), 0.5), () => text(`${ROWS.filter(r => r[3]).length} of ${ROWS.length} rows returned`, 1790, y(ROWS.length) + 28, { size: 34, weight: 700, align: 'right' }))
  })
}

// five pieces along the reference, and piece 6 on a detour between 3 and 4. The four haplotypes, and the differences that
// their rows refer to, are as gfa-to-tabix 6.9.0 writes them for this graph, where it counts differences from 0
const FIVE = [[0, 10], [10, 20], [20, 40], [40, 50], [50, 60]]
const HAPLOTYPES = [[1, 2, 3, 4, 5], [1, 2, 4, 5], [1, 2, 3, 6, 4, 5], [1, 2, 3, 6, 4, 5]]
const DIFFERENCE = [0, 1, 2, 2]
const pieceSpan = i => FIVE[i - 1].map(kb => lerp(WINDOW[0] - 20_000, WINDOW[1] + 20_000, kb / 60))
const inkOf = h => [C.ink, C.red, OFF, OFF][h]
function chip(i, x, y, size = 54) {
  if (i === 6) box(x - size / 2, y - size / 2, size, size, size * 0.22, { fill: OFF })
  else ribbon(x - size / 2, x + size / 2, y, size, ...pieceSpan(i), { r: size * 0.22 })
  text(String(i), x, y + 1, { size: size * 0.6, weight: 700, color: i === 6 ? '#fff' : C.ink, align: 'center' })
}
function badge(n, x, y) {
  dot([x, y], C.ink, 26)
  text(String(n), x, y + 1, { size: 32, weight: 700, color: '#fff', align: 'center' })
}
// that graph between two x's, and the routes through it that are shown, each by how much of it is drawn
function fiveGraph([l, r], y, routes = [], { lengths = 0 } = {}) {
  const x = scale([0, 60], [l, r])
  const ends = FIVE.map(([a, b]) => [x(a) + 11, x(b) - 11])
  const six = [x(40) - 52, x(40) + 52]
  const low = y + 104
  const over = arch(ends[1][1] - 12, ends[3][0] + 12, y - 40, 92, 60)
  for (let i = 0; i < 4; i++) line([[ends[i][1], y], [ends[i + 1][0], y]], C.ink, 5)
  line([[ends[2][1] - 24, y + 38], [six[0] + 14, low]], OFF, 12)
  line([[six[1] - 14, low], [ends[3][0] + 24, y + 38]], OFF, 12)
  line(over, C.red, 5)
  ends.forEach(([a, b], i) => {
    ribbon(a, b, y, 80, ...pieceSpan(i + 1), { r: 12 })
    text(String(i + 1), (a + b) / 2, y - 3, { size: 32, weight: 700, align: 'center' })
  })
  box(six[0], low - 24, 104, 48, 11, { fill: OFF })
  text('6', x(40), low + 5, { size: 30, weight: 700, color: '#fff', align: 'center' })
  const [first, last] = [ends[0][0] + 8, ends[4][1] - 8]
  const ways = [
    [[first, y + 31], [last, y + 31]],
    [[first, y - 30], [ends[1][1] - 16, y - 30], ...over.slice(1, -1), [ends[3][0] + 16, y - 30], [last, y - 30]],
    [[first, y + 20], [ends[2][1] - 24, y + 20], [six[0] + 14, low - 16], [six[1] - 14, low - 16], [ends[3][0] + 24, y + 20], [last, y + 20]],
  ]
  routes.forEach((k, i) => { if (k > 0) line(upTo(ways[i], k), [C.ink, C.red, '#fff'][i], i === 2 ? 5 : 6) })
  faded(lengths, () => [[0, 10], [2, 20]].forEach(([i, n]) => text(`length ${n}`, (ends[i][0] + ends[i][1]) / 2 - (i ? 40 : 0), y + 64, { size: 24, weight: 650, color: C.soft, align: 'center' })))
}

// every route in full: the same pieces again and again
function inFull(t) {
  faded(during(t, from('repeat') - 0.1, from('numbers') - 0.2, 0.6), () => {
    const when = (words, late = 0) => prog(t, says('repeat', words) + late, 0.5)
    text('routes, if each were written out in full', 130, 84, { size: 46, weight: 700 })
    card(130, 130, 1660, 500)
    HAPLOTYPES.forEach((ids, h) => faded(prog(t, from('repeat') + 0.3 + h * 0.25, 0.5), () => {
      const y = 176 + h * 66
      text(`haplotype ${h + 1}`, 180, y, { size: 32, color: C.soft })
      ids.forEach((id, j) => {
        if (j) arrow([[458 + (j - 1) * 130, y], [504 + (j - 1) * 130, y]], C.route, 4)
        chip(id, 420 + j * 130, y)
      })
    }))
    // the rest of the 462, too many to read
    for (let i = 0; i < 7; i++) faded(prog(t, says('repeat', 'Most haplotypes') + i * 0.12, 0.4) * (1 - i * 0.1), () => {
      const y = 436 + i * 28
      HAPLOTYPES[[0, 0, 1, 0, 2, 0, 0][i]].forEach((id, j) => {
        const [a, w] = [393 + j * 130, 54]
        if (id === 6) box(a, y - 8, w, 16, 5, { fill: OFF })
        else ribbon(a, a + w, y, 16, ...pieceSpan(id), { r: 5 })
      })
    })
    faded(when('Most haplotypes', 0.5), () => text('and so on, for 462 haplotypes', 1190, 510, { size: 32, weight: 650, color: C.soft }))
    faded(when('would repeat'), () => text('the same pieces, hundreds of times', 1190, 560, { size: 32, weight: 700 }))
    fiveGraph([560, 1360], 790)
  })
}

// what the walk file has in its place, and why a query for single rows would not do
function asNumbers(t) {
  faded(during(t, from('numbers') - 0.1, from('gains') - 0.2, 0.6), () => {
    const n = (words, late = 0, seconds = 0.5) => prog(t, says('numbers', words) + late, seconds)
    const w = (words, late = 0, seconds = 0.5) => prog(t, says('separate', words) + late, seconds)
    const [top, tall] = [170, 380]
    // a query for a single row, which comes back without what it refers to
    const single = during(t, says('separate', 'only together') - 0.4, says('separate', 'So it reads') + 0.2, 0.5)
    const tiled = w('a whole tile', 0.2, 0.8)
    faded(tiled, () => {
      box(100, 96, 1720, tall + 104, 24, { fill: '#e4ebf3', stroke: C.ink, width: 3 + 4 * w('lists the bytes') })
      text('a tile of the walk file', 140, 134, { size: 38, weight: 700 })
      faded(w('lists the bytes'), () => text('listed in the index', 1780, 134, { size: 34, weight: 650, align: 'right' }))
    })
    faded(1 - tiled, () => text('for example, with simple numbers', 130, 84, { size: 34, color: C.soft }))
    faded(1 - 0.92 * single, () => {
      card(130, top, 800, tall)
      text('differences from the reference', 170, top + 50, { size: 36, weight: 700 })
      text('reference', 170, top + 128, { size: 30, color: C.soft })
      for (const i of [1, 2, 3, 4, 5]) chip(i, 400 + (i - 1) * 84, top + 128)
      ;[[2, 4], [3, 6, 4]].forEach((ids, d) => faded(n('each difference', d * 0.5), () => {
        const y = top + 220 + d * 90
        faded(n('a number', d * 0.3), () => badge(d + 1, 200, y))
        ids.forEach((id, j) => {
          if (j) arrow([[440 + (j - 1) * 130, y], [486 + (j - 1) * 130, y]], d ? OFF : C.red, 4)
          chip(id, 400 + j * 130, y)
        })
        text(d ? 'adds 6' : 'skips 3', 890, y, { size: 30, weight: 650, color: d ? OFF : C.red, align: 'right' })
      }))
    })
    card(990, top, 800, tall)
    text('rows for haplotypes', 1030, top + 50, { size: 36, weight: 700 })
    HAPLOTYPES.forEach((_, h) => faded(n('The row for a haplotype', h * 0.15) * (h === 2 ? 1 : 1 - 0.85 * single), () => {
      const y = top + 122 + h * 70
      const told = [n('Haplotype 1'), n('Haplotype 2'), n('Haplotypes 3'), n('Haplotypes 3', 0.3)][h]
      text(`haplotype ${h + 1}`, 1030, y, { size: 32, weight: 650, color: C.ink })
      if (DIFFERENCE[h]) faded(told, () => badge(DIFFERENCE[h], 1330, y))
      else faded(told, () => text('no differences', 1300, y, { size: 30, color: C.soft }))
    }))
    faded(single, () => {
      box(1014, top + 224, 752, 76, 14, { stroke: C.ink, width: 5 })
      text('a single row', 1740, top + 262, { size: 32, weight: 650, align: 'right' })
      text('needs difference 2', 530, top + tall / 2, { size: 44, weight: 700, align: 'center' })
    })
    fiveGraph([330, 1590], 750, [n('Haplotype 1', 0.2, 1.6), n('Haplotype 2', 0.2, 1.6), n('Haplotypes 3', 0.2, 1.8)])
  })
}

// what the separate file gives and what it does not, with a picture of the point being made
function tradeoffs(t) {
  faded(during(t, from('gains') - 0.1, from('alone') - 0.2, 0.6), () => {
    const g = (words, late = 0) => prog(t, says('gains', words) + late, 0.5)
    const m = (words, late = 0) => prog(t, says('limits', words) + late, 0.5)
    const list = (l, name, color, shown, points) => faded(shown, () => {
      card(l, 90, 800, 360)
      text(name, l + 40, 146, { size: 42, weight: 700, color })
      points.forEach(([words, k], i) => faded(k, () => {
        dot([l + 54, 224 + i * 80], color, 9)
        text(words, l + 84, 225 + i * 80, { size: 34, weight: 600 })
      }))
    })
    list(130, 'advantages of the walk file', '#12813f', 1, [['an index for each chromosome', g('A browser loads')], ['every row keeps its true position', g('And each row')]])
    list(990, 'limits', C.red, prog(t, from('limits') - 0.2, 0.5), [['standard tools can’t read it', m('Standard tools')], ['same download after the first view', m('After the first view')], ['few haplotypes, same download', m('And a browser')]])
    const shown = (a, b) => during(t, a - 0.1, b + 0.1, 0.5)
    const y = 660
    // the index, by chromosome
    faded(shown(says('gains', 'A browser loads'), says('gains', 'So the first view')), () => {
      for (let i = 0; i < 8; i++) {
        const l = 316 + i * 163
        box(l, y - 45, 150, 90, 12, i ? { fill: '#d9e0e8' } : { fill: '#fff', stroke: C.ink, width: 5 })
        text(i < 7 ? `chr${i + 1}` : '…', l + 75, y + 2, { size: 34, weight: i ? 450 : 700, color: i ? C.soft : C.ink, align: 'center' })
      }
      text('the index', 316, y - 88, { size: 34, weight: 650 })
      text('loaded', 391, y + 86, { size: 34, weight: 700, align: 'center' })
    })
    // the index and the tiles for RHD, in KB: docs/walks-container/tabix-by-tile/index-size.txt and results.txt
    faded(shown(says('gains', 'So the first view'), says('gains', 'And each row')), () => {
      text('data downloaded for the first view of RHD', 960, y - 100, { size: 34, weight: 650, align: 'center' })
      for (const [i, name, index, tiles] of [[0, 'tabix file arranged by tile', 478, 50], [1, 'walk file', 199, 51]]) {
        const at = y - 54 + i * 92
        text(name, 680, at + 30, { size: 34, weight: 650, align: 'right' })
        box(710, at, index * 1.7, 60, 8, { fill: '#c3ccd6' })
        text('index', 710 + index * 0.85, at + 31, { size: 30, align: 'center' })
        box(714 + index * 1.7, at, tiles * 1.7, 60, 8, { fill: '#1caf5a' })
        text('tiles', 730 + (index + tiles) * 1.7, at + 31, { size: 30, color: C.soft })
      }
    })
    // a row at its own position, over the tile that it is in
    faded(shown(says('gains', 'And each row'), from('limits')), () => {
      const x = scale([0, 100], [560, 1360])
      box(x(0), y - 84, 800, 40, 8, { fill: '#d9e0e8' })
      text('tile', x(0) - 24, y - 63, { size: 34, color: C.soft, align: 'right' })
      ribbon(x(12), x(71), y, 30, lerp(...WINDOW, 0.12), lerp(...WINDOW, 0.71), { r: 8 })
      text('row', x(0) - 24, y + 1, { size: 34, weight: 650, align: 'right' })
      for (const at of [12, 71]) line([[x(at), y + 24], [x(at), y + 62]], C.ink, 4)
      text('its true start and end', x(41.5), y + 92, { size: 34, weight: 650, align: 'center' })
    })
    // the two downloads, which docs/adr/0010-walks-unit-table.md has as 30 and 29 KB for 1 kb of chr22
    faded(shown(says('limits', 'After the first view'), says('limits', 'And a browser')), () => {
      for (const [i, name, kb] of [[0, 'tabix file arranged by tile', 30], [1, 'walk file', 29]]) {
        text(name, 850, y - 50 + i * 96, { size: 34, weight: 650, align: 'right' })
        box(880, y - 80 + i * 96, kb * 22, 60, 8, { fill: '#1caf5a' })
      }
      text('tiles downloaded for a new region', 960, y + 126, { size: 30, color: C.soft, align: 'center' })
    })
    // a tile of many haplotypes, four of which are wanted
    faded(shown(says('limits', 'And a browser'), from('alone')), () => {
      const four = [3, 9, 14, 20]
      for (let i = 0; i < 24; i++) {
        const at = 530 + i * 15
        faded(four.includes(i) ? 1 : 0.28, () => ribbon(610, 1310, at, 10, ...WINDOW, { r: 4 }))
      }
      box(594, 514, 732, 377, 14, { stroke: C.ink, width: 5 })
      text('4 haplotypes drawn', 570, 660, { size: 34, weight: 650, align: 'right' })
      text('all 462 downloaded', 1350, 660, { size: 34, weight: 650 })
      text('with their tile', 1350, 704, { size: 30, color: C.soft })
    })
  })
}

// which file a browser reads for what it has to draw
function oneFile(t) {
  faded(during(t, from('alone') - 0.1, from('limit') - 0.3, 0.6), () => {
    const a = (words, late = 0) => prog(t, says('alone', words) + late, 0.5)
    const lengths = a('the length of each')
    const [top, tall] = [150, 700]
    ;[[a('Each tile') || 1, 'to draw haplotypes', 'walk file', 'tiles for the locus', [1, 1, 1]], [a('To draw only'), 'to draw pieces and links', 'tabix file', 'blocks for the locus', []]].forEach(([k, aim, name, unit, routes], i) => faded(k, () => {
      const l = 130 + i * 860
      card(l, top, 800, tall)
      text(aim, l + 400, top + 66, { size: 40, weight: 650, align: 'center' })
      fiveGraph([l + 40, l + 760], top + 250, routes, { lengths })
      faded(i ? a('downloads blocks') : a('downloads tiles'), () => {
        arrow([[l + 400, top + 510], [l + 400, top + 432]], C.ink, 5)
        text(name, l + 400, top + 560, { size: 54, weight: 700, align: 'center' })
        text(unit, l + 400, top + 622, { size: 34, weight: 650, color: C.soft, align: 'center' })
      })
    }))
  })
}

// what has been fetched, in turn. A thing goes up to ask, and the bytes come down
// a browser reads the index file and then chromosome 1's table from the large one. Both say where things are, so the film
// calls the two together the index
const ASKS = [{ ask: QUERY + 1.4, name: 'index' }]
const FETCHED = says('fetch', 'from the walk')

function reading(t) {
  const { l, h } = STRIP
  const y = stripY(t)
  const { win } = browserAt(t)
  if (t < from('open')) return
  const x = b => l + (b / file.bytes) * (STRIP.r - l)
  const homeX = x((LIT[0] + LIT[1]) / 2)
  const out = 1 - prog(t, from('fetch') + 0.1, 0.6)
  faded(out, () => {
    // the index is a small file of its own, above the start of the large one
    faded(prog(t, from('open') + 1.3, 0.5) * (1 - prog(t, from('fetch') + 0.1, 0.5)), () => indexBox(y - 124))
    ASKS.forEach(({ ask, name }) => {
      const source = [l + 88, 106]
      const slot = [win.x + win.w / 2, win.y + 262]
      const asked = prog(t, ask - 0.5, 0.8)
      const landed = prog(t, ask + 0.45, 1)
      const path = curve(slot, [slot[0], slot[1] - 260], [source[0], source[1] + 240], source)
      if (asked > 0 && asked < 1) dot(along(path, asked), C.ink)
      if (landed > 0) {
        const [px, py] = along([...path].reverse(), landed)
        const w = lerp(16, 300, landed)
        const hh = lerp(40, 92, landed)
        box(px - w / 2, py - hh / 2, w, hh, 14, { fill: '#fff', stroke: C.ink, width: 4 })
        faded(clamp(landed * 3 - 2), () => {
          text(name, px, py + 2, { size: 28, weight: 650, align: 'center' })
        })
      }
    })
    // the index says where the tiles are
    const found = prog(t, says('open', 'where the tiles'), 0.6)
    faded(found * (1 - prog(t, from('fetch') + 0.1, 0.5)), () => {
      box(homeX - 5, y - 8, 10, h + 16, 4, { fill: '#fff', stroke: C.ink, width: 4 })
      text('tiles 1 and 2', l, y + h + 40, { size: 30, weight: 650 })
    })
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
  })
  return off
})()
const lacking = drawing.rows.filter(r => r.lacks).length

function browser(t) {
  if (t < from('open') - 0.2 || t > from('used') + 0.4) return
  const { win, big, up, edges } = browserAt(t)
  const view = WINDOW
  const x = scale(view, edges)
  const u = win.w / 1440 // a pixel of JBrowse's picture
  faded(up * (1 - prog(t, from('used') - 0.4, 0.7)), () => {
    card(win.x, win.y, win.w, win.h)
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(win.x, win.y, win.w, win.h, 18)
    ctx.clip()
    const bar = lerp(46, 58, big)
    ctx.fillStyle = '#e9edf1'
    ctx.fillRect(win.x, win.y, win.w, bar)
    for (const i of [0, 1, 2]) dot([win.x + 30 + i * 26, win.y + bar / 2], '#c3ccd6', 8)
    const ribbonY = lerp(win.y + 134, win.y + 203 * u, big)
    faded(clamp(big * 2 - 1), () => {
      box(win.x + win.w / 2 - 230, win.y + bar + 20, 460, 46, 23, { stroke: C.pieceEdge, width: 2.5 })
      text('chr1:25,255,000-25,345,000', win.x + win.w / 2, win.y + bar + 44, { size: 24, color: C.soft, align: 'center' })
    })
    ruler(view, edges, ribbonY - 48, { name: false })
    ribbon(edges[0], edges[1], ribbonY, lerp(16, 14, big), ...view, { r: 4 })
    faded(1 - prog(t, from('fetch') + 2.2, 0.5), () => gene(x, ribbonY + 34, { size: 24 }))

    const area = { y: ribbonY + 26, h: win.y + win.h - ribbonY - 44 }
    // the tiles land, then open into a row for each haplotype
    const open = prog(t, from('rebuild') + 0.5, 2.4, k => k)
    parts.filter(p => p.kind === 'tile').forEach((p, i) => {
      const land = prog(t, FETCHED + 1.35 + i * 0.25, 0.4)
      const [a, b] = [Math.max(x(p.start), edges[0]), Math.min(x(p.end), edges[1])]
      faded(land * (1 - prog(t, from('rebuild') + 0.3, 0.5)), () => ribbon(a + 2, b - 2, area.y + area.h / 2, area.h, Math.max(p.start, WINDOW[0]), Math.min(p.end, WINDOW[1]), { r: 10 }))
      if (open <= 0) return
      const [ry, rh] = [area.y, area.h]
      const share = v => ((v - edges[0]) / (edges[1] - edges[0])) * rowsPicture.width
      faded(prog(t, from('rebuild') + 0.3, 0.5), () => {
        ctx.save()
        ctx.beginPath()
        ctx.rect(a, ry, b - a + 1, rh * open)
        ctx.clip()
        ctx.drawImage(rowsPicture, share(a), 0, share(b) - share(a), rowsPicture.height, a, ry, b - a + 1, rh)
        ctx.restore()
      })
    })
    faded(prog(t, from('rebuild') + 2.6, 0.5), () => {
      const share = lacking / drawing.rows.length
      const mid = (x(DEL[0]) + x(DEL[1])) / 2
      text(`${lacking} of 462 haplotypes skip RHD`, mid, area.y + area.h * (1 - share / 2), { size: 38, weight: 700, color: C.red, align: 'center' })
      const y = area.y + area.h * (1 - share) * 0.5
      box(mid - 262, y - 38, 524, 76, 38, { fill: '#fff' })
      text('a row for each haplotype', mid, y, { size: 32, weight: 650, align: 'center' })
    })
    ctx.restore()
  })
  reading(t)
  falling(t, x, win)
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
    if (p.kind !== 'tile') return // each tile's note, which lies beside it
    const k = prog(t, FETCHED + 0.55 + Math.floor(i / 2) * 0.25, 1.15)
    if (k >= 1) return
    const home = [sx(p.at), y - 8, sx(p.at + p.n) - sx(p.at), h + 16]
    const [a, b] = [Math.max(x(p.start), 0), Math.min(x(p.end), 1920)]
    const there = [clamp(a, win.x + 6, 2000) + 2, area.y, Math.min(b, win.x + win.w - 6) - clamp(a, win.x + 6, 2000) - 4, area.h]
    const [bx, by, bw, bh] = mix(home, there, k)
    faded(lit, () => {
      ribbon(bx, bx + bw, by + bh / 2, bh, lerp(p.start, Math.max(p.start, WINDOW[0]), k), lerp(p.end, Math.min(p.end, WINDOW[1]), k), { r: 10 })
      faded((1 - prog(t, FETCHED + 0.4, 0.4)), () => text(`tile ${i ? 2 : 1}`, home[0] + home[2] / 2, y + h + 44, { size: 30, weight: 650, align: 'center' }))
    })
  })
}
// ---------------------------------------------------------------- JBrowse at RHD

// what the film writes on the two pictures of shoot-jbrowse.sh, and where, in the pictures' own pixels
const SKIP_LABEL = { line: 'used', words: 'draws RHD', label: 'the skip over RHD', color: C.red, x: 1216, y: 136 }
const THREAD_LABELS = [
  { line: 'threads', words: 'The blue', label: 'a haplotype of HG00097 goes through RHD', color: '#2f7fb8', x: 1216, y: 312 },
  { line: 'threads', words: 'the red', label: 'a haplotype of HG00099 skips RHD', color: C.red, x: 1216, y: 200 },
  { line: 'threads', words: 'the purple', label: 'a haplotype of HG01106 has a second RHD', color: '#8e4fa8', x: 1045, y: 620 },
]

function jbrowse(t) {
  const k = prog(t, from('used') + 0.1, 1, settle)
  faded(k * (1 - prog(t, END - 0.5, 0.6)), () => {
    const [w, h] = [1560, 850]
    const [x, y] = [180, 50 + 160 * (1 - k)]
    card(x, y, w, h)
    text('JBrowse graph plugin', x + 40, y + 58, { size: 44, weight: 700 })
    const [left, top, u] = [x + 30, y + 150, (w - 60) / jbrowseShot.width]
    const picture = (image, labels) => {
      ctx.drawImage(image, left, top, w - 60, image.height * u)
      for (const { line, words, label, color, x, y } of labels) {
        faded(prog(t, says(line, words) - 0.1, 0.5), () => text(label, left + x * u, top + y * u, { size: 40, weight: 700, color, align: 'center' }))
      }
    }
    const threads = prog(t, from('threads') - 0.5, 0.8)
    if (threads < 1) picture(jbrowseShot, [SKIP_LABEL])
    faded(prog(t, from('used') + 0.9, 0.6) * (1 - threads), () =>
      text('dots: a skip    loops: extra DNA    arrows: inverted DNA    gold: exons', x + w - 40, y + 60, { size: 26, color: C.soft, align: 'right' }))
    faded(prog(t, says('used', 'folds the'), 0.6) * (1 - threads), () => {
      text('graph-fold', x + 70, y + 680, { size: 32, weight: 700 })
      text('The library that folds small differences into the', x + 70, y + 726, { size: 26, color: C.soft })
      text('reference, so that the large ones stand out.', x + 70, y + 762, { size: 26, color: C.soft })
    })
    faded(threads, () => {
      picture(threadShot, THREAD_LABELS)
      text('here, each color is one haplotype', x + w - 40, y + 60, { size: 30, weight: 600, color: C.soft, align: 'right' })
    })
  })
}

// the address comes once the threads have been looked at, and nobody speaks over it
const END = to('threads') + 2
function ending(t) {
  const begin = END + 0.1
  faded(prog(t, begin, 0.8), () => {
    const k = prog(t, begin + 0.2, 1.6)
    ribbon(960 - 560 * k, 960 + 560 * k, 420, 14, ...WINDOW)
    text('github.com/GMOD/gfa-to-tabix', 960, 540, { size: 60, weight: 700, align: 'center' })
  })
}

export const scenes = [wholeGraph, unplaced, detour, turned, people, header, routeParts, strip, locus, tabixRows, tabixFile, inFull, asNumbers, tradeoffs, oneFile, browser, jbrowse, ending, title]
export { BG, timing }

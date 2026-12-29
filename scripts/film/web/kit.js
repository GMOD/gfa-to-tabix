// Drawing and timing helpers. Everything is a function of the time t, so any frame can be drawn alone.
export const canvas = document.getElementById('film')
export const ctx = canvas.getContext('2d')

export const C = {
  bg: '#ffffff', ink: '#1d2733', soft: '#5d6b7a', faint: '#c4cdd6', hair: '#e4e9ee',
  piece: '#e3e8ee', pieceEdge: '#b4bfcb', route: '#6d8197', own: '#3f74b8', red: '#c8232c',
  gene: '#c98a06', lit: '#ffdf94', litEdge: '#a86c00', tileA: '#eef3f8', tileB: '#f8f3e8',
}
export const X0 = 230
export const X1 = 1800

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, k) => a + (b - a) * k
export const smooth = k => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2)
export const settle = k => 1 - (1 - k) ** 4
export const prog = (t, start, seconds, ease = smooth) => ease(clamp((t - start) / seconds))
// 1 between two times, with a fade at each
export const during = (t, from, to, fade = 0.6) => Math.min(prog(t, from, fade), 1 - prog(t, to - fade, fade))

export const rainbow = (f, alpha = 1) => `hsla(${clamp(f) * 300}, 78%, 47%, ${alpha})`
export const count = n => Math.round(n).toLocaleString('en-US')
export const sizeText = b =>
  b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${Math.round(b / 1e6)} MB` : b >= 1e4 ? `${Math.round(b / 1e3)} KB` : `${(b / 1e3).toFixed(1)} KB`

export function faded(alpha, draw) {
  if (alpha <= 0.002) return
  ctx.save()
  ctx.globalAlpha *= alpha
  draw()
  ctx.restore()
}
export function text(s, x, y, { size = 26, weight = 450, color = C.ink, align = 'left', base = 'middle' } = {}) {
  ctx.font = `${weight} ${size}px Film`
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = base
  ctx.fillText(s, x, y)
}
export function box(x, y, w, h, r, { fill, stroke, width = 2 } = {}) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2))
  if (fill) { ctx.fillStyle = fill; ctx.fill() }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke() }
}
export function line(points, color, width, { dash, cap = 'round' } = {}) {
  if (points.length < 2) return
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = cap
  ctx.lineJoin = 'round'
  ctx.setLineDash(dash ?? [])
  ctx.stroke()
  ctx.setLineDash([])
}
// an arch from one x to another over y, its feet rounded
export const arch = (xa, xb, y, height, n = 60) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n
    return [lerp(xa, xb, k), y - height * Math.sin(Math.PI * k) ** 0.72]
  })
// the first part of a line, for one that is drawn on
export function upTo(points, k) {
  const at = clamp(k) * (points.length - 1)
  const i = Math.floor(at)
  const next = points[i + 1]
  return next ? [...points.slice(0, i + 1), [lerp(points[i][0], next[0], at - i), lerp(points[i][1], next[1], at - i)]] : points
}
export function arrow(points, color, width = 3) {
  line(points, color, width)
  const [a, b] = points.slice(-2)
  const turn = Math.atan2(b[1] - a[1], b[0] - a[0])
  ctx.beginPath()
  for (const side of [2.6, 0, -2.6]) ctx.lineTo(b[0] + (side ? 15 : 3) * Math.cos(turn + side), b[1] + (side ? 15 : 3) * Math.sin(turn + side))
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

// a smooth line between two points that leaves and arrives in the directions given
export const curve = (a, b, c, d, n = 40) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n
    const j = 1 - k
    return [0, 1].map(v => j ** 3 * a[v] + 3 * j * j * k * b[v] + 3 * j * k * k * c[v] + k ** 3 * d[v])
  })

// the narration as captions, a sentence at a time
export function captioner(timing) {
  const captions = timing.cues.flatMap(c => {
    let done = 0
    return c.text.split(/(?<=[.?!])\s+/).map(s => {
      const start = c.start + ((c.end - c.start) * done) / c.text.length
      done += s.length + 1
      return { text: s, start, end: Math.min(c.end + 0.35, c.start + ((c.end - c.start) * done) / c.text.length) }
    })
  })
  return t => {
    const now = captions.find(c => t >= c.start - 0.05 && t < c.end)
    if (!now) return
    const shown = Math.min(prog(t, now.start - 0.05, 0.12), 1 - prog(t, now.end - 0.1, 0.1))
    ctx.font = '500 34px Film'
    const words = now.text.split(' ')
    const wide = s => ctx.measureText(s).width
    // one line, or two broken where they come out most even
    const breaks = words.map((_, i) => [words.slice(0, i).join(' '), words.slice(i).join(' ')])
    const lines =
      wide(now.text) <= 1360 ? [now.text] : breaks.reduce((a, b) => (Math.max(...b.map(wide)) < Math.max(...a.map(wide)) ? b : a))
    faded(shown, () => lines.forEach((l, i) => text(l, 960, 984 + (i - (lines.length - 1) / 2) * 44, { size: 34, weight: 500, align: 'center' })))
  }
}
// draws a film's scenes at a time, and tells render.mjs it is ready. `load` fetches what a time needs beforehand
export async function play(timing, scenes, background = C.bg, load = undefined) {
  window.draw = async t => {
    await load?.(t)
    ctx.setTransform(canvas.width / 1920, 0, 0, canvas.width / 1920, 0, 0)
    ctx.globalAlpha = 1
    ctx.fillStyle = background
    ctx.fillRect(0, 0, 1920, 1080)
    for (const scene of scenes) scene(t)
  }
  window.film = { seconds: timing.seconds }
  await window.draw(0)
  window.ready = true
}

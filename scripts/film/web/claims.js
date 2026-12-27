// The second film: what has to hold before a jump is called a deletion or a turn an inversion, and how we
// check. Counts, places and directions come from data/*.json, which count-copies.mjs, trace-claims.mjs and
// board.py write; this file says when and how they move.
import {
  C, X0, X1, arch, arrow, box, captioner, clamp, count, ctx, curve, during, faded, lerp, line, play, prog, settle,
  smooth, text, upTo,
} from './kit.js'

const load = name => fetch(`data/${name}.json`).then(r => r.json())
const [copies, claims, board, table, fcgr, timing] = await Promise.all(
  ['copies', 'claims', 'board', 'table', 'fcgr', 'timing-claims'].map(load),
)
await document.fonts.load('500 20px Film')
const cue = Object.fromEntries(timing.cues.map(c => [c.id, c]))
const from = id => cue[id].start
const to = id => cue[id].end
// a moment part of the way through a line
const at = (id, k) => lerp(from(id), to(id), k)
// about when the narrator comes to some words of a line
const when = (id, words) => {
  const i = cue[id].text.indexOf(words)
  if (i < 0) throw new Error(`"${words}" is not in the line ${id}`)
  return at(id, i / cue[id].text.length)
}
const everyone = { ...copies }
for (const name of Object.keys(copies)) if (copies[name].chromosomes) copies[name] = { ...copies[name], chromosomes: copies[name].chromosomes.filter(c => c.name !== 'CHM13#0') }
for (const turn of claims.turns) turn.chromosomes = turn.chromosomes.filter(c => c.name !== 'CHM13#0')
const TURN = '#7a4fb5'
const AMBER = '#b57a00'
const mb = n => `${(n / 1e6).toFixed(1)} million`
const span = (a, b) => bp => X0 + ((bp - a) / (b - a)) * (X1 - X0)

function title(t) {
  faded(during(t, 0.15, 3.3, 0.6), () => text('When is it really a deletion?', 960, 520, { size: 84, weight: 700, align: 'center' }))
}

// ---------------------------------------------------------------- a jump

const UGT = [68_508_114, 68_625_427]
function jump(t) {
  const alpha = during(t, from('jump') - 0.1, from('ask') + 0.4, 0.7)
  faded(alpha, () => {
    const x = span(68_460_000, 68_675_000)
    const [a, b] = UGT.map(x)
    const y = 600
    const doubt = prog(t, at('claim', 0.35), 0.8)
    box(X0, y - 34, a - X0 - 5, 68, 10, { fill: C.piece, stroke: C.pieceEdge })
    box(b + 5, y - 34, X1 - b - 5, 68, 10, { fill: C.piece, stroke: C.pieceEdge })
    box(a + 5, y - 34, b - a - 10, 68, 10, { fill: C.piece, stroke: C.pieceEdge })
    faded(doubt, () => {
      box(a + 5, y - 34, b - a - 10, 68, 10, { fill: '#fff' })
      ctx.setLineDash([12, 10])
      box(a + 5, y - 34, b - a - 10, 68, 10, { stroke: C.red, width: 3 })
      ctx.setLineDash([])
      text('gone?', (a + b) / 2, y, { size: 36, weight: 700, color: C.red, align: 'center' })
    })
    text('reference', X0 - 24, y, { size: 26, weight: 650, color: C.soft, align: 'right' })
    // routes, with something running along each so that it reads as a way through
    const over = [[X0, y - 14], [a, y - 14], ...arch(a, b, y - 60, 230), [b, y - 14], [X1, y - 14]]
    const through = [[X0, y + 14], [X1, y + 14]]
    const on = prog(t, from('jump') + 0.7, 1.6)
    faded(1 - doubt * 0.85, () => line(upTo(through, on), C.route, 7))
    const red = prog(t, at('jump', 0.55), 1.8)
    if (red > 0) line(upTo(over, red), C.red, 8)
    faded(prog(t, at('jump', 0.55) + 1.4, 0.6), () => text('a jump', (a + b) / 2, y - 332, { size: 40, weight: 700, color: C.red, align: 'center' }))
  })
}

// ---------------------------------------------------------------- each chromosome, and its copies

const PLACES = { ugt: 'UGT2B17', globin: 'HBG' }
const ordered = Object.fromEntries(
  Object.entries(copies).filter(([, l]) => l.chromosomes).map(([name, l]) => [name, [...l.chromosomes].sort((a, b) => b.jumps - a.jumps || b.copies - a.copies)]),
)
const ROWS = 10
const CELL = { w: 28, h: 56, s: 15 }
function spot(name, i, split) {
  const all = ordered[name]
  const n = all.filter(c => c.jumps).length
  const wide = Math.ceil(all.length / ROWS)
  const [colsL, colsR] = [Math.ceil(n / ROWS), Math.ceil((all.length - n) / ROWS)]
  const gap = 120
  const left = 960 - ((colsL + colsR) * CELL.w + gap) / 2
  const one = [960 - (wide * CELL.w) / 2 + Math.floor(i / ROWS) * CELL.w, 268 + (i % ROWS) * CELL.h]
  const k = i < n ? i : i - n
  const two = [left + (i < n ? 0 : colsL * CELL.w + gap) + Math.floor(k / ROWS) * CELL.w, 268 + (k % ROWS) * CELL.h]
  return { x: lerp(one[0], two[0], split), y: lerp(one[1], two[1], split), left, colsL, colsR, gap }
}
function squares(name, t, { split, fill, label, note }) {
  const all = ordered[name]
  const ref = copies[name].copies
  const n = all.filter(c => c.jumps).length
  all.forEach((c, i) => {
    const p = spot(name, i, split)
    const k = fill(p.x)
    for (let s = 0; s < Math.max(ref, c.copies); s++) {
      const y = p.y + 34 - s * (CELL.s + 3)
      if (s < c.copies) box(p.x, y, CELL.s, CELL.s, 2, { fill: k > 0 ? C.route : '#e3e8ee' })
      else if (k > 0) box(p.x + 1, y + 1, CELL.s - 2, CELL.s - 2, 2, { fill: '#fff', stroke: C.red, width: 2.4 })
      else box(p.x, y, CELL.s, CELL.s, 2, { fill: '#e3e8ee' })
    }
  })
  const p = spot(name, 0, 1)
  const [lx, rx] = [p.left + (p.colsL * CELL.w) / 2 - 6, p.left + (p.colsL + p.colsR / 2) * CELL.w + p.gap - 6]
  faded(split, () => {
    line(arch(lx - 150, lx - 60, 176, 44, 24), C.red, 6)
    text(`${count(n)} jump`, lx - 34, 158, { size: 50, weight: 700 })
    line([[rx - 150, 176], [rx - 60, 176]], C.route, 6)
    text(`${count(all.length - n)} don’t`, rx - 34, 158, { size: 50, weight: 700 })
  })
  faded(note, () => {
    const lost = all.filter(c => c.jumps && c.copies < ref).length
    const kept = n - lost
    text(ref === 1 ? `${kept || 'none'} ${kept ? 'have it' : 'has it'} there` : `${lost} have lost a copy`, lx, 872, { size: 36, weight: 700, color: C.red, align: 'center' })
    text(ref === 1 ? 'all have it there' : 'none has lost one', rx, 872, { size: 36, weight: 650, color: C.route, align: 'center' })
  })
  if (ref > 1) {
    faded(label, () => {
      text('each column is a chromosome,', 1800, 52, { size: 25, color: C.soft, align: 'right' })
      text('each square a copy', 1800, 84, { size: 25, color: C.soft, align: 'right' })
    })
  }
  faded(label, () => text(name === 'HBG' ? 'fetal globin genes' : name, 120, 66, { size: 40, weight: 700, color: '#8a5d00' }))
}
function chromosomes(t) {
  faded(during(t, from('ask') + 0.1, from('globin') + 0.2, 0.7), () => {
    const split = prog(t, from('ugt') + 1.6, 1.4)
    const wave = x => prog(t, at('ask', 0.5) + ((x - 400) / 1100) * 2.4, 0.3)
    squares('UGT2B17', t, { split, fill: wave, label: prog(t, from('ugt'), 0.5), note: prog(t, at('ugt', 0.55), 0.6) })
    faded(during(t, from('ask') + 0.6, from('ugt') + 1.4, 0.5), () => {
      text('462 chromosomes', 960, 150, { size: 50, weight: 700, align: 'center' })
      box(700, 864, 17, 17, 2, { fill: C.route })
      text('has a copy', 730, 873, { size: 30, color: C.soft })
      box(990, 865, 15, 15, 2, { fill: '#fff', stroke: C.red, width: 2.4 })
      text('has lost it', 1018, 873, { size: 30, color: C.soft })
    })
    faded(prog(t, to('ugt') - 1.3, 0.6), () => stamp('deletion', 1690, 66, C.red))
  })
  faded(during(t, from('globin') + 0.2, from('beside') + 0.4, 0.7), () => {
    squares('HBG', t, {
      split: 1,
      fill: x => prog(t, at('globin', 0.42) + ((x - 300) / 1300) * 1.6, 0.3),
      label: 1,
      note: prog(t, at('globin', 0.84), 0.6),
    })
  })
}
function stamp(word, x, y, color) {
  ctx.font = '700 38px Film'
  const w = ctx.measureText(word).width + 48
  box(x - w / 2, y - 32, w, 64, 8, { stroke: color, width: 4, fill: '#fff' })
  text(word, x, y + 1, { size: 38, weight: 700, color, align: 'center' })
}

// ---------------------------------------------------------------- why the globin jump loses nothing

function beside(t) {
  faded(during(t, from('beside') + 0.1, from('fcgr') + 0.2, 0.5), () => {
    const [a, b] = [5_249_062, 5_253_982]
    const eg = claims.beside.find(c => c.own)
    const x = span(5_243_500, 5_262_000)
    const y = 470
    const back = b + eg.after
    text('reference', X0 - 24, y, { size: 26, weight: 650, color: C.soft, align: 'right' })
    line([[X0, y], [X1, y]], C.pieceEdge, 14, { cap: 'butt' })
    for (const [name, s, e] of [['HBG1', 5_248_269, 5_249_857], ['HBG2', 5_253_188, 5_254_781]]) {
      box(x(s), y + 16, x(e) - x(s), 26, 3, { fill: C.gene })
      text(name, x(s) - 12, y + 62, { size: 28, weight: 650, color: '#8a5d00' })
    }
    text('fetal globin genes', 120, 66, { size: 40, weight: 700, color: '#8a5d00' })
    const top = arch(x(a), x(b), y - 26, 150)
    const over = [[X0, y], [x(a), y], ...top, [x(b), y], [x(back), y]]
    line(upTo(over, prog(t, from('beside') + 0.3, 1.7)), C.red, 8)
    faded(prog(t, from('beside') + 1.3, 0.5), () => text(`skips ${count(b - a)} letters`, (x(a) + x(b)) / 2, y - 206, { size: 30, weight: 650, color: C.red, align: 'center' }))
    // its own copy at the same scale, between leaving the reference and coming back at one place
    const own = prog(t, at('beside', 0.42), 1.3)
    const [l, r, oy] = [x(back) + 40, x(back + eg.own) + 40, 730]
    if (own > 0) {
      line(upTo(curve([x(back), y], [x(back), y + 170], [l - 60, oy], [l, oy]), clamp(own * 2.5)), C.own, 8)
      if (own > 0.4) box(l, oy - 22, (r - l) * clamp((own - 0.4) / 0.6), 44, 4, { fill: C.own })
      if (own >= 1) {
        line(curve([r, oy], [r + 90, oy], [x(back) + 150, y + 190], [x(back) + 10, y]), C.own, 8)
        line([[x(back) + 10, y], [X1, y]], C.red, 8)
      }
      faded(prog(t, at('beside', 0.42) + 0.8, 0.5), () => text(`sets down ${count(eg.own)} of its own`, (l + r) / 2, oy + 58, { size: 30, weight: 650, color: C.own, align: 'center' }))
    }
  })
}

// ---------------------------------------------------------------- one jump, two different losses

// the page's own colors for the two
const GENE = { FCGR3A: '#e8590c', FCGR3B: '#12306b' }
const has = (c, gene) => c.genes.includes(gene)
const whole = fcgr.chromosomes.filter(c => !c.split)
const LACKS = [
  { gene: 'FCGR3B', of: whole.filter(c => has(c, 'FCGR3A') && !has(c, 'FCGR3B')), says: '36 of the 41' },
  { gene: 'FCGR3A', of: whole.filter(c => !has(c, 'FCGR3A') && has(c, 'FCGR3B')), says: 'Four do lack' },
]
// what the first lack, by HG03540#2's contig, one of them (jb2hubs known-places.tsv), and what the second lack, the jump
const GONE = { FCGR3B: [161_568_888, 161_650_718], FCGR3A: [fcgr.start, fcgr.end] }
function wrongPlace(t) {
  faded(during(t, from('fcgr') + 0.1, from('gap') + 0.2, 0.5), () => {
    const x = span(161_497_000, 161_687_000)
    const [a, b] = [fcgr.start, fcgr.end].map(x)
    const y = 370
    const strip = (y0, tall, gone) => {
      const parts = gone ? [[X0, x(gone[0])], [x(gone[1]), X1]] : [[X0, X1]]
      for (const [p, q] of parts) line([[p, y0], [q, y0]], C.pieceEdge, 10, { cap: 'butt' })
      for (const g of fcgr.genes) {
        // a gene the loss runs into is drawn as far as it is left
        const [s, e] = gone && g.end > gone[0] && g.start < gone[1] ? (g.start < gone[0] ? [g.start, gone[0]] : g.end > gone[1] ? [gone[1], g.end] : []) : [g.start, g.end]
        if (s) box(x(s), y0 - tall / 2, x(e) - x(s), tall, 4, { fill: GENE[g.name] ?? '#c3cad2' })
      }
    }
    text('reference', X0 - 24, y, { size: 26, weight: 650, color: C.soft, align: 'right' })
    strip(y, 56)
    faded(prog(t, when('fcgr', 'The genes'), 0.5), () => {
      for (const g of fcgr.genes) if (GENE[g.name]) text(g.name, (x(g.start) + x(g.end)) / 2, y + 62, { size: 34, weight: 700, color: GENE[g.name], align: 'center' })
      text('gray: other genes', X1, y + 62, { size: 26, color: C.soft, align: 'right' })
    })
    // the page has no graph here, so the jump goes when the narrator says so
    faded(1 - prog(t, when('rows', 'So the page'), 0.9), () => {
      line(upTo(arch(a, b, y - 42, 150), prog(t, when('fcgr', 'Here 41'), 1.6)), C.red, 8)
      faded(prog(t, when('fcgr', 'Here 41') + 1, 0.5), () => text(`${count(fcgr.chromosomes.length)} make this jump`, (a + b) / 2, y - 232, { size: 40, weight: 700, color: C.red, align: 'center' }))
    })
    LACKS.forEach(({ gene, of, says }, i) => {
      const oy = 590 + i * 150
      faded(prog(t, when('named', says), 0.6), () => {
        text(count(of.length), X0 - 24, oy - 16, { size: 54, weight: 700, align: 'right' })
        text(`lack ${gene}`, X0 - 24, oy + 30, { size: 26, weight: 700, color: GENE[gene], align: 'right' })
        strip(oy, 56, GONE[gene])
        const [p, q] = GONE[gene].map(x)
        ctx.setLineDash([12, 10])
        box(p + 4, oy - 36, q - p - 8, 72, 8, { stroke: C.red, width: 3 })
        ctx.setLineDash([])
        text('gone', (p + q) / 2, oy, { size: 32, weight: 700, color: C.red, align: 'center' })
      })
    })
    const split = fcgr.chromosomes.length - whole.length
    faded(prog(t, when('named', 'The last'), 0.6), () => {
      text(`and ${split} in two pieces: can’t say`, X0, 862, { size: 30, weight: 600, color: C.soft })
    })
  })
}

// ---------------------------------------------------------------- a hole, and a break

function hole(t) {
  faded(during(t, from('gap') + 0.2, from('break') + 0.25, 0.45), () => {
    const g = claims.gap
    const x = span(g.start - 900_000, g.end + 900_000)
    const [a, b] = [x(g.start), x(g.end)]
    const y = 430
    text('reference', X0 - 24, y, { size: 26, weight: 650, color: C.soft, align: 'right' })
    line([[X0, y], [X1, y]], C.pieceEdge, 14, { cap: 'butt' })
    line(upTo(arch(a, b, y - 14, 190), prog(t, from('gap') + 0.7, 1.5)), C.red, 8)
    faded(prog(t, at('gap', 0.32), 0.5), () => text(`${mb(g.end - g.start)} letters`, (a + b) / 2, y - 246, { size: 36, weight: 700, color: C.red, align: 'center' }))
    const show = prog(t, at('gap', 0.52), 0.8)
    faded(show, () => {
      const oy = 690
      text('its own DNA', X0 - 24, oy, { size: 26, weight: 650, color: C.route, align: 'right' })
      line([[X0, oy], [640, oy]], C.route, 14, { cap: 'butt' })
      line([[1380, oy], [X1, oy]], C.route, 14, { cap: 'butt' })
      for (const [p, q] of [[a, 640], [b, 1380]]) line([[p, y + 14], [q, oy - 14]], C.faint, 2.5, { dash: [4, 9] })
      const n = 24
      for (let i = 0; i < n; i++) faded(prog(t, at('gap', 0.55) + i * 0.05, 0.25), () => text('N', 664 + (i * 692) / (n - 1), oy, { size: 40, weight: 700, color: AMBER, align: 'center' }))
      faded(prog(t, at('gap', 0.84), 0.5), () => text('N: never read', 1010, oy + 74, { size: 32, weight: 650, color: AMBER, align: 'center' }))
    })
  })
}
function breaks(t) {
  faded(during(t, from('break') + 0.2, from('rule') + 0.25, 0.45), () => {
    const g = claims.break
    const x = span(0, g.chromBp)
    const [a, b] = [x(g.start), x(g.end)]
    const y = 440
    text('mouse X', X0 - 24, y, { size: 26, weight: 650, color: C.soft, align: 'right' })
    box(X0, y - 17, X1 - X0, 34, 17, { fill: C.piece, stroke: C.pieceEdge })
    const gone = prog(t, at('break', 0.76), 1)
    faded(1 - gone * 0.86, () => {
      line(upTo(arch(a, b, y - 26, 200), prog(t, at('break', 0.24), 1.7)), C.red, 8, { dash: gone > 0 ? [6, 6 + gone * 26] : undefined })
      faded(prog(t, at('break', 0.42), 0.5), () => text(`over ${Math.floor((g.end - g.start) / 1e6)} million letters`, (a + b) / 2, y - 258, { size: 36, weight: 700, color: C.red, align: 'center' }))
    })
    const show = prog(t, at('break', 0.78), 0.8)
    faded(show, () => {
      const oy = 700
      text('its own DNA', X0 - 24, oy, { size: 26, weight: 650, color: C.route, align: 'right' })
      const m = 960
      const apart = 26 * prog(t, at('break', 0.86), 0.6)
      // the contig runs against the reference here, and is written from its other end so that no line crosses
      line([[430, oy], [m - 6 - apart, oy]], C.route, 16, { cap: 'butt' })
      line([[m + 6 + apart, oy], [1490, oy]], C.route, 16, { cap: 'butt' })
      text('matches here', 700, oy + 52, { size: 28, color: C.soft, align: 'center', weight: 600 })
      text('and here', 1230, oy + 52, { size: 28, color: C.soft, align: 'center', weight: 600 })
      for (const [p, q] of [[a, 700], [b, 1230]]) line([[p, y + 20], [q, oy - 14]], C.route, 3, { dash: [4, 9] })
      faded(prog(t, at('break', 0.88), 0.5), () => text('no match spans the jump', 960, oy - 96, { size: 30, weight: 650, color: C.red, align: 'center' }))
    })
  })
}

// ---------------------------------------------------------------- the four tests

const TESTS = [
  ['One unbroken match spans the jump', 'One unbroken match'],
  ['No gap in the assembly or the reference', 'with no gap'],
  ['It runs the same way on both sides', 'Then the chromosome'],
  ['No extra copy makes up for it', 'no extra copy'],
]
function sign(i, x, y) {
  const c = C.route
  if (i === 0) line([[x - 50, y + 16], [x - 26, y + 16], ...arch(x - 26, x + 26, y + 6, 32, 20), [x + 26, y + 16], [x + 50, y + 16]], c, 6)
  if (i === 1) { line([[x - 50, y], [x - 20, y]], c, 8, { cap: 'butt' }); line([[x + 20, y], [x + 50, y]], c, 8, { cap: 'butt' }); text('N', x, y, { size: 30, weight: 700, color: AMBER, align: 'center' }) }
  if (i === 2) { arrow([[x - 50, y], [x - 12, y]], c, 6); arrow([[x + 8, y], [x + 46, y]], c, 6) }
  if (i === 3) { box(x - 17, y - 17, 34, 34, 4, { fill: C.own }); line([[x - 30, y + 26], [x + 30, y - 26]], C.red, 6) }
}
function rule(t) {
  faded(during(t, from('rule') + 0.2, from('turned') + 0.25, 0.45), () => {
    text('four tests, put to the graph', 230, 120, { size: 46, weight: 700 })
    TESTS.forEach(([words, said], i) => {
      const y = 232 + i * 104 + (i > 1 ? 56 : 0)
      faded(prog(t, when('rule', said), 0.5), () => {
        sign(i, 290, y)
        text(words, 380, y, { size: 36, weight: 600 })
      })
    })
    const outcome = (y, said, draw) =>
      faded(prog(t, when('rule', said), 0.5), () => {
        line([[1190, y - 78], [1214, y - 78], [1214, y + 78], [1190, y + 78]], C.faint, 4)
        text('if not', 1250, y, { size: 30, color: C.soft })
        draw(1500, y)
      })
    outcome(284, 'If not, we say nothing', (x, y) => text('we say nothing', x, y, { size: 36, weight: 700, color: C.soft, align: 'center' }))
    outcome(548, 'If not, or', (x, y) => stamp('skips', x, y, C.route))
    faded(prog(t, when('rule', 'or if the view'), 0.5), () => text('or the view ends too soon to tell', 1500, 626, { size: 28, color: C.soft, align: 'center' }))
    faded(prog(t, to('rule') - 0.2, 0.5), () => {
      line([[230, 700], [1690, 700]], C.hair, 3)
      text('all four hold', 380, 780, { size: 36, weight: 600 })
      stamp('deletion', 1500, 780, C.red)
    })
  })
}

// ---------------------------------------------------------------- inversions

// chevrons that run along a stretch, the way it is read
function flow(t, xa, xb, y0, y1, dir, color, { pitch = 74, rows = Math.max(1, Math.round((y1 - y0) / 30)), size = 9, width = 3.2 } = {}) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(xa, y0, xb - xa, y1 - y0)
  ctx.clip()
  ctx.beginPath()
  for (let r = 0; r < rows; r++) {
    const y = y0 + ((r + 0.5) * (y1 - y0)) / rows
    const s = Math.min(size, ((y1 - y0) / rows) * 0.34)
    const shift = (((dir * t * 70 + r * 31) % pitch) + pitch) % pitch
    for (let x = xa - pitch + shift; x < xb + pitch; x += pitch) {
      ctx.moveTo(x - dir * s, y - s)
      ctx.lineTo(x, y)
      ctx.lineTo(x - dir * s, y + s)
    }
  }
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke()
  ctx.restore()
}
function turnBand(t, turn, x, [y0, y1], { inside = 1, seen = 1 }) {
  const back = turn.chromosomes.filter(c => c.back[1] > 0.5).length
  const all = turn.chromosomes.length
  const step = (y1 - y0) / all
  const [a, b, c, d] = [turn.from, turn.start, turn.end, turn.to].map(x)
  const cut = y0 + (all - back) * step
  const edge = lerp(a, d, seen)
  const fill = (p, q, r0, r1, color) => { if (Math.min(q, edge) > p) { ctx.fillStyle = color; ctx.fillRect(p, r0, Math.min(q, edge) - p, r1 - r0) } }
  fill(a, d, y0, y1, '#e6ebf1')
  if (inside > 0) faded(inside, () => fill(b, c, cut, y1, '#e2d8f3'))
  // a hairline between chromosomes, so that the block reads as many
  ctx.fillStyle = 'rgba(255,255,255,.75)'
  for (let i = 1; i < all; i++) ctx.fillRect(a, y0 + i * step - 0.3, edge - a, Math.min(0.6, step * 0.3))
  flow(t, a, Math.min(b, edge), y0, y1, 1, C.route)
  if (edge > c) flow(t, c, Math.min(d, edge), y0, y1, 1, C.route)
  if (edge > b) {
    flow(t, b, Math.min(c, edge), y0, cut, 1, C.route)
    faded(inside, () => flow(t, b, Math.min(c, edge), cut, y1, -1, TURN))
    faded(1 - inside, () => flow(t, b, Math.min(c, edge), cut, y1, 1, C.route))
  }
  for (const e of [b, c]) if (e < edge) faded(inside, () => line([[e, y0 - 14], [e, y1 + 14]], C.ink, 2.5, { dash: [8, 8] }))
  return { cut, back, all }
}
function turned(t) {
  const turn = claims.turns[0]
  const x = span(turn.from, turn.to)
  faded(during(t, from('turned') + 0.2, from('sides') + 0.25, 0.45), () => {
    const inside = prog(t, at('turned', 0.68), 0.7)
    const { cut, back, all } = turnBand(t, turn, x, [250, 850], { seen: prog(t, from('turned') + 0.8, 1.8), inside })
    for (const [name, s, e] of [['FLNA', 154_348_530, 154_374_634], ['EMD', 154_379_294, 154_381_523]]) {
      box(x(s), 180, x(e) - x(s), 26, 3, { fill: C.gene })
      text(name, (x(s) + x(e)) / 2, 152, { size: 28, weight: 650, color: '#8a5d00', align: 'center' })
    }
    faded(1 - inside, () => { text(count(all), X0 - 24, 540, { size: 50, weight: 700, align: 'right' }) })
    faded(inside, () => {
      text(count(all - back), X0 - 24, (250 + cut) / 2, { size: 50, weight: 700, color: C.route, align: 'right' })
      text(count(back), X0 - 24, (cut + 850) / 2 - 14, { size: 50, weight: 700, color: TURN, align: 'right' })
      text('backwards', X0 - 24, (cut + 850) / 2 + 30, { size: 28, weight: 650, color: TURN, align: 'right' })
    })
  })
}
function sides(t) {
  faded(during(t, from('sides') + 0.2, from('odd') + 0.25, 0.45), () => {
    // one chromosome, written from its other end and then from this one
    const k = prog(t, at('sides', 0.45), 1.6)
    const flip = Math.cos(Math.PI * (1 - k))
    const y = 520
    const w = 1300
    ctx.save()
    ctx.translate(960, y)
    ctx.scale(Math.abs(flip) < 0.02 ? 0.02 : flip, 1)
    const [a, b, c, d] = [-w / 2, -w * 0.18, w * 0.2, w / 2]
    ctx.fillStyle = '#e6ebf1'
    ctx.fillRect(a, -46, w, 92)
    ctx.fillStyle = '#e2d8f3'
    ctx.fillRect(b, -46, c - b, 92)
    flow(t, a, b, -46, 46, 1, C.route, { rows: 2, size: 14, width: 5 })
    flow(t, b, c, -46, 46, -1, TURN, { rows: 2, size: 14, width: 5 })
    flow(t, c, d, -46, 46, 1, C.route, { rows: 2, size: 14, width: 5 })
    ctx.restore()
    faded(1 - prog(t, at('sides', 0.45), 0.5), () => text('the same chromosome, written from its other end', 960, 660, { size: 34, weight: 600, align: 'center' }))
    faded(prog(t, at('sides', 0.45) + 1.2, 0.6), () => text('either way, the middle runs against both sides', 960, 660, { size: 34, weight: 600, align: 'center' }))
  })
}
function odd(t) {
  const turn = claims.turns[1]
  const x = span(turn.from, turn.to)
  faded(during(t, from('odd') + 0.2, from('ends') + 0.25, 0.45), () => {
    const { cut, back } = turnBand(t, turn, x, [230, 850], { seen: prog(t, from('odd') + 0.4, 1.4) })
    text('CTRB1', 120, 96, { size: 40, weight: 700, color: '#8a5d00' })
    faded(prog(t, at('odd', 0.5), 0.6), () => {
      text(count(back), X0 - 24, (cut + 850) / 2 - 14, { size: 50, weight: 700, color: TURN, align: 'right' })
      text('backwards', X0 - 24, (cut + 850) / 2 + 30, { size: 28, weight: 650, color: TURN, align: 'right' })
    })
    faded(prog(t, at('odd', 0.74), 0.6), () => {
      text('both references', X0 - 20, 232, { size: 23, weight: 650, color: C.ink, align: 'right' })
      text(`and these ${turn.chromosomes.length - back}`, X0 - 20, 262, { size: 23, color: C.soft, align: 'right' })
    })
  })
}
const REPEATS = board.repeats
function ends(t) {
  const turn = claims.turns[0]
  const x = span(154_329_000, 154_403_000)
  faded(during(t, from('ends') + 0.2, from('circular') + 0.25, 0.45), () => {
    const y = 500
    text('FLNA and EMD', 120, 96, { size: 40, weight: 700, color: '#8a5d00' })
    text('the same repeat, facing the other way', 960, y + 200, { size: 28, color: C.soft, align: 'center' })
    ctx.fillStyle = '#e6ebf1'
    ctx.fillRect(X0, y - 40, X1 - X0, 80)
    ctx.fillStyle = '#e2d8f3'
    ctx.fillRect(x(turn.start), y - 40, x(turn.end) - x(turn.start), 80)
    flow(t, x(turn.start), x(turn.end), y - 40, y + 40, -1, TURN, { rows: 2, size: 13, width: 4.5 })
    // the repeat, once each way round
    const shown = prog(t, at('ends', 0.2), 0.7)
    REPEATS.forEach(([s, e], i) => {
      const [p, q] = [x(s), x(e)]
      faded(shown, () => {
        ctx.beginPath()
        const tip = 34
        const pts = i ? [[q, y - 40], [p + tip, y - 40], [p, y], [p + tip, y + 40], [q, y + 40]] : [[p, y - 40], [q - tip, y - 40], [q, y], [q - tip, y + 40], [p, y + 40]]
        pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)))
        ctx.closePath()
        ctx.fillStyle = '#f2d49a'
        ctx.fill()
        ctx.strokeStyle = AMBER
        ctx.lineWidth = 3
        ctx.stroke()
        text(`${count(e - s)} letters`, (p + q) / 2, y - 72, { size: 28, weight: 650, color: AMBER, align: 'center' })
      })
      // where it could have turned
      const roam = prog(t, at('ends', 0.52), 0.6)
      faded(roam, () => {
        const swing = 0.5 + 0.5 * Math.sin((t - at('ends', 0.52)) * 1.5 + i * 1.2)
        const gx = lerp(p + 6, q - 6, swing)
        line([[gx, y - 54], [gx, y + 54]], AMBER, 5)
        line([[p, y + 84], [q, y + 84]], AMBER, 4)
        for (const e2 of [p, q]) line([[e2, y + 74], [e2, y + 94]], AMBER, 4)
        text('somewhere in here', (p + q) / 2, y + 120, { size: 28, weight: 650, color: AMBER, align: 'center' })
      })
    })
    faded(prog(t, at('ends', 0.87), 0.5), () => {
      for (const e of [turn.start, turn.end]) line([[x(e), y - 130], [x(e), y + 60]], C.ink, 5)
      line([[x(turn.start), y - 130], [x(turn.end), y - 130]], C.ink, 3)
      text('where we draw it', (x(turn.start) + x(turn.end)) / 2, y - 158, { size: 30, weight: 650, align: 'center' })
    })
  })
}

// ---------------------------------------------------------------- what may be used as a check

function circular(t) {
  faded(during(t, from('circular') + 0.2, from('five') + 0.25, 0.45), () => {
    const node = (name, x, y, w, on, { stroke = C.pieceEdge, fill = '#fff', color = C.ink } = {}) =>
      faded(on, () => {
        box(x - w / 2, y - 44, w, 88, 12, { fill, stroke, width: 3 })
        text(name, x, y, { size: 34, weight: 650, align: 'center', color })
      })
    const on = k => prog(t, at('circular', k), 0.6)
    const [seq, graph, picture, genes] = [[330, 500], [800, 330], [1560, 330], [1180, 560]]
    const bad = prog(t, at('circular', 0.56), 0.6)
    node('assemblies', ...seq, 290, on(0))
    faded(on(0.03), () => arrow(curve([480, 480], [560, 440], [560, 340], [672, 332]), C.route, 5))
    node('graph', ...graph, 230, on(0.03))
    faded(on(0.07), () => arrow([[925, 330], [1424, 330]], C.route, 5))
    node('our picture', ...picture, 260, on(0.07))
    faded(on(0.28), () => arrow(curve([850, 384], [880, 480], [960, 548], [1050, 556]), C.route, 5))
    node('gene lists', ...genes, 240, on(0.28), { stroke: bad > 0.5 ? C.red : C.pieceEdge })
    faded(on(0.34) * (1 - bad * 0.4) * (1 - prog(t, at('circular', 0.8), 0.5)), () => {
      line(curve([1310, 552], [1420, 540], [1500, 470], [1545, 390]), C.red, 5, { dash: [12, 10] })
      text('check?', 1512, 470, { size: 32, weight: 700, color: C.red })
    })
    faded(bad, () => text('agreeing proves little', genes[0], genes[1] + 78, { size: 30, color: C.red, weight: 650, align: 'center' }))
    const good = prog(t, at('circular', 0.8), 1.1)
    if (good > 0.03) arrow(upTo(curve([400, 556], [560, 900], [1500, 940], [1620, 392]), good), C.own, 8)
    faded(prog(t, at('circular', 0.8) + 0.8, 0.5), () => text('count the copies', 900, 850, { size: 36, weight: 700, color: C.own, align: 'center' }))
  })
}

// which chromosomes have the inside on the other strand than both sides, in their own assemblies
const turned2 = turn => {
  const list = copies.turns[turn.name].filter(c => c.name !== 'CHM13#0')
  return { all: list.length, back: list.filter(c => c.before === c.after && c.inside === -c.before).length }
}
const FIVE = [['UGT2B17', 'UGT2B17'], ['RHD', 'RHD'], ['HBG', 'fetal globin'], ['C4', 'C4'], ['GSTM1', 'GSTM1']]
function five(t) {
  faded(during(t, from('five') + 0.2, from('all') + 0.25, 0.45), () => {
    const [x0, x1] = [420, 1330]
    text('jump', x0, 150, { size: 28, color: C.soft })
    text('lost a copy, counted in the assemblies', x0 + 120, 150, { size: 28, color: C.red, weight: 650 })
    text('our numbers', 1590, 150, { size: 28, color: C.soft, align: 'right' })
    FIVE.forEach(([key, name], i) => {
      const y = 228 + i * 122
      const all = copies[key].chromosomes
      const n = all.filter(c => c.jumps).length
      const lost = all.filter(c => c.jumps && c.copies < copies[key].copies).length
      const w = v => ((x1 - x0) * v) / 462
      faded(prog(t, from('five') + 0.4 + i * 0.3, 0.5), () => {
        text(name, x0 - 30, y, { size: 34, weight: 650, color: '#8a5d00', align: 'right' })
        box(x0, y - 30, w(n), 60, 4, { fill: '#f7f9fb', stroke: C.pieceEdge, width: 2.5 })
        text(count(n), x0 + w(n) + 18, y, { size: 30, color: C.soft })
      })
      const fill = prog(t, from('five') + 1.4 + i * 0.35, 0.8)
      faded(fill, () => {
        box(x0, y - 30, Math.max(5, w(lost) * fill), 60, 4, { fill: C.red })
        text(count(lost), w(lost) > 90 ? x0 + 18 : x0 + Math.max(5, w(lost)) + 14, y, { size: 34, weight: 700, color: w(lost) > 90 ? '#fff' : C.red })
      })
      // the table counts CHM13, a reference genome, with the people; so does this comparison
      const whole = everyone[key].chromosomes.filter(c => c.jumps && c.copies < copies[key].copies).length
      faded(prog(t, at('five', 0.1) + i * 0.25, 0.5), () => text(count(board.said[key]), 1590, y, { size: 40, weight: 700, align: 'right' }))
      if (whole !== lost) faded(prog(t, at('five', 0.5), 0.4), () => { text('with CHM13, the', 1604, y - 14, { size: 25, color: C.soft }); text('other reference', 1604, y + 16, { size: 25, color: C.soft }) })
      if (whole === board.said[key]) faded(prog(t, at('five', 0.5) + i * 0.16, 0.4), () => line([[1452, y - 2], [1462, y + 10], [1482, y - 16]], C.route, 6))
    })
    // the two inversions, by the strand each assembly has them on
    faded(prog(t, at('five', 0.84), 0.5), () => {
      const said = claims.turns.map(turn => `${turn.name.split(' ')[0]} ${turned2(turn).back} of ${turned2(turn).all}`)
      text(`inversions, by strand:  ${said.join(',   ')}`, 420, 866, { size: 30, weight: 650, color: TURN })
    })
  })
}

// ---------------------------------------------------------------- every human deletion the table listed

const NAMES = {
  152583073: 'LCE3B, LCE3C', 152549246: 'LCE3, 67 kb', 109683912: 'GSTM1', 196759449: 'CFHR3, CFHR1', 68508114: 'UGT2B17',
  31996629: 'C4, a whole copy', 31984685: 'C4, first, short', 32017423: 'C4, second, short', 5249062: 'fetal globin',
  6996787: 'defensins', 38962621: 'APOBEC3B', 150823606: 'beside IRGM', 72300640: 'beside NEGR1', 25265418: 'RHD',
}
const nameOf = l => NAMES[l.start] ?? `${l.chrom.replace('chr', 'chr ')}, ${(l.start / 1e6).toFixed(1)} Mb`
const verdict = l => (l.lost === l.said ? 'same' : l.lost === 0 ? 'wrong' : 'close')
const listed = [...table].sort((a, b) => ['same', 'close', 'wrong'].indexOf(verdict(a)) - ['same', 'close', 'wrong'].indexOf(verdict(b)))
function everyone22(t) {
  faded(during(t, from('all') + 0.15, from('moved') + 0.25, 0.45), () => {
    const col = i => (i < 11 ? 150 : 1010)
    for (const x of [150, 1010]) {
      text('our table', x + 500, 96, { size: 25, color: C.soft, align: 'right' })
      text('counted', x + 650, 96, { size: 25, color: C.red, weight: 650, align: 'right' })
    }
    listed.forEach((l, i) => {
      const [x, y] = [col(i), 150 + (i % 11) * 67]
      const v = verdict(l)
      faded(prog(t, from('all') + 0.3 + i * 0.05, 0.35), () => {
        line([[x, y + 33], [x + 740, y + 33]], C.hair, 2)
        text(nameOf(l), x, y, { size: 28, weight: 600, color: '#8a5d00' })
        text(count(l.said), x + 500, y, { size: 32, weight: 650, align: 'right' })
      })
      faded(prog(t, at('all', 0.34) + i * 0.06, 0.35), () => {
        text(count(l.lost), x + 650, y, { size: 32, weight: 700, color: v === 'same' ? C.ink : v === 'close' ? AMBER : C.red, align: 'right' })
        if (v === 'same') line([[x + 684, y - 1], [x + 694, y + 10], [x + 712, y - 14]], C.route, 6)
        if (v === 'close') text('≈', x + 698, y - 2, { size: 40, weight: 700, color: AMBER, align: 'center' })
        if (v === 'wrong') for (const d of [-1, 1]) line([[x + 686, y - 12 * d], [x + 710, y + 12 * d]], C.red, 6)
      })
      if (v === 'wrong') faded(prog(t, at('all', 0.86), 0.4), () => box(x - 16, y - 32, 772, 64, 8, { stroke: C.red, width: 4 }))
    })
  })
}
// chr11:1.89-1.94 Mb, where the stretch lies on GRCh38 and on CHM13, from their bases
const MOVED = { block: [1_894_044, 1_915_719], next: [1_915_719, 1_939_640], ownNext: [1_979_785, 2_003_680], ownBlock: [2_004_510, 2_026_112], own0: 1_979_763 }
function moved(t) {
  faded(during(t, from('moved') + 0.15, from('table') + 0.25, 0.45), () => {
    const ref = span(1_880_000, 1_955_000)
    const own = bp => ref(MOVED.block[0] + (bp - MOVED.own0))
    const [y0, y1] = [310, 660]
    const bar = (y, name, color) => { text(name, X0 - 24, y, { size: 26, weight: 650, color, align: 'right' }); ctx.fillStyle = '#e6ebf1'; ctx.fillRect(X0, y - 36, X1 - X0, 72) }
    bar(y0, 'reference', C.soft)
    const [a, b] = MOVED.block.map(ref)
    const [c, d] = MOVED.ownBlock.map(own)
    const lost = during(t, at('moved', 0.08), at('moved', 0.44), 0.4)
    const found = prog(t, at('moved', 0.42), 1.3)
    faded(prog(t, at('moved', 0.36), 0.6), () => bar(y1, 'all 463', C.route))
    // the stretch, carried from where the reference has it to where they do, turning on the way
    const flat = (l, r, y, dir) => { ctx.fillStyle = '#e2d8f3'; ctx.fillRect(l, y - 36, r - l, 72); flow(t, l, r, y - 36, y + 36, dir, TURN, { rows: 2, size: 13, width: 4.5 }) }
    flat(a, b, y0, 1)
    text('21,675 letters', (a + b) / 2, y0 - 66, { size: 30, weight: 650, color: TURN, align: 'center' })
    faded(lost, () => { ctx.setLineDash([12, 10]); box(a - 6, y0 - 44, b - a + 12, 88, 8, { stroke: C.red, width: 4 }); ctx.setLineDash([]); text('lost in 463?', (a + b) / 2, y0 + 84, { size: 34, weight: 700, color: C.red, align: 'center' }) })
    if (found > 0) {
      faded(found * 0.5, () => {
        ctx.beginPath()
        ctx.moveTo(a, y0 + 38); ctx.lineTo(b, y0 + 38); ctx.lineTo(c, y1 - 38); ctx.lineTo(d, y1 - 38); ctx.closePath()
        ctx.fillStyle = '#cdbce9'
        ctx.fill()
      })
      const k = found
      const [l, r] = [lerp(a, c, k), lerp(b, d, k)]
      const y = lerp(y0, y1, k)
      const w = (r - l) * Math.max(0.04, Math.abs(Math.cos(Math.PI * k)))
      flat((l + r) / 2 - w / 2, (l + r) / 2 + w / 2, y, k < 0.5 ? 1 : -1)
    }
    faded(prog(t, at('moved', 0.58), 0.5), () => text('all there, turned round', (c + d) / 2, y1 + 78, { size: 34, weight: 700, color: TURN, align: 'center' }))
  })
}

// ---------------------------------------------------------------- the table, and older releases against it

const drawn = board.rows.map((r, i) => ({ ...r, i })).filter(r => ['deleted', 'inverted', 'varied'].includes(r.expect))
const never = board.rows.map((r, i) => ({ ...r, i })).filter(r => !drawn.some(d => d.i === r.i))
const globinRow = board.rows.findIndex(r => r.start === '5249062')
// when the narrator comes to each release, and how it is named on screen
const RUNS = ['The one from', "the next day's", 'and version'].map((words, i) => ({ at: when('replay', words), ...board.runs[i] }))
const NEWEST = RUNS.length - 1
function tableScene(t) {
  faded(during(t, from('table') + 0.2, from('cost') + 0.25, 0.45), () => {
    const now = RUNS.findLastIndex(r => t >= r.at)
    const played = now >= 0
    const run = RUNS[Math.max(0, now)]
    const group = (rows, x, cols, name, when) => {
      faded(prog(t, when, 0.5), () => text(name, x, 160, { size: 34, weight: 650 }))
      rows.forEach((r, k) => {
        const [px, py] = [x + (k % cols) * 78, 200 + Math.floor(k / cols) * 66]
        faded(prog(t, when + 0.1 + k * 0.018, 0.3), () => {
          const state = played ? run.state[r.i] : 'known'
          if (state === 'known') box(px, py, 66, 54, 6, { fill: '#dde4ec' })
          if (state === 'right') box(px, py, 66, 54, 6, { fill: C.route })
          if (state === 'wrong' || state === 'waits') {
            const c = now < NEWEST ? C.red : AMBER
            box(px + 1.5, py + 1.5, 63, 51, 6, { fill: '#fff', stroke: c, width: 3 })
            line([[px + 24, py + 18], [px + 42, py + 36]], c, 5)
            line([[px + 42, py + 18], [px + 24, py + 36]], c, 5)
          } else if (state === 'right') line([[px + 21, py + 28], [px + 30, py + 37], [px + 46, py + 18]], '#fff', 5)
        })
      })
    }
    group(drawn, 150, 7, 'true: must be drawn', at('table', 0.24))
    group(never, 800, 10, 'false: must not be', at('table', 0.52))
    faded(during(t, when('replay', 'At the fetal'), when('replay', 'The other'), 0.4), () => {
      const k = drawn.findIndex(r => r.i === globinRow)
      const [px, py] = [150 + (k % 7) * 78, 200 + Math.floor(k / 7) * 66]
      box(px - 6, py - 6, 78, 66, 9, { stroke: C.ink, width: 5 })
      // in the lane between two rows of tiles, so that it crosses none
      line([[128, py - 9], [px + 33, py - 9]], C.ink, 3)
      text('fetal', 118, py + 12, { size: 26, weight: 650, align: 'right' })
      text('globin', 118, py + 42, { size: 26, weight: 650, align: 'right' })
    })
    // what the label at the fetal globin genes says, before and after
    faded(during(t, when('replay', 'the first two'), when('replay', 'The other'), 0.4), () => {
      text('40.0.1 and 40.1.6 say 347 lost a copy', 805, 808, { size: 32, weight: 600, color: C.red })
      faded(prog(t, when('replay', 'The newest'), 0.4), () => text('40.3.0 says 4', 805, 862, { size: 32, weight: 600 }))
    })
    faded(played ? 1 : 0, () => {
      const right = run.state.filter(s => s === 'right').length
      text(`release ${run.version}, ${run.date}`, 150, 806, { size: 34, weight: 650, color: now < NEWEST ? C.red : C.ink })
      text(`${right} of ${run.state.length} right`, 150, 862, { size: 60, weight: 700 })
      faded(now < NEWEST ? 0 : prog(t, when('replay', 'The other'), 0.5), () => {
        const waits = run.state.filter(s => s === 'waits').length
        box(805, 790, 40, 34, 5, { fill: '#fff', stroke: AMBER, width: 3 })
        text(`${waits} wrong, each waiting for a named fix`, 862, 808, { size: 32, weight: 600, color: AMBER })
      })
      faded(prog(t, from('hard') + 0.2, 0.5), () => text('not an error rate', 805, 866, { size: 32, weight: 600 }))
    })
  })
}

// gfa-to-tabix's notes on mouse's breaks, counted by copies (breaks-with-no-gap-drawn-as-skips.md)
const MOUSE = { all: 490, real: 258, false: 189, unclear: 43 }
function cost(t) {
  faded(during(t, from('cost') + 0.2, from('end') + 0.25, 0.45), () => {
    const [x0, x1] = [230, 1690]
    const w = v => ((x1 - x0) * v) / MOUSE.all
    const y = 420
    text(`${MOUSE.all} jumps in mouse that no match spans, by counting copies`, x0, 250, { size: 44, weight: 700 })
    const hush = prog(t, at('cost', 0.8), 0.9)
    let x = x0
    for (const [n, name, color] of [[MOUSE.real, 'look real', C.red], [MOUSE.false, 'look false', C.route], [MOUSE.unclear, 'can’t tell', C.faint]]) {
      const px = x
      faded(prog(t, at('cost', 0.24), 0.8), () => {
        box(px, y - 60, w(n) - 6, 120, 6, { fill: color })
        faded(hush, () => box(px - 2, y - 62, w(n) + 2, 124, 6, { fill: '#fff' }))
        faded(prog(t, at('cost', 0.4), 0.6), () => {
          text(count(n), px + 4, y + 116, { size: 46, weight: 700, color: color === C.faint ? C.soft : color })
          text(name, px + 4, y + 162, { size: 32, color: C.soft })
        })
      })
      x += w(n)
    }
    faded(hush, () => {
      box(x0 - 8, y - 70, x1 - x0 + 10, 140, 10, { stroke: C.ink, width: 4 })
      box((x0 + x1) / 2 - 330, y - 40, 660, 80, 8, { fill: '#fff' })
      text('none is called a deletion', (x0 + x1) / 2, y, { size: 46, weight: 700, align: 'center' })
    })
  })
}

function close(t) {
  const words = [
    ['skips', C.route, 'the route jumps over it'],
    ['deletion', C.red, 'the jump passes four tests'],
    ['inversion', TURN, 'it runs against the DNA on both sides'],
  ]
  faded(prog(t, from('end') + 0.25, 0.45), () => {
    words.forEach(([word, color, means], i) =>
      faded(prog(t, at('end', 0.24) + i * 0.7, 0.6), () => {
        const y = 270 + i * 150
        stamp(word, 560, y, color)
        text(means, 740, y, { size: 42, weight: 550 })
      }),
    )
    faded(prog(t, to('end') - 0.4, 0.6), () => text('github.com/GMOD/gfa-to-tabix', 960, 780, { size: 34, color: C.soft, align: 'center' }))
  })
}

play(timing, [jump, chromosomes, beside, wrongPlace, hole, breaks, rule, turned, sides, odd, ends, circular, five, everyone22, moved, tableScene, cost, close, title, captioner(timing)])

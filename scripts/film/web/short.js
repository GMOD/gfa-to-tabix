// The short film: moments of film.js's scenes, under fewer words. It draws nothing of its own but the key to the colors.
import { BG, END, from, says, scenes, to } from './film.js'
import { C, captioner, clamp, ctx, canvas, faded, lerp, play, prog, text } from './kit.js'

const timing = await (await fetch('data/timing-short.json')).json()
const cue = Object.fromEntries(timing.cues.map(c => [c.id, c]))
// when this film says some words, near enough
const said = (id, words) => {
  const { text, start, end } = cue[id]
  const found = text.indexOf(words)
  if (found < 0) throw new Error(`"${words}" is not said in ${id}`)
  return lerp(start, end, found / text.length)
}

// [when a shot starts here, and from and to what time of the long film it runs]. A shot lasts until the next one starts.
// true: the last shot is gone before this one comes, where a dissolve would lay one's words over the other's
const SHOTS = [
  [0, 0, from('reference') - 0.9],
  [said('people', 'Here') - 0.5, from('people') - 0.1, from('graph'), true],
  [said('graph', 'A genome') - 0.3, says('graph', 'share a piece') - 0.3, says('graph', 'share a piece') + 5],
  [said('graph', 'Each haplotype') - 0.3, from('route') + 0.4, from('route') + 4.6],
  [said('skip', 'Some') - 0.3, from('skip') + 0.4, from('skip') + 4.4],
  [said('skip', 'three of') - 0.3, from('rhd') + 0.1, to('rhd')],
  [said('whole', 'This is') - 0.4, from('whole') + 0.7, says('whole', 'more than') - 0.7, true],
  [said('whole', 'The whole') - 0.3, says('problem', 'gigabytes') - 0.2, from('key') - 0.5],
  [said('turn', 'gfa') - 0.3, from('anchor') + 1.2, from('turn') - 0.4],
  [said('turn', 'and writes') - 0.3, says('turn', 'transforms'), from('ids') - 0.9, true],
  [said('files', 'Suppose') - 0.4, from('ids') - 0.1, says('ids', 'The tabix file returns') - 0.1, true],
  [said('files', 'The tabix') - 0.1, says('ids', 'The tabix file returns') - 0.1, says('ids', 'The walk file returns') - 0.1],
  [said('files', 'The walk') - 0.1, says('ids', 'The walk file returns') - 0.1, says('ids', 'To draw haplotypes') - 0.3],
  [said('files', 'A graph') - 0.2, says('ids', 'Some graphs') + 0.3, says('ids', 'By default') - 0.4],
  [said('files', 'To draw hap') - 0.2, says('ids', 'To draw haplotypes') + 0.3, says('ids', 'Some graphs') - 0.4],
  [said('files', 'cut into') - 0.4, from('tiles') + 0.9, says('tiles', 'about 65') + 1, true],
  [said('fetch', 'To draw') - 0.4, from('open') + 1.7, from('fetch'), true],
  [said('fetch', 'and then') - 0.2, from('fetch'), from('rebuild') - 0.2],
  [said('used', 'The JBrowse') - 0.4, from('used') + 1, says('used', 'folds the') - 0.1, true],
  [said('threads', 'The plugin') - 0.5, from('threads') + 0.3, says('threads', 'The blue') - 0.2],
  [said('threads', 'The blue') - 0.1, says('threads', 'The blue') - 0.1, END - 0.6],
  [cue.threads.end + 1.4, END - 0.5, END + 4.5],
].map(([start, a, b, apart], i, all) => ({ start, a, b, apart, end: all[i + 1]?.[0] ?? timing.seconds }))

const FADE = 0.45
const shotAt = ({ start, end, a, b }, t) => scenes.forEach(scene => scene(lerp(a, b, clamp((t - start) / (end - start)))))
const copy = new OffscreenCanvas(canvas.width, canvas.height)

function shots(t) {
  const i = SHOTS.findLastIndex(s => t >= s.start)
  const [shot, before] = [SHOTS[i], SHOTS[i - 1]]
  shotAt(shot, t)
  const k = prog(t, shot.start, FADE)
  // where the long film runs on through a cut, there is nothing to dissolve
  if (!before || k >= 1 || Math.abs(before.b - shot.a) < 0.15) return
  const over = copy.getContext('2d')
  over.globalAlpha = 1
  over.drawImage(canvas, 0, 0)
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, 1920, 1080)
  faded(shot.apart ? 1 - clamp(k * 2) : 1, () => shotAt(before, before.end))
  ctx.globalAlpha = shot.apart ? clamp(k * 2 - 1) : k
  ctx.drawImage(copy, 0, 0, 1920, 1080)
  ctx.globalAlpha = 1
}
// the long film says the first aloud, and explains detours
const key = t => {
  faded(Math.min(prog(t, said('people', 'Each person'), 0.5), 1 - prog(t, cue.graph.start - 0.4, 0.4)), () =>
  text('color: position on the reference genome', 1790, 190, { size: 30, weight: 600, color: C.soft, align: 'right' }))
  faded(Math.min(prog(t, cue.turn.start + 0.4, 0.5), 1 - prog(t, said('turn', 'and writes') - 0.3, 0.3)), () =>
    text('grey: DNA that is not on the reference', 1790, 252, { size: 30, weight: 600, color: C.soft, align: 'right' }))
}

play(timing, [shots, key, captioner(timing)], BG)

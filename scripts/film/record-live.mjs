// Records live JBrowse while it is panned and zoomed, in real time, as numbered pictures and when each was taken:
//   node record-live.mjs <url> <out dir> <width> <height> <scale> '<moves>' [button to press first]
//
// A move is "wait:<s>", "drag:<px>:<s>" (left is less than 0) or "zoom:<wheel>:<s>" (in is less than 0), with commas between.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { openPage } from './chrome.mjs'

const [url, out, width, height, scale, moves, button] = process.argv.slice(2)
const [w, h] = [Number(width), Number(height)]
const page = await openPage({ width: w, height: h, scale: Number(scale) })
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
await page.goto(url)
async function settled(times) {
  let last
  for (let same = 0, stop = Date.now() + 60_000; Date.now() < stop && same < times; ) {
    await pause(1000)
    const now = (await page.shot()).toString('base64')
    same = now === last ? same + 1 : 0
    last = now
  }
}
await settled(4)
if (button) {
  await page.evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(button)}).click()`)
  await settled(2)
}
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })

const times = []
page.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  writeFileSync(join(out, `${String(times.length).padStart(4, '0')}.jpg`), Buffer.from(data, 'base64'))
  times.push(metadata.timestamp)
  page.send('Page.screencastFrameAck', { sessionId })
})
await page.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: Math.ceil(w * scale), maxHeight: Math.ceil(h * scale) })
const mouse = (type, x, y, more = {}) => page.send('Input.dispatchMouseEvent', { type, x, y, ...more })
const ease = k => (1 - Math.cos(Math.PI * k)) / 2
const [cx, cy] = [w / 2, h * 0.88] // under the drawing, so that no hover opens
await mouse('mouseMoved', cx, cy)
const began = Date.now() / 1000
const marks = []
for (const move of moves.split(',')) {
  const [kind, a, b] = move.split(':')
  marks.push([move, Date.now() / 1000 - began])
  if (kind === 'wait') {
    await pause(a * 1000)
    continue
  }
  const start = Date.now()
  let done = 0
  const x0 = cx - Number(a) / 2
  if (kind === 'drag') await mouse('mousePressed', x0, cy, { button: 'left', buttons: 1, clickCount: 1 })
  for (let k = 0; k < 1; ) {
    k = Math.min(1, (Date.now() - start) / (b * 1000))
    const to = Number(a) * ease(k)
    if (kind === 'drag') await mouse('mouseMoved', x0 + to, cy, { button: 'left', buttons: 1 })
    else await mouse('mouseWheel', cx, cy, { deltaX: 0, deltaY: to - done, modifiers: 2 })
    done = to
    await pause(12)
  }
  if (kind === 'drag') await mouse('mouseReleased', x0 + Number(a), cy, { button: 'left', clickCount: 1 })
}
await page.send('Page.stopScreencast')
await pause(200)
writeFileSync(join(out, 'times.json'), JSON.stringify(times.map(t => +(t - began).toFixed(3))))
console.log(times.length, 'pictures over', (times.at(-1) - times[0]).toFixed(1), 's;', marks.map(([m, s]) => `${m}@${s.toFixed(1)}`).join(' '))
console.log(page.logs.slice(0, 5).join('\n').slice(0, 800))
await page.close()

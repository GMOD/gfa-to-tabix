// Shoots a live page once it stops changing:  node shoot-live.mjs <url> <out.png> [w] [h] [scale] [seconds]
import { writeFileSync } from 'node:fs'

import { openPage } from './chrome.mjs'

const [url, out, width = 1600, height = 1400, scale = 1, seconds = 40] = process.argv.slice(2)
const page = await openPage({ width: Number(width), height: Number(height), scale: Number(scale) })
await page.goto(url)
let last
let same = 0
const stop = Date.now() + Number(seconds) * 1000
while (Date.now() < stop && same < 5) {
  await new Promise(resolve => setTimeout(resolve, 1500))
  const now = (await page.shot()).toString('base64')
  same = now === last ? same + 1 : 0
  last = now
}
writeFileSync(out, Buffer.from(last, 'base64'))
const links = await page.evaluate(
  `[...document.querySelectorAll('a')].filter(a => /JBrowse|synteny/i.test(a.textContent)).map(a => a.textContent.trim() + ' ' + a.href)`,
)
console.log(
  out,
  same >= 5 ? 'settled' : 'still changing',
  links
    .filter(l => l.length > 90)
    .join('\n')
    .slice(0, 6000),
)
console.log(page.logs.slice(0, 5).join('\n').slice(0, 800))
await page.close()

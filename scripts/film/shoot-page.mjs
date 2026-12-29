// Shoots a gene's live pangenome page once it stops changing:
//   node shoot-page.mjs <gene> <out.png> [scale] [width]
import { writeFileSync } from 'node:fs'

import { openPage } from './chrome.mjs'

const [gene, out, scale = 2, width = 1240] = process.argv.slice(2)
const page = await openPage({ width: Number(width), height: 1700, scale: Number(scale) })
await page.goto(`https://genomes.jbrowse.org/pangenomes/hprc/?region=${gene}`)
await page.until(`/One haplotype of each row|side by side/.test(document.body.innerText)`, 40)
await new Promise(resolve => setTimeout(resolve, 5000))
let last
for (let same = 0, stop = Date.now() + 45_000; Date.now() < stop && same < 4; ) {
  await new Promise(resolve => setTimeout(resolve, 1500))
  const now = (await page.shot()).toString('base64')
  same = now === last ? same + 1 : 0
  last = now
}
writeFileSync(out, Buffer.from(last, 'base64'))
console.log(out, await page.evaluate(`document.body.innerText.includes('did not draw') ? 'LANES DID NOT DRAW' : 'drawn'`))
await page.close()

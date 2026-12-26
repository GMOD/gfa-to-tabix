// Fails where the narrator says a number the traced data does not have:  node check-words.mjs <web dir>
import { readFileSync } from 'node:fs'

const read = name => JSON.parse(readFileSync(`${process.argv[2]}/data/${name}.json`, 'utf8'))
const [file, drawing, c4, timing] = ['file', 'drawing', 'c4', 'timing'].map(read)
const said = Object.fromEntries(timing.cues.map(c => [c.id, c.text]))
const rounds = c => c.units.filter((u, i) => !i || u[0] - c.units[i - 1][1] === 400).length
const fetched = file.requests.at(-1).n
const six = file.decoded.walks.map(w => file.carriers.includes(w.name))

const claims = [
  ['people', 'three people', six.length === 6],
  ['lost', 'Three of the lines', six.filter(Boolean).length === 3],
  ['lost', '70 thousand', Math.floor((drawing.events[0].end - drawing.events[0].start) / 1000) === 70],
  ['whole', '231 people and two reference genomes', file.haplotypes === 231 * 2 + 2],
  ['tiles', '65 thousand', file.tiles.every(t => Math.floor((t.end - t.start) / 1000) === 65)],
  ['jump', 'both tiles get a note', file.tiles.filter(t => t.deletionRows > 0).length === 2],
  ['file', '1.6 gigabyte', (file.bytes / 1e9).toFixed(1) === '1.6'],
  ['fetch', 'One more request', file.requests.filter(r => r.at === file.tiles[0].at).length === 1],
  ['fetch', '51 kilobytes', Math.round(fetched / 1e3) === 51],
  ['fold', 'over two thousand', drawing.sites.length > 2000 && drawing.sites.length < 3000],
  ['fold', 'nine in ten', Math.round(drawing.shareOfSitesUpTo2bp * 10) === 9],
  ['fold', 'under 500 letters', drawing.foldBp === 500],
  ['fold', 'Eight are left', drawing.events.length === 8],
  ['rounds', 'once, the reference goes round twice, and this one goes round three times', c4.map(rounds).join() === '1,2,3'],
]
const wrong = claims.filter(([line, words, holds]) => !holds || !said[line].includes(words))
for (const [line, words, holds] of wrong) console.log(`${line}: "${words}" ${holds ? 'is no longer said' : 'is not what the data has'}`)
console.log(`${claims.length - wrong.length} of ${claims.length} numbers hold`)
process.exit(wrong.length ? 1 : 0)

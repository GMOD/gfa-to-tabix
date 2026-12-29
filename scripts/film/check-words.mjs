// Fails where the narrator says a number the traced data does not have:  node check-words.mjs <web dir>
import { readFileSync } from 'node:fs'

const read = name => JSON.parse(readFileSync(`${process.argv[2]}/data/${name}.json`, 'utf8'))
const [file, drawing, paths, c4, timing] = ['file', 'drawing', 'paths', 'c4', 'timing'].map(read)
const said = Object.fromEntries(timing.cues.map(c => [c.id, c.text]))
const rounds = c => c.units.filter((u, i) => !i || u[0] - c.units[i - 1][1] === 400).length
const six = file.decoded.walks.map(w => file.carriers.includes(w.name))
const people = file.haplotypes === 231 * 2 + 2 // two references beside them

const claims = [
  ['people', 'three people', six.length === 6],
  ['skip', 'Three of the six', six.filter(Boolean).length === 3],
  ['skip', '70 thousand', Math.floor((drawing.events[0].end - drawing.events[0].start) / 1000) === 70],
  ['whole', '231 people', people],
  ['whole', 'more than eight thousand', drawing.pieces.length > 8000 && drawing.pieces.length < 9000],
  ['jump', 'both get a note', file.tiles.filter(t => t.deletionRows > 0).length === 2],
  ['file', '1.6 gigabytes', (file.bytes / 1e9).toFixed(1) === '1.6'],
  ['fetch', 'One more request', file.requests.filter(r => r.at === file.tiles[0].at).length === 1],
  ['fetch', '51 kilobytes, for all 231 people', people && Math.round(file.requests.at(-1).n / 1e3) === 51],
  ['fold', 'Nine in ten', Math.round(drawing.shareOfSitesUpTo2bp * 10) === 9],
  ['far', 'all 231 people along chromosome 1 are one and a half megabytes', people && (paths.requests.at(-1).n / 1e6).toFixed(1) === '1.5'],
  ['rounds', 'once, the reference goes round twice, and this one goes round three times', c4.map(rounds).join() === '1,2,3'],
  ['end', '231 people', people],
]
const wrong = claims.filter(([line, words, holds]) => !holds || !said[line]?.includes(words))
for (const [line, words, holds] of wrong) console.log(`${line}: "${words}" ${holds ? 'is no longer said' : 'is not what the data has'}`)
console.log(`${claims.length - wrong.length} of ${claims.length} numbers hold`)
process.exit(wrong.length ? 1 : 0)

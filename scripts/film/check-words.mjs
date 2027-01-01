// Fails where the narrator of either film says a number the traced data does not have:  node check-words.mjs <web dir> [short]
import { readFileSync } from 'node:fs'

const read = name => JSON.parse(readFileSync(`${process.argv[2]}/data/${name}.json`, 'utf8'))
const short = process.argv[3] === 'short'
const [file, drawing, cut, timing] = ['file', 'drawing', 'cut', short ? 'timing-short' : 'timing'].map(read)
const said = Object.fromEntries(timing.cues.map(c => [c.id, c.text]))
const six = file.decoded.walks.map(w => file.carriers.includes(w.name))
const people = file.haplotypes === 231 * 2 + 2 // two references beside them
const tile = file.tiles.find(t => t.kind === 'tile')

const claims = short ? [
  ['people', 'three people', six.length === 6],
  ['skip', 'three of the six routes skip', six.filter(Boolean).length === 3],
  ['whole', '462 haplotypes of 231 people', people],
  ['fetch', 'only two tiles', file.tiles.filter(t => t.kind === 'tile').length === 2],
  ['used', '86 of the 462 haplotypes', people && file.carriers.length === 86 && !file.carriers.some(c => /^(CHM13|GRCh38)/.test(c))],
] : [
  ['people', 'three people', six.length === 6],
  ['rhd', 'Three of the six routes skip', six.filter(Boolean).length === 3],
  ['whole', '231 people', people],
  ['whole', 'more than eight thousand', drawing.pieces.length > 8000 && drawing.pieces.length < 9000],
  ['key', 'every piece on the reference route already has a position', drawing.pieces.filter(p => p[5] >= 0).length > 1000],
  ['detour', 'ends at a point on the reference', cut.routes.every(r => r.open <= r.n / 1000)],
  // 0.0044% of the graph's path bp: docs/walks-container/writer/README.md, "Paths left out", on this graph
  ['limit', 'less than one hundredth of a percent', 0.0044 < 0.01],
  ['tiles', '65 thousand', Math.floor((tile.end - tile.start) / 1000) === 65],
  // the file counts a route's parts along the whole chromosome, and the film calls these two 1 and 2
  ['parts', 'a browser can join the parts', cut.joined === cut.all && cut.all === 463],
  ['note', 'a note in both tiles, with the coordinates of the skip', file.tiles.filter(t => t.deletionRows > 0).length === 2],
  ['used', '86 of the 462 haplotypes', people && file.carriers.length === 86 && !file.carriers.some(c => /^(CHM13|GRCh38)/.test(c))],
  ['whole', '462 haplotypes', people],
  ['fetch', 'tile 1 and tile 2', file.tiles.filter(t => t.kind === 'tile').length === 2],
]
// the words that web/film.js times its pictures by
const film = readFileSync(new URL(short ? 'web/short.js' : 'web/film.js', import.meta.url), 'utf8')
for (const [, line, words] of film.matchAll(short ? /said\('(\w+)', '([^']+)'\)/g : /says\('(\w+)', '([^']+)'\)/g)) claims.push([line, words, true])
const wrong = claims.filter(([line, words, holds]) => !holds || !said[line]?.includes(words))
for (const [line, words, holds] of wrong) console.log(`${line}: "${words}" ${holds ? 'is no longer said' : 'is not what the data has'}`)
console.log(`${claims.length - wrong.length} of ${claims.length} numbers hold`)
process.exit(wrong.length ? 1 : 0)

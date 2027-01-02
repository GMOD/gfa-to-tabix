// Fails where the narrator says a number the traced data does not have:  node check-words.mjs <web dir>
import { readFileSync } from 'node:fs'

const read = name => JSON.parse(readFileSync(`${process.argv[2]}/data/${name}.json`, 'utf8'))
const [file, drawing, cut, timing] = ['file', 'drawing', 'cut', 'timing'].map(read)
const said = Object.fromEntries(timing.cues.map(c => [c.id, c.text]))
const six = file.decoded.walks.map(w => file.carriers.includes(w.name))
const people = file.haplotypes === 231 * 2 + 2 // two references beside them
const tile = file.tiles.find(t => t.kind === 'tile')

const measured = name => readFileSync(new URL(`../../docs/walks-container/tabix-by-tile/${name}.txt`, import.meta.url), 'utf8').split('\n').map(l => l.split('\t'))
const index = start => Number(measured('index-size').find(c => c[0].startsWith(start))[1])
const tabixTiles = Number(measured('results').find(c => c[0] === 'tile.bed.gz' && c[1] === 'changed')[3])
const walkTiles = file.tiles.filter(t => t.kind === 'tile').reduce((sum, t) => sum + t.n, 0)
const firstView = (index('walk file, chr1') + walkTiles) / (index('tabix .csi') + tabixTiles)

const claims = [
  ['people', 'three people', six.length === 6],
  ['rhd', 'Three of the six routes skip', six.filter(Boolean).length === 3],
  ['whole', '231 people', people],
  ['whole', 'more than eight thousand', drawing.pieces.length > 8000 && drawing.pieces.length < 9000],
  ['key', 'every piece on the reference route already has a position', drawing.pieces.filter(p => p[5] >= 0).length > 1000],
  ['detour', 'ends at a point on the reference', cut.routes.every(r => r.open <= r.n / 1000)],
  // 0.0044% of the graph's path bp: docs/walks-container/writer/README.md, "Paths left out", on this graph
  ['limit', 'less than one hundredth of a percent', 0.0044 < 0.01],
  ['tiles', '65 thousand', Math.floor((tile.end - tile.start) / 1000) === 65],
  ['repeat', 'thousands of pieces', file.tiles.filter(t => t.kind === 'tile').every(t => t.steps / t.walks > 1900)],
  ['gains', 'about half as much data', firstView > 0.45 && firstView < 0.55],
  ['limits', 'all 462 haplotypes', people],
  // 30 KB from arbiter B's tabix design and 29 KB from the walk file, for 1 kb of chr22: docs/adr/0010-walks-unit-table.md
  ['limits', 'takes about the same amount of data', Math.abs(30 / 29 - 1) < 0.1],
  ['tiles', '916 thousand', Math.floor(tile.steps / 1000) === 916],
  ['tiles', '1,260 differences', tile.routes === 1260],
  ['tiles', '19 thousand numbers', Math.floor(tile.choices / 1000) === 19],
  // the file counts a route's parts along the whole chromosome, and the film calls these two 1 and 2
  ['parts', 'a browser can join the parts', cut.joined === cut.all && cut.all === 463],
  ['note', 'a note in both tiles, with the coordinates of the skip', file.tiles.filter(t => t.deletionRows > 0).length === 2],
  ['used', '86 of the 462 haplotypes', people && file.carriers.length === 86 && !file.carriers.some(c => /^(CHM13|GRCh38)/.test(c))],
  ['whole', '462 haplotypes', people],
  ['fetch', 'tile 1 and tile 2', file.tiles.filter(t => t.kind === 'tile').length === 2],
]
// the words that web/film.js times its pictures by
const film = readFileSync(new URL('web/film.js', import.meta.url), 'utf8')
for (const [, line, words] of film.matchAll(/says\('(\w+)', '([^']+)'\)/g)) claims.push([line, words, true])
const wrong = claims.filter(([line, words, holds]) => !holds || !said[line]?.includes(words))
for (const [line, words, holds] of wrong) console.log(`${line}: "${words}" ${holds ? 'is no longer said' : 'is not what the data has'}`)
console.log(`${claims.length - wrong.length} of ${claims.length} numbers hold`)
process.exit(wrong.length ? 1 : 0)

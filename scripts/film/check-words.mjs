// Fails where the narrator says a number the traced data does not have:  node check-words.mjs <web dir>
import { readFileSync } from 'node:fs'

const read = name => JSON.parse(readFileSync(`${process.argv[2]}/data/${name}.json`, 'utf8'))
const [file, drawing, paths, cut, timing] = ['file', 'drawing', 'paths', 'cut', 'timing'].map(read)
const said = Object.fromEntries(timing.cues.map(c => [c.id, c.text]))
const six = file.decoded.walks.map(w => file.carriers.includes(w.name))
const people = file.haplotypes === 231 * 2 + 2 // two references beside them
const tile = file.tiles.find(t => t.kind === 'tile')

const rhd = JSON.parse(readFileSync(`${process.argv[2]}/data/genes.json`, 'utf8')).find(g => g.name === 'RHD')

const claims = [
  ['hook', '231 people', people],
  ['people', 'three people', six.length === 6],
  ['rhd', 'three of the six routes skip', six.filter(Boolean).length === 3],
  ['whole', '231 people', people],
  ['whole', 'more than eight thousand', drawing.pieces.length > 8000 && drawing.pieces.length < 9000],
  ['key', 'every piece on the reference route already has a position', drawing.pieces.filter(p => p[5] >= 0).length > 1000],
  ['detour', 'ends at a point on the reference', cut.routes.every(r => r.open <= r.n / 1000)],
  ['tiles', '65 thousand', Math.floor((tile.end - tile.start) / 1000) === 65],
  ['edge', 'the whole piece goes into tile 1', cut.last.start < cut.cut && cut.last.end > cut.cut && tile.end === cut.last.end],
  // the file counts a route's parts along the whole chromosome, and the film calls these two 1 and 2
  ['parts', 'can join part 1 to part 2', cut.joined === cut.all && cut.all === 463],
  ['note', 'a note about the skip in both tiles', file.tiles.filter(t => t.deletionRows > 0).length === 2],
  // 1,698 lines with 0.0044% of the published graph's path bp: docs/walks-container/writer/README.md
  ['lost', 'less than one letter in twenty thousand', 0.0044 / 100 < 1 / 20_000],
  ['file', '1.6 gigabytes', (file.bytes / 1e9).toFixed(1) === '1.6'],
  ['fetch', '51 kilobytes, and contain the routes of all 231 people', people && Math.round(file.requests.at(-1).n / 1e3) === 51],
  ['fold', 'Nine in ten', Math.round(drawing.shareOfSitesUpTo2bp * 10) === 9],
  ['far', 'all of chromosome 1, for all 231 people, is one and a half megabytes', people && (paths.requests.at(-1).n / 1e6).toFixed(1) === '1.5'],
  ['rows', '33 thousand letters', Math.floor(drawing.events.find(e => e.kind === 'inversion').own / 1000) === 33],
  // the page reads its rows from the paths in windows of 25 kb and up: jb2hubs agent-docs/reference/PANGENOME_PAGES.md
  ['rows', 'This page also uses the second file', rhd.end - rhd.start >= 25_000],
  ['end', '231 people', people],
]
// the words that web/film.js times its pictures by
const film = readFileSync(new URL('web/film.js', import.meta.url), 'utf8')
for (const [, line, words] of film.matchAll(/says\('(\w+)', '([^']+)'\)/g)) claims.push([line, words, true])
const wrong = claims.filter(([line, words, holds]) => !holds || !said[line]?.includes(words))
for (const [line, words, holds] of wrong) console.log(`${line}: "${words}" ${holds ? 'is no longer said' : 'is not what the data has'}`)
console.log(`${claims.length - wrong.length} of ${claims.length} numbers hold`)
process.exit(wrong.length ? 1 : 0)

// Fails where the second film's narrator says a number the data does not have:  node check-claims.mjs <web dir>
import { readFileSync } from 'node:fs'

const read = name => JSON.parse(readFileSync(`${process.argv[2]}/data/${name}.json`, 'utf8'))
const [copies, claims, board, table, fcgr, timing] = ['copies', 'claims', 'board', 'table', 'fcgr', 'timing-claims'].map(read)
const said = Object.fromEntries(timing.cues.map(c => [c.id, c.text]))
const people = c => c.name !== 'CHM13#0'
const jump = name => copies[name].chromosomes.filter(c => people(c) && c.jumps)
// the table counts CHM13, a reference genome, with the people
const lostWithReference = name => copies[name].chromosomes.filter(c => c.jumps && c.copies < copies[name].copies)
const lost = name => jump(name).filter(c => c.copies < copies[name].copies)
const right = i => board.runs[i].state.filter(s => s === 'right').length
const newest = board.runs.at(-1).state
const [flna, ctrb] = claims.turns
const back = (t, zone) => t.chromosomes.filter(c => people(c) && c.back[zone] > 0.5).length
const size = t => t.chromosomes.filter(people).length
// which have the inside on the other strand than both sides, in their own assemblies
const byStrand = t => copies.turns[t.name].filter(c => people(c) && c.before === c.after && c.inside === -c.before)
const inGraph = t => t.chromosomes.filter(c => people(c) && c.back[1] > 0.5)
const same = (a, b) => a.map(c => c.name).sort().join() === b.map(c => c.name).sort().join()
const places = Object.keys(copies).filter(p => p !== 'turns')
const gained = board.rows.filter((_, i) => board.runs[0].state[i] !== 'right' && newest[i] === 'right')

const wrongRow = table.find(l => l.lost === 0)
const globin = board.rows.findIndex(r => r.start === '5249062')
// the two genes, among those that jump and that no break in the assembly hides
const told = fcgr.chromosomes.filter(c => !c.split)
const with3 = (a, b) => told.filter(c => c.genes.includes('FCGR3A') === a && c.genes.includes('FCGR3B') === b).length
const inJump = name => fcgr.genes.filter(g => g.name === name).every(g => g.start > fcgr.start && g.end < fcgr.end)
const facts = [
  ['ask', '462 of them', places.every(p => copies[p].chromosomes.filter(people).length === 462)],
  ['ugt', '229 jump, and none of them has it', jump('UGT2B17').length === 229 && jump('UGT2B17').every(c => c.copies === 0)],
  ['ugt', 'The other 233 all do', copies.UGT2B17.chromosomes.filter(c => people(c) && !c.jumps && c.copies > 0).length === 233],
  ['globin', '346 make', jump('HBG').length === 346],
  ['globin', '342 of them still have two copies or more', jump('HBG').filter(c => c.copies >= 2).length === 342],
  ['globin', 'Only four', lost('HBG').length === 4],
  ['beside', 'a few dozen letters later', claims.beside.filter(c => c.own).every(c => c.after > 23 && c.after < 61)],
  ['fcgr', '41 chromosomes make the same jump', fcgr.chromosomes.length === 41 && fcgr.chromosomes.every(people)],
  ['fcgr', 'drawn over FCGR3A', inJump('FCGR3A') && !inJump('FCGR3B')],
  ['named', '36 of the 41 have FCGR3A, and lack FCGR3B', with3(true, false) === 36],
  ['named', 'Four do lack FCGR3A', with3(false, true) === 4],
  ['named', 'The last is in two pieces', fcgr.chromosomes.length - told.length === 1 && with3(true, true) + with3(false, false) === 0],
  ['gap', '3.6 million', ((claims.gap.end - claims.gap.start) / 1e6).toFixed(1) === '3.6' && claims.gap.n * 2 > claims.gap.own],
  ['break', 'over 90 million', Math.floor((claims.break.end - claims.break.start) / 1e6) === 90],
  ['break', 'more than half of its X', (claims.break.end - claims.break.start) * 2 > claims.break.chromBp],
  ['turned', '346 X chromosomes', size(flna) === 346],
  ['turned', 'all run forwards on both sides', back(flna, 0) === 0 && back(flna, 2) === 0],
  ['turned', '190 run backwards', back(flna, 1) === 190],
  ['odd', '439 of 462', back(ctrb, 1) === 439 && size(ctrb) === 462],
  ['ends', '11 thousand', board.repeats.every(([a, b]) => Math.floor((b - a) / 1000) === 11)],
  ['five', 'gave the same five', places.length === 5 && places.every(p => board.said[p] === lostWithReference(p).length)],
  ['five', 'the same two inversions', claims.turns.length === 2 && claims.turns.every(t => same(byStrand(t), inGraph(t)))],
  ['all', 'all 22 human deletions', table.length === 22],
  ['all', '19 match', table.filter(l => l.lost === l.said).length === 19],
  ['all', 'two are close', table.filter(l => l.lost !== l.said && l.lost && Math.abs(l.lost - l.said) <= l.said / 10).length === 2],
  ['all', 'one was our mistake', table.filter(l => l.lost === 0).length === 1],
  ['moved', '463 chromosomes', wrongRow.said === 463 && wrongRow.jump === 463],
  ['moved', '22 thousand', Math.round((wrongRow.end - wrongRow.start) / 1000) === 22],
  ['moved', 'We have corrected the table', board.rows.find(r => r.start === String(wrongRow.start)).expect === 'skipped'],
  ['table', '117 entries', board.rows.length === 117],
  ['table', 'eight species', new Set(board.rows.map(r => r.page)).size === 8],
  ['replay', 'We ran three releases', board.runs.length === 3],
  ['replay', '24 December gets 34 right', right(0) === 34 && board.runs[0].date === '24 December'],
  ['replay', "the next day's gets 84", right(1) === 84 && board.runs[1].date === '25 December'],
  ['replay', 'version 40.3 gets 97', right(2) === 97 && board.runs[2].version.startsWith('40.3.')],
  ['replay', 'the first two say that 347 lost a copy', [0, 1].every(i => board.runs[i].drawn[globin] === 'drawn in 347 haplotypes, true of 4')],
  ['replay', 'The newest says four', newest[globin] === 'right' && board.said.HBG === 4],
  ['replay', 'The other 20', newest.filter(s => s === 'waits').length === 20 && !newest.includes('wrong')],
  ['hard', 'most of the gain is one fault, in the tomato genomes', gained.filter(r => r.page === 'tomato' && r.what.includes('alignments that touch')).length * 2 > gained.length],
]
const wrong = facts.filter(([line, words, holds]) => !holds || !said[line].includes(words))
for (const [line, words, holds] of wrong) console.log(`${line}: "${words}" ${holds ? 'is no longer said' : 'is not what the data has'}`)
console.log(`${facts.length - wrong.length} of ${facts.length} numbers hold in the second film`)
process.exit(wrong.length ? 1 : 0)

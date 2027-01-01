// What jb2hubs' page calls a row on every dataset but the human one: the first two of the animals or lines it stands for,
// each named once though several haplotypes have the name, and how many more: "Basenji, Beagle and 11 more". Worked out here
// from the row's own haplotypes and the dataset's list of names (pangenomeDataset.ts, memberNames), not by the page's
// pangenomeMemberNames.ts. A page with no such list calls a row "Group 2", by its place.
const SHOWN = 2
// a list that is a spelling, not names: the files' name of a line less its assembler, its `_` a space
const SPELLED = { line: sample => sample.replace(/_HiFi$/, '').split('_').join(' ') }

export function rowCalled(i, members, names) {
  if (names === undefined) return `Group ${i + 1}`
  if (typeof names === 'string' && !SPELLED[names]) throw new Error(`the page spells its rows' names by "${names}", which animals.mjs has no reading of`)
  const said = new Set()
  for (const h of members) {
    const [sample] = h.split('#')
    said.add(typeof names === 'string' ? SPELLED[names](sample) : (names[sample] ?? sample))
  }
  const all = [...said]
  return all.length > SHOWN ? `${all.slice(0, SHOWN).join(', ')} and ${all.length - SHOWN} more` : all.join(', ')
}

// a row's name at the head of a string, as {animals}, so that every row's strings read as one template
export const unnamedRow = (rows, names) => {
  if (names === undefined) return text => text
  const called = [...new Set(rows.map((r, i) => rowCalled(i, r.members, names)))].sort((a, b) => b.length - a.length)
  return text => {
    const name = called.find(c => text === c || text.startsWith(`${c}: `) || text.startsWith(`${c} · `))
    return name === undefined ? text : `{animals}${text.slice(name.length)}`
  }
}

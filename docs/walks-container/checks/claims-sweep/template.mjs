// A printed string as a template: names, places and numbers replaced by
// what kind of thing they are, so two windows' strings of one kind read the
// same and a new kind stands out. Lists of names collapse to one.

const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// The label of a branch of a fold, as a hover states it: one size or the least and most of a cluster read as {bp}, its
// haplotypes, alone or of those spanning it, as {haplotypes}, and whom of them the list names as {some}
const SIZES = /(?:about )?\{bp\}(?: to \{bp\})?/g
const CARRIERS = /, \{n\}(?: of \{n\} spanning)? haplotypes?(?=;|$)/
const eventLine = t =>
  /^(?:breakpoint: )?(?:skips|adds|inversion|repeat|out-of-order|junction|overhang|length only|walk end)\b/.test(t) && CARRIERS.test(t)
    ? t
        .replace(CARRIERS, ', {haplotypes}')
        .replace(SIZES, '{bp}')
        .replace(' (cluster of {n} alleles)', '')
        .replace(/; (?:all of them|it|\{n\} of them) may have it near by$/, '; {some} may have it near by')
    : t

export function templater(samples, references = []) {
  const refWord = new RegExp(`\\b(?:${['GRCh38', 'CHM13', 'hg38', 'T2T-CHM13', ...references].map(escape).join('|')}) (?:[Cc]hr[\\w]+)`, 'g')
  const sampleWord = samples.length > 0 ? new RegExp(`\\b(?:${samples.map(escape).join('|')})\\b`, 'g') : undefined
  return text => {
    const named = text
      .replace(/[A-Za-z0-9_.#-]+:[\d,.]+-[\d,.]*[\d,](?: [kM]b\b)?/g, '{range}')
      .replace(/[A-Za-z0-9_.-]+#\d+#[A-Za-z0-9_.-]+/g, '{walk}')
      .replace(/\b[A-Za-z0-9_.-]+#\d+\b/g, '{hap}')
      .replace(/\b\d+~\d+\b/g, '{node}')
      .replace(/\boff:\d+:\d+/g, '{node}')
      .replace(refWord, '{ref}')
    const plain = sampleWord ? named.replace(sampleWord, '{sample}') : named
    return eventLine(
      plain
        .replace(/[<>]?\d[\d,]*(?:\.\d+)?%/g, '{p}%')
        .replace(/\d[\d,]*(?:\.\d+)?(?:–\d[\d,]*(?:\.\d+)?)? ?(?:bp|kb|Mb)\b/g, '{bp}')
        .replace(/\b\d[\d,]*(?:\.\d+)?\b/g, '{n}')
        .replace(/(\{(?:walk|hap|sample|node)\})(?:, \1)+/g, '$1'),
    )
  }
}

// jb2hubs' page as a small grammar, so its lists of any length and order read
// as one template each while a new word, or a number its verb disagrees with,
// stands out. A change mark's own hover keeps its words
const CHANGE = /(?:skips|adds) ~?\{bp\}(?:–~?\{bp\})?|\{bp\}(?:–\{bp\})? (?:duplication|inversion|shorter|longer)|\{bp\}(?:–\{bp\})? replaced by \{bp\}(?:–\{bp\})?/g
const listed = t => t.replace(CHANGE, '{change}').replace(/(\{change\}|unknown)(?:, \1)+/g, '$1')
const number = s => Number(s.replaceAll(',', ''))

// a row's name: its items joined by ", ", each a change, a state or a cited
// allele, an item's edge words after it, any of them placed with " at ";
// ", and N more changes" after the first, and in its hover and label the
// haplotype among its members
export const ROW_PLACES = new Set(['span.ui-lane-name', 'span.ui-lane-name@title', 'button.ui-lane@aria-label', 'div.ui-lane[role=group]@aria-label'])
const SIZE = '~?\\{bp\\}(?:–~?\\{bp\\})?'
const AT = '(?: at (?:\\{bp\\}|\\{n\\}(?:–\\{n\\})?))?'
const ROW_ITEM = new RegExp(
  `^(?:~?\\{change\\}|${SIZE} replaced by ${SIZE}|unknown|\\{allele\\}|\\{allele change\\})${AT}$`,
)
const ROW_EDGE = new RegExp(`^(?:starting before this window|ending after this window|starting before and ending after this window)${AT}$`)
const ROW_TAIL = /, \{hap\} among them$/
// "unknown at" stands once for all its places, "A, B and C Mb", which read as one
const PLACE = '\\{n\\}(?:–\\{n\\})?'
const PLACES = new RegExp(`(?<=unknown at )(?:${PLACE}, )*${PLACE} and (?=(?:\\{bp\\}|${PLACE})$)`)
const MORE = /, and ([\d,]+) more (changes?)(?=, \S+ among them$|$)/
function rowName(text, t) {
  const among = ROW_TAIL.exec(t)?.[0] ?? ''
  const name = listed(t.slice(0, t.length - among.length).replace(PLACES, ''))
  const more = MORE.exec(text)
  const tail = /, and \{n\} more changes?$/.exec(name)?.[0] ?? ''
  const items = name.slice(0, name.length - tail.length).split(', ')
  const agrees = !tail || (!!more && (number(more[1]) === 1) === (more[2] === 'change'))
  const parsed = items.every((item, i) => ROW_ITEM.test(item) || (i > 0 && ROW_EDGE.test(item) && !ROW_EDGE.test(items[i - 1])))
  return agrees && parsed ? `{changes}${tail ? ', and {n} more changes' : ''}${among}` : undefined
}

// a lane's heading, in the fold's frame: its row's name, how many haplotypes the row has where it has more than one, and
// the one drawn
export const LANE = 'frame lane'
// what a row is called wherever it is drawn, by its place in the map, and by the cited alleles its haplotypes make after
// that: "Group 2 · CYP2D6*5". Its hover on the gene rows and what a screen reader says of it lead with "Group 2: ". Where
// the dataset names its animals they stand in place of "Group 2", as {animals} (animals.mjs)
export const GROUP = /^(?:Group [\d,]+|\{animals\})(?:: |$)/
const LANE_TAIL = /(?: · ([\d,]+) haplotypes)? · \S+$/
function laneHeading(text, template) {
  const [tail = '', count] = LANE_TAIL.exec(text) ?? []
  const name = text.slice(0, text.length - tail.length)
  const row = rowName(name, template(name)) ?? listed(template(name))
  return tail === '' || (count !== undefined && number(count) < 2) ? undefined : `${row}${template(tail)}`
}

export const pageTemplate = (place, text, template) => {
  const group = (ROW_PLACES.has(place) || place === LANE) && GROUP.exec(text)?.[0]
  if (group && group.length < text.length) return pageTemplate(place, text.slice(group.length), template).replace('] ', `] ${group.startsWith('{') ? '{animals}' : 'Group {n}'}: `)
  const t = template(text)
  return `[${place}] ${
    place.startsWith('span.ui-mark')
      ? t
      : ((ROW_PLACES.has(place) ? rowName(text, t) : place === LANE ? laneHeading(text, template) : undefined) ?? listed(t))
  }`
}

export function readTemplates(text) {
  return new Map(
    text
      .split('\n')
      .filter(line => line.trim() !== '' && !line.startsWith('#'))
      .map(line => {
        const [template, row = '', window = '', holds = '', outside = ''] = line.split('\t')
        return [template, { row, window, holds, outside }]
      }),
  )
}

const TRUTH_CHECKS = new Set(['siteLengths', 'counts', 'hollowBp', 'pageRows', 'pageFloor', 'pageRuler', 'pageRegion'])
const CONSISTENCY_CHECKS = new Set(['foldScope', 'zoom', 'pageGenes', 'pageAbridged', 'pageAlleles', 'pageGraph', 'pageComplex', 'pageGroups'])
export const statusOf = holds => {
  const [kind, checks = ''] = holds.split(':')
  const named = checks.split(',').filter(Boolean)
  const known = kind === 'truth' ? TRUTH_CHECKS : kind === 'consistency' ? CONSISTENCY_CHECKS : undefined
  const unknown = named.filter(c => !known?.has(c))
  return holds === ''
    ? 'unassessed'
    : holds === 'none'
      ? 'none'
      : known && named.length > 0 && unknown.length === 0
        ? kind === 'truth'
          ? 'truth-checked'
          : 'consistency-only'
        : `unknown holds "${holds}"`
}
export const numbered = template => /\{(?:n|bp|p|changes?|range)\}/.test(template)

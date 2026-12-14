// A printed string as a template: names, places and numbers replaced by
// what kind of thing they are, so two windows' strings of one kind read the
// same and a new kind stands out. Lists of names collapse to one.

const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function templater(samples) {
  const sampleWord = samples.length > 0 ? new RegExp(`\\b(?:${samples.map(escape).join('|')})\\b`, 'g') : undefined
  return text => {
    const named = text
      .replace(/[A-Za-z0-9_.#-]+:[\d,]+-[\d,]+/g, '{range}')
      .replace(/[A-Za-z0-9_.-]+#\d+#[A-Za-z0-9_.-]+/g, '{walk}')
      .replace(/\b[A-Za-z0-9_.-]+#\d+\b/g, '{hap}')
      .replace(/\b\d+~\d+\b/g, '{node}')
      .replace(/\boff:\d+:\d+/g, '{node}')
      .replace(/\b(?:GRCh38|CHM13|hg38|T2T-CHM13) (?:chr[\w]+)/g, '{ref}')
    const plain = sampleWord ? named.replace(sampleWord, '{sample}') : named
    return plain
      .replace(/[<>]?\d[\d,]*(?:\.\d+)?%/g, '{p}%')
      .replace(/\d[\d,]*(?:\.\d+)?(?:–\d[\d,]*(?:\.\d+)?)? ?(?:bp|kb|Mb)\b/g, '{bp}')
      .replace(/\b\d[\d,]*(?:\.\d+)?\b/g, '{n}')
      .replace(/(\{(?:walk|hap|sample|node)\})(?:, \1)+/g, '$1')
  }
}

// jb2hubs' page as a small grammar, so its lists of any length and order read
// as one template each while a new word, or a number its verb disagrees with,
// stands out. A change mark's own hover keeps its words
const CHANGE = /\{bp\}(?:–\{bp\})? (?:deletion|insertion|duplication|inversion|shorter|longer)|\{bp\}(?:–\{bp\})? replaced by \{bp\}(?:–\{bp\})?|\{bp\}(?:–\{bp\})? realigned(?:, \{bp\} (?:shorter|longer))?/g
const listed = t => t.replace(CHANGE, '{change}').replace(/(\{change\}|no call|not aligned|rarer change|another route)(?:, \1)+/g, '$1')
const number = s => Number(s.replaceAll(',', ''))

// a row's name: its items joined by ", ", each a change, a state or a cited
// allele, an item's edge words after it, any of them placed with " at ";
// "and N more changes" after the first, and in its hover and label the
// row's count
const ROW_PLACES = new Set(['span.ui-lane-name', 'span.ui-lane-name@title', 'button.ui-lane@aria-label'])
const SIZE = '~?\\{bp\\}(?:–~?\\{bp\\})?'
const AT = '(?: at (?:\\{bp\\}|\\{n\\}(?:–\\{n\\})?))?'
const ROW_ITEM = new RegExp(
  `^(?:~?\\{change\\}|${SIZE} replaced by ${SIZE}|no call|not aligned|another change|rarer change|another route|change running past the window's (?:start|end)|\\{allele\\}|\\{allele change\\})${AT}$`,
)
const ROW_EDGE = new RegExp(`^(?:starting before this window|ending after this window|starting before and ending after this window)${AT}$`)
const ROW_COUNT = /, \{n\} of \{n\} haplotypes(?:, .*)?$/
const MORE = / and ([\d,]+) more (changes?)(?=, [\d,]+ of [\d,]+ haplotypes|$)/
function rowName(text, t) {
  const count = ROW_COUNT.exec(t)?.[0] ?? ''
  const name = listed(t.slice(0, t.length - count.length))
  const more = MORE.exec(text)
  const tail = / and \{n\} more changes?$/.exec(name)?.[0] ?? ''
  const items = name.slice(0, name.length - tail.length).split(', ')
  const agrees = !tail || (!!more && (number(more[1]) === 1) === (more[2] === 'change'))
  const parsed = items.every((item, i) => ROW_ITEM.test(item) || (i > 0 && ROW_EDGE.test(item) && !ROW_EDGE.test(items[i - 1])))
  return agrees && parsed ? `{changes}${tail ? ' and {n} more changes' : ''}${count}` : undefined
}

// the reading sentence: why the haplotypes left out of the rows are, each
// reason a count and its verb, joined "a, b and c"; a reason of the floor
// keeps it in the template, as pageFloor holds it
const REASONS = new Set([
  'have a change of {bp} or more running past this window',
  'have a change of {bp} or more inside this window',
  'have no call at part of this window',
  'are aligned to only part of this window',
  'are not read whole here',
  'have a structure here that fewer than {p}% share',
])
const PLURAL = { has: 'have', is: 'are', have: 'have', are: 'are' }
const singular = verb => verb === 'has' || verb === 'is'
const REASON_HEADS = [
  /^(?<head>Of the other [\d,]+, )(?<list>.+)\.$/,
  /^(?<head>Of the (?<n>[\d,]+) (?<noun>haplotypes?) the graph calls here, )(?<list>.+)\.$/,
  /^(?<head>Of the graph's (?<n>[\d,]+) (?<noun>haplotypes?), )(?<list>.+)\.$/,
]
function reasons(text, template) {
  const found = REASON_HEADS.map(re => re.exec(text)?.groups).find(Boolean)
  const said = found?.list.split(', ').flatMap((p, i, all) => (i === all.length - 1 ? p.split(' and ') : [p])) ?? []
  const parts = said.map(p => /^([\d,]+) (has|have|is|are) (.+)$/.exec(p))
  const kinds = parts.map(p => p && `${PLURAL[p[2]]} ${template(p[3])}`)
  const ok =
    !!found &&
    parts.length > 1 &&
    (found.n === undefined || (number(found.n) === 1) === (found.noun === 'haplotype')) &&
    parts.every(p => p && (number(p[1]) === 1) === singular(p[2])) &&
    kinds.every(k => REASONS.has(k)) &&
    new Set(kinds).size === kinds.length
  return ok ? `${template(found.head)}${kinds.some(k => k.includes('{bp}')) ? '{reasons with a change of {bp} or more}' : '{reasons}'}.` : undefined
}

// a sentence with one reason keeps its words, its number held to its verb
const ONE_REASON = [/^The other ([\d,]+) (has|have|is|are) /, /^The ([\d,]+) (haplotypes?) the graph calls here (has|have|is|are) /, /^The graph's ([\d,]+) (haplotypes?) (has|have|is|are) /]
const disagrees = text => {
  const m = ONE_REASON.map(re => re.exec(text)).find(Boolean)
  const verb = m?.at(-1)
  return !!m && (m.length === 4 ? (number(m[1]) === 1) !== (m[2] === 'haplotype') || (number(m[1]) === 1) !== singular(verb) : number(m[1]) === 1 || singular(verb))
}

export const pageTemplate = (place, text, template) => {
  const t = template(text)
  return `[${place}] ${
    place.startsWith('span.ui-mark')
      ? t
      : ((ROW_PLACES.has(place) ? rowName(text, t) : undefined) ?? reasons(text, template) ?? (disagrees(text) ? `{disagrees} ${listed(t)}` : listed(t)))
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

const TRUTH_CHECKS = new Set(['siteLengths', 'shares', 'hollowBp', 'pageRows', 'pageCounts', 'pageSentences', 'pageFloor', 'pageRuler', 'pageRegion'])
const CONSISTENCY_CHECKS = new Set(['foldScope', 'zoom', 'pageGenes', 'pageAbridged', 'pageAlleles', 'pageBands'])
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

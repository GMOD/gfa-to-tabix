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

// jb2hubs' row names list a row's changes in any number and order, so there
// each is {change}; a change mark's own hover keeps its words
const CHANGE = /\{bp\}(?:–\{bp\})? (?:deletion|insertion|duplication|inversion|shorter|longer)|\{bp\}(?:–\{bp\})? replaced by \{bp\}(?:–\{bp\})?|\{bp\}(?:–\{bp\})? realigned(?:, \{bp\} (?:shorter|longer))?/g
export const pageTemplate = (place, t) =>
  `[${place}] ${place.startsWith('span.ui-mark') ? t : t.replace(CHANGE, '{change}').replace(/(\{change\}|not aligned|rarer change|another route)(?:, \1)+/g, '$1')}`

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

const TRUTH_CHECKS = new Set(['ownSizes', 'rangeEnds', 'pastEdge', 'referenceRule', 'leftOutRow', 'headlineCarriers', 'siteLengths', 'shares', 'hollowBp', 'pageRows', 'pageCounts', 'pageSentences', 'pageFloor', 'pageRuler', 'pageRegion'])
const CONSISTENCY_CHECKS = new Set(['labelHovers', 'compareForms', 'headlineShare', 'foldScope', 'zoom', 'pageGenes', 'pageAbridged'])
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
export const numbered = template => /\{(?:n|bp|p|change|range)\}/.test(template)

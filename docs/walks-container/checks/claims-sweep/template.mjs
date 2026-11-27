// A printed string as a template: names, places and numbers replaced by
// what kind of thing they are, so two windows' strings of one kind read the
// same and a new kind stands out. Lists of names collapse to one.

const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function templater(samples) {
  const sampleWord = samples.length > 0 ? new RegExp(`\\b(?:${samples.map(escape).join('|')})\\b`, 'g') : undefined
  return text => {
    const named = text
      .replace(/[A-Za-z0-9_.-]+#\d+#[A-Za-z0-9_.:-]+?(?=$|[\s,;)'\]]|'s)/g, '{walk}')
      .replace(/\b[A-Za-z0-9_.-]+#\d+\b/g, '{hap}')
      .replace(/(?:\{walk\}|\b[A-Za-z0-9_.-]+):[\d,]+-[\d,]+/g, '{range}')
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

export function readTemplates(text) {
  return new Map(
    text
      .split('\n')
      .filter(line => line.trim() !== '' && !line.startsWith('#'))
      .map(line => {
        const [template, row = ''] = line.split('\t')
        return [template, row]
      }),
  )
}

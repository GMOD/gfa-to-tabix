// headline-share-study.mjs <jb2hubs website dir> <walks file> <windows.jsonl> > out.jsonl
// For each window: the headline's lead change and share, against the rows that show that change
import { readFileSync } from 'node:fs'

const [dir, walksPath, windowsPath] = process.argv.slice(2)
const src = f => import(`${dir}/src/pangenome/${f}.ts`)
const gt = await import(`${dir}/node_modules/@gmod/gfa-tabix/esm/index.js`)
const [walkForms, panels, prose, windows] = await Promise.all(['pangenomeWalkForms', 'pangenomePanels', 'pangenomeProse', 'pangenomeWindow'].map(src))
const file = new gt.WalkFile({ walksPath })

const sameMark = (a, b) => a.site === b.site && a.kind === b.kind && a.refStart === b.refStart && a.refEnd === b.refEnd && a.altLength === b.altLength
const pct = (n, d) => (d === 0 ? null : (100 * n) / d)

for (const line of readFileSync(windowsPath, 'utf8').split('\n').filter(Boolean)) {
  const w = JSON.parse(line)
  const [, refName, start, end] = /#([^#:]+):(\d+)-(\d+)$/.exec(w.id)
  const region = { chrom: refName, start: +start, end: +end }
  const out = { id: w.id }
  try {
    if (windows.isWide({ ...region, refName })) throw new Error('wide')
    const forms = await walkForms.walkFileForms(file, region)
    const win = forms.widened ?? region
    const panel = panels.structuralPanel(forms, { windowBp: win.end - win.start, exact: true })
    if (!panel) {
      out.none = 'no panel'
    } else {
      const text = prose.headline(panel, 'GRCh38')
      const lead = /^(Largest common|Commonest) change: (.*), in (Under 1%|under 1%|\d+%) of haplotypes aligned there\./.exec(text)
      out.headline = text.split('. ')[0]
      if (lead) {
        const change = panel.changes.find(c => c.mark.kind !== 'shift' && panels.nameChange(panel, c.mark) === lead[2]) ?? panel.changes.find(c => panels.nameChange(panel, c.mark) === lead[2])
        const rows = panel.rows.filter(r => r.marks.some(m => sameMark(m, change.mark)))
        const similarRows = panel.rows.filter(r => r.marks.some(m => m.kind !== 'shift' && panels.similar(m, change.mark)))
        const inRows = rows.reduce((n, r) => n + r.members.length, 0)
        const inSimilarRows = similarRows.reduce((n, r) => n + r.members.length, 0)
        const shown = new Set(similarRows.flatMap(r => r.members))
        out.carriersShown = (change.members ?? []).filter(h => shown.has(h)).length
        out.similarMembers = new Set(panel.changes.filter(c => c.mark.kind !== 'shift' && panels.similar(c.mark, change.mark)).flatMap(c => c.members ?? [])).size
        const formsWith = forms.forms.filter(f => (f.marks ?? []).some(m => m.kind !== 'shift' && panels.similar(m, change.mark)))
        out.inSimilarForms = new Set(formsWith.flatMap(f => f.members)).size
        out.forms = forms.forms.length
        out.kind = lead[1]
        out.said = lead[3]
        out.carriers = change.carriers
        out.similarCarriers = change.similarCarriers
        out.alignedAt = panels.alignedAt(panel, change.mark)
        out.placed = panel.placed
        out.rows = rows.map(r => ({ label: r.label, members: r.members.length, marks: r.marks.length }))
        out.inRows = inRows
        out.inSimilarRows = inSimilarRows
        out.aloneRow = rows.length === 1 && rows[0].marks.length === 1
        out.rowShare = pct(inRows, panel.placed)
        out.similarRowShare = pct(inSimilarRows, panel.placed)
        out.saidShare = lead[3].toLowerCase() === 'under 1%' ? 0.5 : parseInt(lead[3])
      }
    }
  } catch (e) {
    out.error = String(e.message ?? e).slice(0, 200)
  }
  console.log(JSON.stringify(out))
}

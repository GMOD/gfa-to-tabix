// node rows.mjs <jb2hubs clone> <local walks.gz> <out dir> [id,id]
// DATASET=fly reads another dataset's page (default hprc).
// Each example's rows as the page's regionAnswer gives them (walkFacts in
// scripts/checkPangenomeGraphs.mjs), and the length of every node the window's
// walks visit, read in full from the local copy of the walk file.

import fs from 'node:fs'
import { createRequire } from 'node:module'

const [root, walksPath, out, only] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })

const site = file => import(`${root}/website/src/pangenome/${file}`)
const { PANGENOME_DATASETS } = await site('pangenomeDataset.ts')
const { EXCLUDED_SAMPLES } = await site('pangenomeSvStates.ts')
const { regionAnswer } = await site('pangenomeAnswer.ts')
const { pangenomeExamples, unlistedExamples } = await site(
  'pangenomeExamples.ts',
)
const { referenceRowLabel } = await site('pangenomeProse.ts')
const fromWebsite = createRequire(`${root}/website/package.json`)
const gfaTabix = await import(fromWebsite.resolve('@gmod/gfa-tabix'))

const DATASET = PANGENOME_DATASETS.find(d => d.id === (process.env.DATASET ?? 'hprc'))
const REFERENCE = DATASET.reference.label
const listed = pangenomeExamples(DATASET)
const curated = unlistedExamples(DATASET)
const wanted = only ? new Set(only.split(',')) : undefined
const local = new gfaTabix.WalkFile({ walksPath })

for (const [kind, examples] of [
  ['listed', listed],
  ['curated', curated],
]) {
  for (const example of examples.filter(e => !wanted || wanted.has(e.id))) {
    const t0 = Date.now()
    const result = { id: example.id, kind, asked: example.region }
    try {
      const answer = await regionAnswer(DATASET, listed, example.region)
      const { region, reading } = answer
      const panel = reading?.panel
      Object.assign(result, {
        region,
        widenedFrom: answer.widenedFrom,
        formsError: answer.formsError,
        floorBp: reading?.floorBp ?? panel?.floorBp,
        tooManyUnplaced: reading?.tooManyUnplaced,
        pastEdge: reading?.notReadWhole,
        omitted: reading?.matrixRows.omitted,
        owned: panel?.owned,
        panelKeys: panel ? Object.keys(panel) : [],
        excluded: [REFERENCE, ...EXCLUDED_SAMPLES],
        rows: (panel?.rows ?? []).map(r => ({
          name: r.label === '' ? referenceRowLabel(panel, REFERENCE) : r.label,
          reference: r.label === '',
          members: r.members,
          marks: r.marks,
        })),
      })
      const { tables } = await local.getGraphForRange(
        region.chrom,
        region.start,
        region.end,
        {
          context: 1000,
          unabridged: 'all',
          stepBudget: Infinity,
          byteBudget: Infinity,
          departureByteBudget: Infinity,
          links: 'none',
        },
      )
      const { names, lengths, placeholders } = tables.nodes
      const lines = []
      for (let i = 0; i < names.length; i++) {
        if (!placeholders?.[i]) {
          lines.push(`${names[i]}\t${lengths[i]}`)
        }
      }
      fs.writeFileSync(`${out}/${example.id}.lens.tsv`, lines.join('\n') + '\n')
      result.nodes = lines.length
    } catch (e) {
      result.error = String(e?.stack ?? e)
    }
    result.ms = Date.now() - t0
    fs.writeFileSync(`${out}/${example.id}.rows.json`, JSON.stringify(result))
    console.log(
      example.id,
      result.region ? `${result.region.chrom}:${result.region.start}-${result.region.end}` : '-',
      `floor ${result.floorBp}`,
      `rows ${result.rows?.length}`,
      `nodes ${result.nodes}`,
      result.error ? `ERROR ${result.error.split('\n')[0]}` : '',
      `${result.ms} ms`,
    )
  }
}

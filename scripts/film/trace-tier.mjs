// The coarse tier around RHD, as the graph track reads it zoomed out:  node trace-tier.mjs <out.json>
import { writeFileSync } from 'node:fs'

import { TabixIndexedFile } from '@gmod/tabix'

import { FAR, TIER } from './locus.mjs'

const file = new TabixIndexedFile({ url: TIER, tbiUrl: `${TIER}.tbi` })
const [nodes, links] = [[], []]
await file.getLines(`GRCh38#0#${FAR.chrom}`, FAR.start, FAR.end, text => {
  const c = text.split('\t')
  if (c[3] === 'L') links.push([c[4], c[5], c[6], +c[7], +c[8], +c[9], c[10], +c[11], +c[12], +c[13]])
  else nodes.push([+c[1], +c[2], c[4], +c[5], c[6], +c[7], +c[8]])
})
writeFileSync(process.argv[2], JSON.stringify({ nodes, links }))
console.log(nodes.length, 'nodes', links.length, 'links')

// node probe.mjs <jb2hubs clone> <walks.gz> chrom start end hap,hap
// What the walk file's whole-forms read gives named haplotypes: covered spans,
// passes twice, and departures of 50 bp or more

import { createRequire } from 'node:module'

const [root, walksPath, chrom, start, end, haps] = process.argv.slice(2)
const fromWebsite = createRequire(`${root}/website/package.json`)
const gfaTabix = await import(fromWebsite.resolve('@gmod/gfa-tabix'))
const file = new gfaTabix.WalkFile({ walksPath })
const result = await file.getWholeFormsForRange(chrom, Number(start), Number(end), {
  exclude: ['CHM13'],
})
const wanted = new Set(haps.split(','))
console.log('window', result.window ?? '', 'whole', result.whole)
const list = result.haplotypes ?? result.forms ?? result
for (const h of Array.isArray(list) ? list : []) {
  if (wanted.has(h.haplotype)) {
    console.log(
      h.haplotype,
      JSON.stringify({
        covered: h.covered,
        passedTwice: h.passedTwice,
        departures: h.departures
          .filter(d => Math.max(d.refEnd - d.refStart, d.altLength) >= 50)
          .map(d => [d.refStart, d.refEnd, d.altLength, d.invertedBp, d.repeatedBp, d.loaded]),
      }),
    )
  }
}
if (!Array.isArray(list)) {
  console.log(Object.keys(result))
}

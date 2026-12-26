// The place the film follows: RHD, the gene behind the plus or minus of a blood type, which a
// 70 kb deletion removes. GRCh38 chr1, 0-based and half-open.
export const WALKS = 'https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38.gapmarks.GRCh38.walks.gz'
export const WINDOW = { chrom: 'chr1', start: 25_255_000, end: 25_345_000 }
// The two tiles over the window and a little of those beside them
export const WIDE = { start: 25_222_000, end: 25_372_000 }
export const DELETION = { start: 25_265_418, end: 25_335_744 }
// Three people, two chromosomes each: with two, one and no copies of RHD.
export const PEOPLE = ['HG00097', 'HG00099', 'HG00126']
// The coarse tier the viewer reads past 1,000 bp a pixel, and the stretch the film zooms out to
export const TIER = 'https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38.joined.fold10000.graph.bed.gz'
export const FAR = { chrom: 'chr1', start: 20_000_000, end: 32_000_000 }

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
// Jumps the second film asks about: where they are, how many copies of the jumped stretch GRCh38 has there, and how far
// to each side a chromosome's own bases are read for more. An outside source names each: the known-variants table's rows
export const JUMPS = [
  { name: 'UGT2B17', chrom: 'chr4', start: 68_508_114, end: 68_625_427, copies: 1, near: 60_000 },
  { name: 'RHD', chrom: 'chr1', start: 25_265_418, end: 25_335_744, copies: 1, near: 60_000 },
  { name: 'HBG', chrom: 'chr11', start: 5_249_062, end: 5_253_982, copies: 2, near: 20_000 },
  { name: 'C4', chrom: 'chr6', start: 31_996_629, end: 32_029_366, copies: 2, near: 60_000 },
  { name: 'GSTM1', chrom: 'chr1', start: 109_683_912, end: 109_702_357, copies: 1, near: 30_000 },
]
// One jump that stands for two different losses. FCGR3A and FCGR3B lie in two close copies of the same stretch
export const FCGR = { chrom: 'chr1', start: 161_510_085, end: 161_591_409 }
// A jump over a hole in an assembly, and one between two alignments that nothing crosses
export const GAP = { chrom: 'chr16', start: 30_311_847, end: 33_912_805, name: 'NA18879#1' }
export const BREAK = {
  walks: 'https://jbrowse.org/demos/mouse_pangenome/mouse-mm39-minigraph.parted.mm39.walks.gz',
  chrom: 'chrX', start: 31_386_856, end: 122_118_295, name: 'C57BL_6NJ#1', chromBp: 169_476_592,
}
export const TURNS = [
  { name: 'FLNA and EMD', chrom: 'chrX', from: 154_320_000, to: 154_412_000, start: 154_347_245, end: 154_384_868 },
  { name: 'CTRB1 and CTRB2', chrom: 'chr16', from: 75_193_000, to: 75_236_000, start: 75_206_199, end: 75_222_761 },
]

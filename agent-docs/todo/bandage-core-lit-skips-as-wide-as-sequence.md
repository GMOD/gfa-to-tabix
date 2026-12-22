---
name: bandage-core-lit-skips-as-wide-as-sequence
description: A highlighted haplotype's strand is as thick along a deletion as along sequence. bandage-core branch thin-lit-skips draws it at 0.4 of the width and keys it, reviewed and tested on 12-22; it waits on the owner seeing the before and after page.
metadata:
  repo: bandage-core, jbrowse-plugin-graphgenomeviewer
---

# A highlighted deletion is drawn as thick as sequence

Built on bandage-core's `thin-lit-skips`: a lifted walk's lane is 0.4 as wide along
reference it skips, whether the deletion ends in view or past the window, and the key
has the skip's row whenever a lifted walk skips. A reader told nothing said rightly who
has RHD, CFHR3 and CFHR1, which the haplotypes' own gene annotations confirm.

**GSTM1 is no evidence for it.** The reader and the page of pictures both said HG03041#2
lacks the gene. Its annotation has GSTM1 12.5 kb past GSTM2, as HG01960#1's does: the
graph draws its copy as a skip and an insertion beside it. HG00133#1 does lack it. The
page was corrected on 12-22. Check a haplotype against
`jbrowse.org/pangenome/hprc-grch38/genes/<haplotype>.genes.bed.gz` before a picture of a
deletion says who lacks a gene.

**To fix before it is released:** the key's new row can make the key cover the drawing.
At UGT2B17 (chr4:68,490,000-68,650,000, anchored, 3 haplotypes) it hides the right end of
GRCh38's strand and half an exon, where the shorter key stood clear. The plugin's
`keyBandTop` (`src/GraphGenomeView/pane/fitViews.ts`) lets the key lie over the drawing
where it finds no band above it; why it finds none in a track this tall is not traced.

Once the owner has said yes to the pictures: land the branch, release core, bump the
plugin, `pnpm dep` in jbrowse-plugin-list, reshoot the figures it moves.

Left, whichever way that goes:

1. The `skips 70.3 kb` label again near the far end, or kept in view along the strand
2. The anchored layout's arch leaves the strand just short of its rounded end, which
   shows as a knob now that the arch is thin (UGT2B17). The shape is older than the width

[bandage-core-lit-skip-jog](bandage-core-lit-skip-jog.md) is the same question for short
skips.

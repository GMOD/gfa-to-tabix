---
name: bandage-core-lit-skips-as-wide-as-sequence
description: A highlighted haplotype's strand is as thick along a deletion as along sequence. bandage-core branch thin-lit-skips draws it at 0.4 of the width and keys it, reviewed and tested on 12-22; the owner approved it, and it lands after 35.1.1.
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

**The owner said yes on 12-22.** What is left to land, in order:

1. bandage-core 35.1.1 goes out first, from its own session. Then rebase `thin-lit-skips`
   on main and release it as 35.2.0
2. The plugin takes `key-clear-of-anchored` with 35.2.0. The key's new row covered
   GRCh38's strand at UGT2B17 in the anchored layout, which runs the track's whole width
   under the key; the branch moves the drawing below a key that would cover it
3. `pnpm dep` in jbrowse-plugin-list, then reshoot the tutorials' graph figures
   ([jbrowse-components-pangenome-tutorials](jbrowse-components-pangenome-tutorials.md))

Left after that:

1. The `skips 70.3 kb` label again near the far end, or kept in view along the strand
2. The anchored layout's arch leaves the strand just short of its rounded end, which
   shows as a knob now that the arch is thin (UGT2B17). The shape is older than the width

[bandage-core-lit-skip-jog](bandage-core-lit-skip-jog.md) is the same question for short
skips.

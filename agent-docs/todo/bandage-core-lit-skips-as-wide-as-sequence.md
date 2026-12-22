---
name: bandage-core-lit-skips-as-wide-as-sequence
description: A highlighted haplotype's strand is as thick along a deletion as along sequence. bandage-core branch thin-lit-skips draws it at 0.4 of the width and keys it, reviewed and tested on 12-22; the owner approved it, and it is live in plugin 13.24.0. Two small label and join defects are left.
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

**Live since 12-22**, with the owner's yes: bandage-core 35.2.0, plugin 13.24.0 on
jbrowse.org, panbandage and this repo's check scripts. The key's new row covered GRCh38's
strand at UGT2B17 in the anchored layout, so 13.24.0 also moves a drawing on the linear
view's own bp below a key that would cover it.

Left:

1. The `skips 70.3 kb` label again near the far end, or kept in view along the strand
2. The anchored layout's arch leaves the strand just short of its rounded end, which
   shows as a knob now that the arch is thin (UGT2B17). The shape is older than the width

Neither is worth doing on its own. The label is at the deletion's near end on purpose,
since in the middle it reads as the line's length (`openSkipSpots`), and a second one is
clutter now that the key names the thin line.

[bandage-core-lit-skip-jog](bandage-core-lit-skip-jog.md) is the same question for short
skips.

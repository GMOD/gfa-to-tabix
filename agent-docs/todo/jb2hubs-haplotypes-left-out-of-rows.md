---
name: jb2hubs-haplotypes-left-out-of-rows
description: Six haplotypes that the raw vg-deconstruct VCF calls in full are left out of their rows on jb2hubs' pangenome page (9 December comparison over the featured loci): five the page leaves unplaced or not read whole, and HG005#2 at FCGR, whose path skips the whole 81 kb stretch and which the page's reader calls "not aligned" there, so it sits in "in no row above" though it makes the row's changes.
metadata:
  repo: jb2hubs
---

# Haplotypes the VCF calls and the page leaves out of a row

- FCGR (chr1:161495001-161640000), "81 kb deletion and 2 more changes": 36 on
  the page, 37 in the VCF; HG005#2 (allele 46 at 161,510,085 deletes all
  81,325 bp, GT 45|46). A haplotype with no steps inside a place it deletes
  whole reads as "not aligned" there: likely a page fault
- FCGR, "82 kb insertion at 161.61 Mb": HG02273#1 (GT 30|0 at 161,613,097),
  unplaced on the page
- GSTM1, "18 kb deletion": HG03521#2 (GT 1|1), unplaced; the card reads 305
  where the VCF gives 306
- HBA, first row: NA20762#2, unplaced
- chr1:146,949,995-146,999,994: HG01252#1 and HG03874#2, among the page's
  "not read whole"
- A VCF genotype at a site means the haplotype's path crosses the whole site;
  what settles each is the haplotype's path pieces around the window in the
  GBZ
- Placement still comes from gfa-tabix (`jb2hubs-no-call-through-widened-site.md`)

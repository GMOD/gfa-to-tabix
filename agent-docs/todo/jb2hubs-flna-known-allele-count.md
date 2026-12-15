---
name: jb2hubs-flna-known-allele-count
description: The FLNA–EMD known-allele entry on jb2hubs states "190 of the 462 haplotypes are inverted relative to GRCh38, 156 are not and 116 have no call" in a JBrowse track attribute; the page's row and the raw VCF hold 189. Found by the go/no-go review of 15 December.
metadata:
  repo: jb2hubs
---

# FLNA's known-allele count is one off the row

`website/src/pangenome/pangenomeLoci.ts` (`flna-emd-inv`, `inPanel`) writes
"190 of the 462 haplotypes are inverted relative to GRCh38, 156 are not and
116 have no call" into the known-alleles track's `in_panel` attribute
(`pangenomeKnownAlleles.ts`). It is not on the pangenome page, which states
no count, but it shows in JBrowse's feature details.

The page's "38 kb inversion" row holds 189 haplotypes and all 189 carry the
inversion in the raw vg-deconstruct VCF, with 116 "."
(`docs/walks-container/checks/vcf-names/results-inversion-rows-20261215.txt`).
189 + 156 + 116 is 461.

- Find the 190th: CHM13, a haplotype not read whole, or a count from before
  a rebuild.
- State the VCF's numbers or no numbers. The other loci's `inPanel` strings
  with counts want the same check.

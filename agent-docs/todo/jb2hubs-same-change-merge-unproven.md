---
name: jb2hubs-same-change-merge-unproven
description: jb2hubs' walk rows put changes written alike within 500 bp at one spot (SAME_CHANGE_BP, truvari's default distance) without truvari's size-ratio and sequence tests; nothing shows the VCF's alleles agree where it merges. Keep the merge only where a check shows they do.
metadata:
  repo: jb2hubs
---

# The 500 bp merge of alike changes is unproven

- `spotsOf` (`pangenomeWalkForms.ts`) gives changes at one place, written
  alike to two figures, one spot where their starts and ends lie within
  `SAME_CHANGE_BP`, 500. Two-figure rounding joins 9,351 with 9,449 bp and
  splits 9,449 from 9,451
- truvari collapse, whose default distance this is, also requires a size
  ratio and sequence similarity; vg deconstruct's alleles and vcfwave merge
  nothing
- To do: with the 13 December method
  (`~/src/walks8-evidence/vcf-truth-20261213/`, `atwin.py`), list per window
  the haplotype pairs the page puts at one spot in one row and count those
  whose VCF allele traversals differ in the merged stretch, over the gate's
  windows. Where they agree the merge stays and the key says rows gather
  changes within 500 bp; where they do not, rows split on the exact span

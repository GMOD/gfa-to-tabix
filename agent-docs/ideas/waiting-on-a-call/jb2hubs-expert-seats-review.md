---
name: jb2hubs-expert-seats-review
description: A 9 December review of jb2hubs' pangenome page from two seats (a graph-genome expert, a human variation expert) found neither satisfied: the page names what GRCh38 lacks where each field names what a haplotype contains (copy number, gene content, named alleles), rows are whole-window combinations rather than per-site alleles, and the drawing has no node identity, scale or stated meaning for its loops. Waits on the owner's call on which of its proposals to build.
metadata:
  repo: jb2hubs
---

# What two kinds of expert would want from the pangenome page

- Trusted by both: sizes that match known units (6.4 kb HERV-K, 33 kb RCCX
  module, 85 kb CFHR3-CFHR1), frequencies that land where the literature does
  (CYP2D6*5 4%, Hp1 41%, UGT2B17 deletion 50%), counts that sum
- A deletion with an equal-sized insertion beside it is reported as two
  changes (GSTM1 82 haplotypes, C4 95, FCGR 36); both seats read it as one
  copy aligned elsewhere. The GSTM1 card's "the deletion: 387 of 461 (84%)"
  counted those 82; fixed with rows-as-written
- Variation seat, in order: name rows by gene content and copy number in each
  locus's nomenclature (C4 long and short, module count; duplications called
  duplications; genes inside inserted sequence); superpopulation shares and
  per-person genotype counts; per-site allele frequencies with coordinates
  and database links, combinations only where sites interact. Gene tracks
  with gaps (HBA's globins unlabelled, FCGR2C and HSPA7 absent); the CYP2D6
  window stops short of CYP2D7
- Graph seat, in order: make the drawing interrogable (node and path identity
  on hover, lengths, the graph named as minigraph-cactus v2.1 on GRCh38, a
  subgraph export); report equal-length pairs as "same length, aligned
  elsewhere" and key rows to snarl alleles; in tangled windows a
  haplotype-by-node matrix in place of the drawing. Cut: unlit grey threads
  with arrowheads, which read as edge direction
- PGA's rows are one copy-number histogram of a 19 kb unit split by alignment
  ("19 kb insertion", "1 bp replaced by 19 kb", "11 bp replaced by 19 kb")
- Figures they hold it against: Liao et al. 2023 complex-loci Bandage panels,
  Sekar et al. 2016 Fig. 1 for C4, PharmVar's CYP2D6 arrangements, the
  amylase structural-haplotype figures
- The copy-number readings in the review are arithmetic from row sizes, not
  checked against the data

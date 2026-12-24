---
name: build-layout-by-reference-link-depth
description: build should choose anchored or contig for a plain GFA by how many reference-to-reference link rows lie over a position, not by graph kind; anchored suits fly and bovine29 and badly breaks HPRC pggb chrY.
metadata:
  repo: gfa-to-tabix
---

# Choose a plain GFA's layout by a measured property

Review C of 12-21 (`ada:~/claude-scratch/fbp-review-c/`, `out/depth.jsonl`,
`out/paired.txt`) measured anchored against contig through the track's cut:

- fly (Minigraph-Cactus) and bovine29 (pggb): anchored reads half the rows,
  runs 2-6x faster and removes outside alleles from 60-83% of 10 kb windows
- HPRC pggb chrY: anchored 10 kb windows hold a median 13,630 nodes in 413
  pieces (contig: 7 in 1), folding in 7-119 s; 10,071 reference links
  straddle chrY:7.91-7.94 Mb
- The property: mean reference-to-reference link rows over a reference
  position in the anchored filing: chrY 4,017, bovine29 16.5, fly 0.1-0.2,
  HPRC rGFA 0.05. The writer knows it before writing a byte

Since 12-22 `build` tells the two apart by whether the reference passes a segment
twice: a tier is anchored where it passes none, contig elsewhere. What is left is a
graph such as bovine29, whose reference repeats 27,474 segments and whose anchored
tier is still far better: 1 of 40 windows of 14 kb at fault against contig's 20
(`ada:~/claude-scratch/design-a-1222/`).

The five-strain _E. coli_ pggb graph (2026-12-24, `scripts/check-tier.mjs` on its 50 bp
tier, windows of 40 and 200 kb): contig fails 123 of 140 windows, with 529 outside
alleles and 332 pieces that hold no reference; anchored fails 108, with none outside
and 246 such pieces. jbrowse-components' `scripts/build_ecoli_pangenome_graph.sh`
keeps contig because an anchored 15 kb window cut 628 segments of 715 kb, against 17.

To do: measure it on more graphs (pggb HPRC chromosomes, a cactus human
chromosome) to place a threshold between ~17 and ~4,000; `build` picks
contig above it and logs why. Fly, dog and arabidopsis are built with
`build --reference`, so a change of default changes their next fine index.
The deeper fix, filing the links the reference path walks at the pass
position, is a format question (alarm, three reviews).

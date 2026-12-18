---
name: walk-file-overview-tier
description: Walk files have no zoomed-out version, so megabase views are refused or take minutes. A December prototype built a coarse level from the walk file alone (each place a haplotype leaves and rejoins the reference by at least a threshold, with haplotype counts) that draws 5 Mb in under 2 s and loses no VCF allele of 10 kb or more; its pictures do not yet show a reversal, and no unit kind has been specified or reviewed.
metadata:
  repo: gfa-to-tabix, gfa-tabix-js
---

# An overview tier for walk files

Few-haplotype views at 1–10 Mb reach 26,000–440,000 nodes
(`docs/node-cap-study.md`), so readers refuse them; the index has a coarse
tier and bubbles, and the walk file has none. Readers ignore unit
kinds they do not know, so a tier could be added later without breaking
format 8 files.

- Prototype one on a branch: what it holds (for example folded bubbles and
  per-haplotype runs at a coarser tile), its size, and how a reader would
  draw from it at 1, 3 and 10 Mb. Measure it on chr22.
- Write it up with a Fable read. Adding a unit kind to `walks-format.md` is
  a format change: ADR 0011 and three reviews.
- Waits on a call because the bubble layer
  (`complete-adjacency-for-a-bubble-layer.md`) and the browser node cap
  (`browser-node-cap.md`) bear on what an overview should show.
- `../waiting-on-someone-else/lanes-coarse-table.md` and
  `../waiting-on-a-number/walk-files-in-place-of-the-index.md` wait on it.

## The events prototype, 17 and 18 December

Measured on ada from the hosted HPRC v2.1 MC GRCh38 walk file, all 464
haplotypes, chr1, 6, 8, 17 and 22. Scripts, results and pictures are in
`ada:~/work/speed-overview-1217/`, `~/work/speed-render-1217/` and
`~/work/speed-merge-1218/`; the page-load profile that prompted it is in
`~/work/speed-profile-1217/`. Results page:
https://claude.ai/artifact/9ihTavvnhsW3FD6gKYgGs5

- **Why a level and not a faster encoding:** on the locus pages gunzip takes
  3–41 ms and text parsing 2–82 ms per window; the wait is the reader's cut
  and the load and fold after it, which grow with haplotypes (MHC class II:
  0.4 s, 0.9 s and 7.9 s keeping 8, 40 and all). At MHC the page loads
  196,626 nodes and folds them to 6. A level helps only by removing that work
- **The level:** the reference cut at attach points, plus each place a
  haplotype leaves the reference and rejoins it (leave, rejoin, own bp, the
  strand at each end) where the larger of own bp and skipped reference is at
  least T, with a haplotype count. Same ends and strands and own bp within
  1% merge. It needs only the walk file: 11–33 s to decode a chromosome
- **Size:** at T = 10 kb a 5 Mb window is a median 73 drawn items and 165
  bytes gzip'd, worst 1,436 items; at 1 kb, 467 and worst 6,997; under
  10,000 in all 100 windows at both. Today the 8-haplotype cut of 5 Mb is a
  median 163,789 nodes and the all-haplotype cut is refused in 94 of 100
- **Against the raw vg deconstruct VCF:** 0 of 5,865 alleles of 10 kb or
  more lost; 136 of 37,110 at 1 kb; 378 of 118,110 at 50 bp. The decoder
  matches @gmod/gfa-tabix 14.2.1's departures on 8,483 records in 20
  windows. All 12 inversions tested are held as strand-switching events,
  the ten small ones with the VCF's allele counts
- **The two other candidates:** `vg snarls` bubble popping gives like counts
  but needs the whole GFA and 7–10 GB per chromosome, left 4–14% of snarls
  unplaced on GRCh38, and at chr1:144–149 Mb draws 126 routes of 5.7 Mb. A
  node-length filter keeps nothing at 10 kb: no node of this graph is over
  1,024 bp
- **Pictures:** MHC and ordinary windows read well. 8p23.1, 17q21.31,
  22q11.2 and chr1:144–149 Mb were hairballs: one inversion became 102
  events because its breakpoints sit in repeats. Merging within a breakpoint
  tolerance, pairing an inversion's two switches, drawing events that leave
  the window as stubs and hiding items under 5 haplotypes brought 8p23.1
  from 511 nodes to 82 and 17q21.31 from 112 to 22

## What the prototype leaves open

- Nothing in the picture says a stretch is walked in reverse, and no VCF
  record checks the reversal at 8p23.1 or 17q21.31
- Knots of 33–46 common items remain in the segmental duplications at
  8p23.1 and 22q11.2
- Hiding items under k haplotypes hides rare large variants; k is a reader
  setting, never a file rule
- Merging same-ends events of any own length draws the median length and
  misdraws 23 VCF alleles at 22q11.2 at T = 1 kb; a stub is drawn at a
  fixed length on an axis that otherwise means bp
- The prototype's counts on reference-to-reference links are estimates,
  and a haplotype that makes the same departure twice counts once
- Which haplotypes take each event (not only how many) is not held; the
  locus pages' rows would need it before this level could stand in for
  the cut and fold at dense loci
- AMY1's copy number is not made readable by merging
- No unit kind, row or pyramid of thresholds is specified. Adding one is a
  format change: ADR 0011 and three fresh reviews

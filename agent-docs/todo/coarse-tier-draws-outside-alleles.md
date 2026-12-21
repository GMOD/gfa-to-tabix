---
name: coarse-tier-draws-outside-alleles
description: The hosted HPRC graph track's coarse tier (fold10000, past 1000 bp/px) draws alleles from outside the window and keeps short alleles with a dangling end; outside alleles are dropped at cut time since reader 14.4.0 on anchored tiers; filing by landing points was built and dropped 12-21; the seven contig-layout tiers still draw them until rebuilt anchored.
metadata:
  repo: graph-walks, bandage-core, jbrowse-plugin-graphgenomeviewer, gfa-to-tabix
---

# The coarse tier draws alleles that are not in the window

Found 2026-12-18 by measuring a fold-tier overview, then reproduced on
published plugin 13.4.0 (@gmod/gfa-tabix 14.1.0, bandage-core 32.0.0,
graph-fold 4.2.1) by a second agent. Evidence:
`ada:~/work/fold-faults-verify-1218/findings.jsonl`. Not yet seen on screen
in JBrowse.

- **Outside alleles (F1).** gfa-to-tabix `src/anchor.rs:115-121` files an
  allele under the whole span of every reference segment it touches; @gmod/gfa-tabix
  `anchoredCut` (`src/rgfaBed.ts:236`) keeps every link on a segment in the
  window; bandage-core `clipToWindow` drops nothing outside. chr5:52–56 Mb
  keeps a 61,535 bp allele at 57.75 Mb; chr6:12–16 Mb one at the far end of
  a 10.74–19.22 Mb segment. Hops play no part: anchored cuts return before
  the hop loop
- **Dangling alleles kept (F2).** bandage-core `src/foldedCut.ts:69` folds
  with `cut: true`, which keeps any allele with a dangling end however
  short. Whole chr1 refolded at 1.35 Mb keeps 463 off-reference nodes of
  `fold10000`, none with `cut: false`. The dangling ends come from
  gfa-to-tabix's fold keeping one path back to the reference
- **Being built:** cut-side fixes (anchoredCut drops links landing outside
  the window; the plugin folds an anchored cut with `cut: false`), on
  branches `coarse-cut`, ahead of the cut-fixes release
- **Not built:** file an allele by where it lands (`anchor.rs`), and keep
  both ends of an allele in a fold tier; both change tier bytes and need
  the hosted tiers rebuilt

## 12-21

Filing by landing points was built (`file-by-points`) and dropped after
three reviews: no picture changes, and cut edges lose a backbone link. The
remaining fault is the seven contig-layout hosted tiers; see
`../handoffs/coarse-tier-rebuild.md`.

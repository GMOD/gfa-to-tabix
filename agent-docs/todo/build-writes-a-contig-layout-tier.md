---
name: build-writes-a-contig-layout-tier
description:
  `build` on a plain GFA writes its coarse tier in the contig layout, the one seven hosted tiers failed check-tier.sh in, and has no option to leave out assembly gaps; the hosted plain-GFA tiers are made with `fold --layout anchored --drop-n-skips` instead.
metadata:
  repo: gfa-to-tabix
---

# `build` does not write the tier we host

- `src/build.rs` gives a plain GFA `Layout::Contig` for the tier. Contig-layout tiers
  of mouse, rice, cattle, tomato, fly, arabidopsis and dog failed `check-tier.sh`
  (docs/developing.md), and all eight hosted ones are now anchored
- The reason given for the contig layout, that an anchored one files a segment under
  every reference position its branch spans, is about the fine index. A tier has few
  enough rows for it: fly's is 324 kB anchored
- `docs/subcommands.md` says a tier's layout should match the fine index's, which the
  hosted plain-GFA tracks do not do
- `build` has no `--drop-n-skips`, so its tiers draw assembly gaps as deletions

First move: build ecoli and fly both ways, run `check-tier.sh` on each, and make the
tier anchored if the contig one fails.

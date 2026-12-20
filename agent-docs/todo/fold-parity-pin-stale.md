---
name: fold-parity-pin-stale
description: gfa-to-tabix's CI holds its fold to bandage-core 10.2.3, and against 32.0.0 the two folds write one link of ecoli_rgfa_slice.gfa in opposite orientations at every size and layout.
metadata:
  repo: gfa-to-tabix
---

# The fold's parity pin is stale

`scripts/parity-fold.sh` defaults to bandage-core 10.2.3, and the push
workflow passes no version, so CI holds `gfa-to-tabix fold` to a fold from
months ago. Run 2026-12-19 on ada (`~/claude-scratch/parity-1219/pf-*.log`):

- Against 10.2.3, the `fold-stranded` port passes every case.
- Against 32.0.0, both `main` (6.3.0) and the port fail all ten
  `ecoli_rgfa_slice.gfa` cases. One link is written as
  `s1292+ s1751+` by `bandage-fold | gfa-to-tabix -` and as `s1751- s1292-`
  by `gfa-to-tabix fold`, the same link read from its other end.

Nothing yet says which side's orientation is right or where the two
diverged. Find the bandage-core release that changed it. Make both write the
link one way. Then pin the script to the core release that the core parity
pin (`.github/actions/gfa-to-tabix` in bandage-core) holds the port to, so
each repo's CI checks the other's current fold.

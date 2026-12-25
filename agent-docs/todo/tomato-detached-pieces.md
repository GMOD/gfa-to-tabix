---
name: tomato-detached-pieces
description:
  Tomato's anchored fold10000 tier, hosted since 12-21, cuts a piece whose
  reference nodes all lie just before the cut in 3 of 611 windows (chr5:15-20
  Mb, chr9:42-44 and 44-46 Mb); found by check-tier.sh, as fly chr3R:20-22 Mb
  was.
metadata:
  repo: gfa-to-tabix, graph-walks, bandage-core
---

# Tomato's anchored tier cuts pieces with no reference in the cut

`scripts/check-tier.sh` on `tomato-microtom-minigraph.anchored.fold10000`, built
with main 0e76e7b (`scripts/build-hosted-graphs.sh` now builds it), fails 3 of 611 windows,
each with one piece of the cut that holds no reference node inside it (the
"detached" rule). The hosted contig tier it replaced failed 541 of 611.

| window                 | cut                   | piece: nodes, reference nodes, their extent | first nodes                                |
| ---------------------- | --------------------- | ------------------------------------------- | ------------------------------------------ |
| MicroTom chr5:15-20 Mb | 8,897,462-26,692,387  | 9, 2, 8,832,328-8,839,916                   | s368912 s368923 s1226539 s1226540 s1226544 |
| MicroTom chr9:42-44 Mb | 40,894,464-47,185,920 | 8, 3, 40,854,333-40,868,144                 | s692616 s692627 s692628 s1468080 s1170807  |
| MicroTom chr9:44-46 Mb | the same cut          | the same piece                              |                                            |

In each, the piece's reference nodes end 26 kb (chr9) and 58 kb (chr5) before
the cut starts, so nothing in view joins it, and it is drawn floating. Whether
the cause is fly's (an allele meeting the reference on both sides of the cut,
`allele-spanning-cut-drawn-detached.md`) or another is not yet read. Evidence:
`ada:~/claude-scratch/coarse-release-1221/tiers/tomato-microtom-minigraph.check.{log,jsonl}`.

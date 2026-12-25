---
name: hprc-tier-from-base-level-graph
description: HPRC's coarse tier and bubbles stay folded from minigraph's sv.gfa, decided 2026-12-25 after both were built from the base-level graph. It holds more of the walks' changes, no more of HGSVC3's, and drew 242 half inversions for 30. Reopens once a tier has a turn as one link.
metadata:
  repo: gfa-to-tabix, jb2hubs
---

# HPRC's tier from the base-level graph: built, and not taken

- **Built** a chromosome at a time (7 GB each with the walks cut to what places a segment; whole,
  the walks alone need about 300 GB), then joined. Same bytes as a whole fold on fly, and as whole
  walks on chr8 and chr21. All of it: `lambda:~/claude-scratch/one-recipe-c/`
- **Better:** changes of 10 kb or more in the walks and not in the tier, 10.0% to 4.3%. VCF sites
  of 50 kb or more with nothing there, 58 to 24 of 629
- **No better** against callsets made without the graph: HGSVC3's calls of 10 kb or more, 1,969 to
  1,933 of 3,054. What only one tier has is backed as rarely in either, 14% and 16%
- **Worse:** half inversions, one turn of two, 30 to 242, as Minigraph-Cactus clips the repeats at
  an inversion's ends. Windows with a piece joined to no reference, 0 to 17 of 2,307. Tangles at
  1q21, 8p23.1 and IGH
- **The bubble file** has 36 million rows for 129,611, 92% of 1 or 2 bp. Its track refuses to draw from 20 Mb
- **The add list:** the base-level graph has all 33 deletions, 9 of 29 inversions whole and one turn of 10
- **Reopens when** a tier has each turn as one link (`fold --straight-turns`) and the count of
  halves and of detached windows is taken again. The bubbles would need rows under 50 bp left out

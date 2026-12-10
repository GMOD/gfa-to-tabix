---
name: linear-layout-leftovers
description: graph-fmmm-layout 1.1.1 runs RHD left to right under the linear layout; an insertion whose far link is inverted still tangles on every release, and RHD's inverted TMEM50A stretch loops back over itself
metadata:
  repo: graph-fmmm-layout
---

# What the linear layout still draws badly

- **An insertion with an inverted far link** (`1+ → x+ → 2+`, plus `x+ → 8+`
  entering 8's end) is tangled on 1.0.2, 1.1.0 and 1.1.1: `2+` is drawn from
  607 to 75 and `x+` lands at about 708. 1.1.1 starts `x` after `8` where the
  older engines start it after `1`, and the same link written `8+ → x+` gives
  1.0.2's result, so the order no longer depends on how a link is written. No
  test pins the case. The reviewer's probes are in
  `ada:~/work/fmmm-review-1209/`
- **RHD's inverted stretch** (`11487193~11487231`, `1910380`,
  `1910381~1910735`, `1910736~1911696`) loops back about 50 px in every
  release, and in the plugin the cyan TMEM50A stretch crosses itself. A viewer
  review read the crossing as an inversion or duplication of TMEM50A. The RHD
  test holds the two flanks strictly ascending and the inverted stretch
  between them, not the stretch's own order
- Node names that begin with letters now sort by digit runs too (`s2` before
  `s10`); names with no digits still sort by bytes

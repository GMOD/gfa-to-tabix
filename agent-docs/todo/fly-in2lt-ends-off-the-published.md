---
name: fly-in2lt-ends-off-the-published
description: The hosted fly coarse tier puts In(2L)t's ends 4,553 and 2,391 bp right of the published breakpoints, so its arrow starts at a stray one-base match and not at the break. Found 2026-12-25; the ends are moved and the tier rebuilt; switching the page to it is left.
metadata:
  repo: gfa-to-tabix
---

# In(2L)t's ends are not at its breakpoints

`scripts/coarse-tier-lists/fly-dm6-mc3.tsv` has it at 2,230,297-13,156,571.
Corbett-Detig & Hartl 2012 (PMC3527211), Table 1, has 2,225,744 and 13,154,180 on
dm3, which UCSC's liftOver leaves as they are on dm6. In(3R)Payne's ends in the
list are 2 and 37 bp from the paper's.

The one carrier, GUM_HiFi, confirms the published places. Read from the graph's own
paths on 2026-12-25, its walk runs forward to 2,225,657, 87 bp from the paper's
place, then has one base matched at 2,230,296-2,230,297, which the list took. On the
right it picks up again at 13,156,571, 2.4 kb past the paper's place, and the list
took that. The contig between is not aligned near either break.

The line has the paper's places since 6.8.2, and the tier is built from it.

Left:
1. Point `fly-dm6.json` in jb2hubs at the new tier, together with the new bubble file
2. Delete this file once that is live. What is left of the ends in the human and mouse lists is in
   [listed-inversion-ends-in-repeats.md](listed-inversion-ends-in-repeats.md)

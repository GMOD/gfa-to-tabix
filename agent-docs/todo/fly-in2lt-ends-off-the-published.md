---
name: fly-in2lt-ends-off-the-published
description: The hosted fly coarse tier puts In(2L)t's ends 4,553 and 2,391 bp right of the published breakpoints, so its arrow starts at a stray one-base match and not at the break. Found 2026-12-25; move the ends in the list, rebuild the tier and host it.
metadata:
  repo: gfa-to-tabix
---

# In(2L)t's ends are not at its breakpoints

`scripts/coarse-tier-lists/fly-dm6-mc3.tsv` has it at 2,230,297-13,156,571.
Corbett-Detig & Hartl 2012 (PMC3527211), Table 1, has 2,225,744 and 13,154,180 on
dm3, which UCSC's liftOver leaves as they are on dm6. In(3R)Payne's ends in the
list are 2 and 37 bp from the paper's.

A review read the one carrier's decoded walk, GUM_HiFi: forward to 2,225,657, 87 bp
from the paper's place, then one base matched at 2,230,297, which the list took.
Not rechecked since. 460 to 480 kb of its contig beside each breakpoint is not
aligned.

1. Confirm that walk, and look for the same in the list's other lines: an end at a
   match of a few bases apart from the rest of the walk
2. Give the line the paper's places, as `fold --add` cuts a reference segment where
   an end falls inside it
3. Rebuild the tier as `hosted-files.tsv` in jb2hubs says, run
   `scripts/check-tier-source.py`, host it, and look at chr2L:2.20-2.26 and
   13.13-13.19 Mb

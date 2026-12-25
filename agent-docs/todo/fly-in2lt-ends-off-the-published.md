---
name: fly-in2lt-ends-off-the-published
description: The hosted fly coarse tier puts In(2L)t's ends 4,553 and 2,391 bp right of the published breakpoints, so its arrow starts at a stray one-base match and not at the break. Found 2026-12-25; the ends are moved and the tier rebuilt; hosting it is left.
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

Done on this branch: the line has the paper's places, and the tier is built from it on
ada, `~/claude-scratch/fly-in2lt/out/new/`, sha256 65123d0a7e4f. gfa-to-tabix 6.7.0
with the old line gives the hosted tier's bytes, so nothing else differs.
`check-tier-source.py` and `check-tier-walks.py` pass, and `check-tier.sh` fails the
same 3 windows as the hosted tier.

Left:
1. Host it under a new name, with a README and a row in jb2hubs' `hosted-files.tsv`,
   and point `fly-dm6.json` at it. Its builder's version has to match the other
   tiers' (6.4.1), which `pnpm check-hosted-files` holds
2. Look at chr2L:2.20-2.26 and 13.13-13.19 Mb
3. Look for the same in the human and mouse lists. Ends that far from their source's
   too: human chr17 45,573,555 (5.3 kb), chr3 195,645,315 (4.0 kb), chr16 16,571,226
   (29 kb), chr10 46,319,792 (79 kb), and mouse chr1 48,908,949 (2.2 kb). The human
   ones may lie in repeats, where an inversion has no one end, so read a carrier's
   walk before moving any

---
name: jb2hubs-gstt1-row-place
description: The claims sweep's row-place check is red at GSTT1 (chr22:23900000-24050000) on jb2hubs main and after remove-claims; 13 of 143 haplotypes in the allele row have no 54 kb insertion of their own near the mark.
metadata:
  repo: jb2hubs
---

# GSTT1 row-position fault

At GSTT1's featured window the row "{allele}, 37 kb replaced by 6 bp" draws
its allele mark at 24,001,842. In the sweep, 13 of its 143 members have no
own change written "54 kb insertion" within 500 bp of that mark, for example
HG02257#1, HG02258#1 and HG02559#2.

The fault is the same before and after jb2hubs' remove-claims change. Either
the row groups haplotypes whose insertions lie elsewhere, or the check reads
their departures differently. Find out which is true before changing either.

---
name: tier-list-ends-off-their-sources
description: >-
  Eight changes the human and mouse coarse tiers add from a list have ends 2 kb or more from where their source puts them, 79 kb at human chr10. Fly's In(2L)t was so because an end sat on one stray matched base. Read a carrier's walk at each before moving any.
metadata:
  repo: gfa-to-tabix
---

# Ends in the tiers' lists that are far from their source's

`scripts/coarse-tier-lists/` gives each change its source. Compared 2026-12-25 with the
coordinates the sources' own names state, for the 16 that have some, in bp to the right:

| graph | change | left end | off by | right end | off by |
|---|---|---|---|---|---|
| human | chr10 inversion | 46,319,792 | -78,837 | 47,459,378 | -1,757 |
| human | chr16 inversion | 16,571,226 | -28,859 | 18,644,328 | -17,101 |
| human | chr11 skip | 67,716,897 | 10,296 | 67,968,517 | -18,002 |
| human | chr17 inversion | 45,573,555 | 5,275 | 46,489,282 | -5,873 |
| human | chr3 inversion | 195,645,315 | 4,031 | 195,987,572 | -9,079 |
| human | chr7 skip | 119,652,223 | -1 | 119,964,489 | -2,289 |
| human | chrY inversion | 5,953,020 | -499,922 | 10,595,128 | 831,334 |
| mouse | chr1 inversion | 48,908,949 | -2,169 | 49,389,957 | 0 |

chr3's left end is also that of a second inversion, to 197,618,211.

**Under way 2026-12-25** in another session, for the left ends of chr10, chr16, chr17 and chr3 and of
mouse's chr1. The other rows are nobody's yet.

**How:** read a carrier's walk at each end, as was done for fly's In(2L)t, whose list
had one stray matched base 4.6 kb past the break. An end on a match of a few bases, apart from the
rest of the walk, moves to the source's place. The human ones may lie in repeats, where an
inversion has no one end, and there the list can be as right as the source. chrY's is as
likely a different inversion as a wrong end.

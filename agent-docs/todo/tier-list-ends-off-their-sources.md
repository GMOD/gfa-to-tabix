---
name: tier-list-ends-off-their-sources
description: >-
  Every end in the coarse tiers' lists now rests on real alignment (scripts/check-list-ends.sh). Some still differ from their source's by 2 kb or more, 246 kb at human chr17's right end and 831 kb at chrY's, where the source may be of another inversion. Settle those two; the rest can stay.
metadata:
  repo: gfa-to-tabix
---

# Ends in the tiers' lists that are far from their source's

Four ends in human sat on 1 to 4 stray bases, as fly's In(2L)t did, and have moved to where the
carriers' alignment stops. Each is within 1 bp of its source's:

| change | was | is | source |
|---|---|---|---|
| chr17 inversion, left | 16,858,250 | 16,853,797 | dbVar nsv7905717 |
| chr4 skip, right | 97,808,790 | 97,809,421 | gnomAD-SV DEL_chr4_1c06f015 |
| chr6 skip, left | 104,187,035 | 104,186,235 | gnomAD-SV DEL_chr6_3e6af840 |
| chr7 skip, right | 119,964,489 | 119,966,779 | HGSVC3 chr7-119652225-DEL-314554 |

`scripts/check-list-ends.sh` finds no other in human, mouse or fly. The ends below differ from
their source's, and most walks that stop there match 100 bp or more, so the graph's own genomes
put them where the list does. In bp to the right of the source's:

| graph | change | left end | off by | right end | off by |
|---|---|---|---|---|---|
| human | chr17 inversion | 16,853,797 | 0 | 18,665,044 | 246,094 |
| human | chrY inversion | 5,953,020 | -499,922 | 10,595,128 | 831,334 |
| human | chr10 inversion | 46,319,792 | -78,837 | 47,459,378 | -1,757 |
| human | chr16 inversion | 16,571,226 | -28,859 | 18,644,328 | -17,101 |
| human | chr11 skip | 67,716,897 | 10,296 | 67,968,517 | -18,002 |
| human | chr17 inversion | 45,573,555 | 5,275 | 46,489,282 | -5,873 |
| human | chr3 inversion | 195,645,315 | 4,031 | 195,987,572 | -9,079 |
| mouse | chr1 inversion | 48,908,949 | -2,169 | 49,389,957 | 0 |

**Left:** chr17's right end and chrY's two. That far apart, the source may be of another
inversion, and then the line has no outside source for its own. Only the sources whose names
state coordinates, and nsv7905717, were compared; the other dbVar, DGV and gnomAD-SV
inversions were not.

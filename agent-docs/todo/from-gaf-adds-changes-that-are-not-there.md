---
name: from-gaf-adds-changes-that-are-not-there
description:
  Of the 10 kb+ changes from-gaf adds to a minigraph graph, another assembly of the same strain shows 3-40%, against 46-62% of those the rGFA has; gaps explain worm's and part of mouse's, short aligned slivers some of Arabidopsis's, and tomato's and fly's are unexplained.
metadata:
  repo: gfa-to-tabix
---

# Many changes from-gaf adds are not there

A tier folded from `from-gaf`'s GFA holds more of its walk file's changes than one
folded from the rGFA. Built and tested 12-24 for five species, and not hosted: another
assembly of the same strain, aligned straight to the reference, shows fewer of the
changes gained ("gained") than of those both tiers have ("both").

| | gained | both | gained, not at a gap |
|---|---|---|---|
| mouse | 28 of 841 | 383 of 834 | 18 of 215 |
| tomato | 40 of 219 | 1,824 of 3,726 | 40 of 212 |
| fly | 13 of 108 | 227 of 460 | 12 of 72 |
| C. elegans | 21 of 55 | 392 of 837 | 21 of 42 |
| Arabidopsis | 32 of 81 | 1,074 of 1,727 | 29 of 67 |

The counts include places the other assembly does not line up with. Without those,
C. elegans's gained changes hold as well as the rest (21 of 39, 392 of 699) and the
others' still do not. The walk files are written from the same GFA, so these changes are
drawn up close.

- **Gaps:** a run of N lies in or within 1 kb of 68% of C. elegans's gained changes, 34%
  of fly's, 19% of Arabidopsis's and 1.4% of tomato's. `--gaps` stops walks there. Mouse's
  walks are rebuilt with it; the other species' are not. First move: rebuild
  C. elegans's, fold it and test again, since what is not at a gap holds as well as the
  rest
- **Slivers:** many rest on a short aligned stretch between two large differences, 591 bp
  at the median in fly against 4,781. In Arabidopsis, those with 1 kb or more aligned
  on both sides are shown as often as the rest (26 of 36, 72%). That rule was found in
  the data it was tested on
- **Tomato and fly:** the sequence is in the other assembly, but placed elsewhere on the
  reference. Not explained

Thin evidence: the test reaches 5% of tomato's gained changes, 15% of fly's, 17% of
C. elegans's and 36% of Arabidopsis's. Per-change data:
`ada:~/claude-scratch/tier-review-b-1224/`.

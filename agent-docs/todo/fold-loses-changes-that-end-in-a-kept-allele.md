---
name: fold-loses-changes-that-end-in-a-kept-allele
description:
  The fold leaves 3-7% of the 10 kb+ changes haplotypes carry out of a tier, mostly routes that start or end inside an allele it already kept; mending the tier alone does nothing, since the graph track's own fold drops them again.
metadata:
  repo: gfa-to-tabix, bandage-core
---

# The fold loses large changes that end in an allele it kept

Two counts of 12-22 follow the walks and look for each change in the tier:

- fly chr2L 11 of 346, chrX 38 of 561; arabidopsis Chr1 28 of 779, Chr4 40 of 762
  (`ada:~/claude-scratch/design-b-1222/*.log`). 1 of the 117 leaves a flat line;
  the rest have another large change drawn within 10 kb
- HPRC: 460 of 11,694 are lost by the fold, 79 of them flat, such as chr1:152,213,804
  (11 kb, 30 haplotypes) and chrX:108,775,016 (10 kb, 66)
- Of 125 traced, 97 are routes with an end on an allele already kept, which
  `keep_routes` skips (src/fold_routes.rs), and 28 are sized by a shorter way than
  the haplotypes take (`ada:~/claude-scratch/tier-loss-review-1222/`)
- Which are lost turns on sample names: with names sorted backwards 64 of 116 come
  back and 77 others go

**Mending the tier alone does nothing.** With the lost segments put back, folding
again at 10 kb, as the graph track does, loses 103 of 111 again. The fix is one rule
in both folds, `fold` and bandage-core's `foldVariants`: keep the routes a walk takes.

`scripts/check-tier-source.py` can't see the loss, since it sizes a change by the
fold's own shortest way. First move: a checker that takes the walks, from `any.py`
and `one.py` in those folders, and prints the lost share per chromosome.

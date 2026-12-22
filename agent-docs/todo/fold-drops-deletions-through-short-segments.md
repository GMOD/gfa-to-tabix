---
name: fold-drops-deletions-through-short-segments
description:
  The fold sizes each allele alone, so a net deletion of 10 kb or more whose route runs through several short segments is folded away; a haplotype walks 12 such in HPRC, 26 in mouse, 314 in tomato and 1 in cattle. Measured 12-21.
metadata:
  repo: bandage-core, gfa-to-tabix
---

# The fold drops large deletions written as several short segments

`content()` in `src/fold.rs`, as `foldVariants` in bandage-core, sizes an allele by
its own length or the reference it hangs across. A route that leaves the reference,
crosses two or more short segments of different sequences and lands 10 kb or more
on is no one allele, so each part folds. HPRC chr15:84,433,638-84,512,615 (18
haplotypes) and chr20:25,984,965-26,057,267 (19) were two; both are now in the
human list for `fold --add`, on outside records.

Tomato has the most, with no list. First move: size a component by the best route
through it, in bandage-core first, since CI holds the two folds to one another byte
for byte; then compare the hosted tiers before and after.

Scripts and sites, by the session "Coarse-tier check and planted faults":
`ada:~/claude-scratch/improve-1221/` (`routes.py`, `carry2.py`).

---
name: jumpcall-spike
description: What a caller of deletions and inversions from a GFA's own bases showed on 2026-12-26, and why it stopped. The code is on branch spike-calls.
---

# jumpcall: calling deletions from a graph's bases

Taken 2026-12-26 from the spike's README, `spikes/jumpcall/` on branch `spike-calls`. For each jump of 1 kb or more it asks
whether the haplotype has the passed DNA's 31-letter words as often as the reference has.

- **Why it stopped:** PAV's published calls on HPRC release 2 name nearly the same haplotypes: 4 of 4 at the fetal
  globins, 126 of 126 at CFHR, 190 of 190 for FLNA's inversion, 9 of 9 for one at RHD
- **Right on a slice:** 1,928 definite answers in five slices agree with aligning each haplotype
- **Not on a whole genome:** words are counted over the whole haplotype, so a repeat elsewhere changes an answer. With
  nine slices in one GFA, 177 of 348 right answers at chr12:38.8 Mb became `part`
- **Its inversion rule is wrong as written:** it can call the forward stretch between two turned ones

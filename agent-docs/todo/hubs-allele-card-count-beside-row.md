---
name: hubs-allele-card-count-beside-row
description: jb2hubs' CYP2D6 allele card says "CYP2D6*5: 21 of the 462 haplotypes" beside a map row of 20, which reads as an error though both are true; word the card so the extra carrier is plain. Filed 2026-12-13, not started.
metadata:
  repo: jb2hubs
---

# The allele card's count beside its row's

At chr22:42,120,001-42,140,000 the card reads "Here, CYP2D6*5: 21 of the 462
haplotypes (5%)" and the map's CYP2D6*5 row counts 20. Both are true: the
card counts every haplotype that carries the allele (carriersHere, through
the panel's owners), and the 21st has another change as well, so it sits in
"in no row above". A critic and a naive reader read the two numbers as an
error (re-review of shots5, 2026-12-13).

- Say why the card's count is larger where it is, for example "21 (1 with
  another change too)".
- Keep the claims sweep's allele-carriers check holding the new words
  (hubsTruth.mjs), and list them in templates.tsv.
- The card's share is of the haplotypes placed or not read whole, and it says
  so ("of the 462"); since jb2hubs 85a2bb4 the map's shares are of every
  haplotype it counts. Where some have no call, the two bases differ.

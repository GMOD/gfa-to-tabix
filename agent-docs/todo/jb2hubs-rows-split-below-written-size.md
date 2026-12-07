---
name: jb2hubs-rows-split-below-written-size
description: jb2hubs' map splits haplotypes whose changes it writes alike into separate forms by a few bp, so a row counts fewer than make its changes as written and "other combinations" holds haplotypes whose combination is the row above's; the claims sweep's pageRows check is red on it at chr1:146.95 Mb.
metadata:
  repo: jb2hubs
---

# Rows split below the sizes they write

At chr1:146,949,995-146,999,994 (a claims gate window, also read at double
width) the row "5.63 kb replaced by 13.5 kb, 2.61 kb replaced by 2.61 kb, 42
of 453 haplotypes" holds 42, where 57 haplotypes' own departures make exactly
those two changes at those sizes and nothing else at the floor (1 kb). The
other 15, HG005#1 (2,605 bp replaced by 2,612 and 5,629 by 13,462) among
them, are in "other combinations", whose hover says "Haplotypes whose changes
here are a combination no row above has". At a quarter width shifted left,
"114 bp replaced by 19 kb, 2.61 kb replaced by 2.61 kb" counts 13 of the 15
that make it.

The 2.61 kb change is one gfa-tabix marks as nothing (net 5 to 7 bp) and the
page states for its sides; its state key keeps the net change to two figures,
so 2,605 bp replaced by 2,611 and by 2,612 are two forms, each under the
fewest a row needs, and the row's `placedAlike` slack is a tenth of a net
change of a few bp.

The check (hubsTruth.mjs `pageRows`, row-count) holds each row's count
between the haplotypes that surely belong to it and those that may.

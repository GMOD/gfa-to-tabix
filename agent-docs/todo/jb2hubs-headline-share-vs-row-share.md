---
name: jb2hubs-headline-share-vs-row-share
description: The jb2hubs headline's share of its lead change and the share on that change's row disagree, by two causes that differ per window - the headline divides by the haplotypes aligned at the change's site and counts every carrier, a row divides by all placed haplotypes and counts only its own members. Study only, no fix chosen.
metadata:
  repo: jb2hubs
---

# The headline's share of a change and its row's share disagree

The headline's "Largest common change: X, in N% of haplotypes aligned there"
is `similarCarriers / alignedAt` (`headline` in `pangenomeProse.ts`). The row
naming X shows its members over `placed` (`PangenomeMap.tsx`). On jb2hubs main
a7e75e21 they differ at two of the vibe check's windows, by two causes:

- chr2:242,008,877-242,108,877: "14 bp replaced by 1.61 kb, in 7%" is 16
  similar carriers of the 233 aligned at the site. Its row, "13–14 bp replaced
  by 1.27–2.03 kb", holds 24 of the 453 placed: 5%. Both the count (16 against
  24: the row's range takes in insertions the headline's `similar` leaves out)
  and the denominator (233 against 453: 220 are "not aligned" there) differ.
- chr7:113,212,293-113,232,293: "351 bp insertion, in 41%" is 189 of 461. Its
  row, "337–388 bp insertion", holds 172 of the same 461: 37%. The denominator
  is the same; the other 17 carriers sit in "351–370 bp insertion, 50 bp
  insertion" (12) and "other combinations".

Neither share is false of what it divides, but a reader sees two numbers for
one change. Candidates to weigh, each against shipping unchanged:

- The headline states the row's share, members over placed, where one row
  carries the change alone.
- The headline names its denominator in numbers ("16 of the 233 aligned
  there").
- The row's hover counts every carrier and its share of those aligned there.

Measured on 7 December (`claims-sweep/results-20261207-headline-share.jsonl`):
of the 103 windows whose headline names a change, 46 state the same share as
the rows naming it, 41 differ by count, 10 by count and denominator, 1 by
denominator alone, and at 5 no row names the change. Much of the count gap is
a false headline count, not two true shares
(`jb2hubs-headline-names-one-size-counts-all.md`); fix that first and measure
again before choosing among these.

Measure each over the 480 claims-sweep windows (how many headlines' shares
differ from their row's, and by how much) before choosing; the claims sweep's
`row:headline-share` holds only the reference row today.

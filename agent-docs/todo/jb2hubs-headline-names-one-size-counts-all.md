---
name: jb2hubs-headline-names-one-size-counts-all
description: jb2hubs' headline "Largest common change: X, in N%" named one size of a change and counted every haplotype with a change of loosely that kind there (at 14 of 103 claims-sweep windows N was 10 or more points too high), disagreed with the share on X's own row, and changed with zoom. It is off the page since 7 December; this is what it needs before it returns.
metadata:
  repo: jb2hubs, gfa-to-tabix
---

# The headline names one size and counts every size

At chr8:40,885,235-40,905,235 on jb2hubs main 7eb787fd the headline read
"Largest common change: 5 bp replaced by 87 bp, in 100% of haplotypes aligned
there". The rows below it held 396 haplotypes with "5–6 bp replaced by 59–61
bp", 45 with "5 bp replaced by 87–101 bp" and 7 with "5 bp replaced by 73–74
bp": 45 of 462 carried the change the headline named.

## Causes, as of 7 December

- The page's carrier count took a placed haplotype as carrying a change where
  each of its own sides was within 50 bp or 10% of the change's, so under
  about 500 bp a 5→60 bp haplotype carried the 5→87 bp change.
- `headline` (`pangenomeProse.ts`) took the largest change whose
  `similarCarriers` reached 5% of those aligned, and stated the pooled
  `similarCarriers`. At chr17:26,848,696-26,948,696 it said "55.7 kb replaced
  by 62.4 kb, in 96%", where 7 of 446 haplotypes' forms carried a change
  within 10% of that.
- Over the 480 claims-sweep windows, 103 headlines named a change; 50 stated a
  higher share than the haplotypes whose form had a `similar` mark, 14 by 10
  points or more (worst: chr17:26.85 Mb 96% vs 2%, chr8:40.89 Mb 100% vs 10%,
  chr14:103.35 Mb 72% vs 9%, chr6:144.35 Mb 63% vs 2%, chr1:237.58 Mb 88% vs
  34%, chrY:11.57 Mb "639 kb insertion" 53% vs 10%). Study script and output:
  `claims-sweep/headline-share-study.mjs` and
  `claims-sweep/results-20261207-headline-share.jsonl`.

## Two shares for one change

The headline divided by the haplotypes aligned at the change's site; the row
naming X shows its members over all placed haplotypes (`PangenomeMap.tsx`).
On 7 December, of the 103 windows whose headline named a change, 46 stated the
row's share, 41 differed by count, 10 by count and denominator, 1 by
denominator alone, and at 5 no row named the change. At
chr2:242,008,877-242,108,877 the headline said 16 of 233 aligned (7%) where
the row held 24 of 453 placed (5%); at chr7:113,212,293-113,232,293, 189 of
461 (41%) against the row's 172 of 461 (37%).

## The count changed with zoom

The carrier count depended on the read's sites, so it differed between reads
of one place: chr17:26,617,101-26,667,101 "2.38 kb deletion" 130 at 50 kb and
134 shifted and doubled; chr7:157,729,977-157,749,977 "1.46 kb replaced by 1
bp" 0 at 20 kb and 48 at 40 kb; chr16:14,932,805-14,952,805 and
chr22:18,707,622-18,807,622, 79 against 67 and 105 against 84
(`results-20261207-forms.tsv`, `row:carriers`). The same read gave
HG00128#2's change as 1.46 kb at one zoom and 1.4 kb at the other
(`row:change`); not rerun since jb2hubs b5ee72f wrote rows from each
haplotype's own changes.

## Now

- The lead sentence is off the page since jb2hubs cf835c0a (release
  20261207T205839Z). The slack-based count went with b5ee72f; what is left of
  that code is `jb2hubs-carrier-slack.md`.
- A screen-reader user no longer hears the main change. Bring it back only
  counted as the rows count it: a row's members over placed, worded like the
  row label, the same at every zoom.
- With the sentence back, plant a fault for `row:headline-carriers` in
  `gate.sh`.
- False text on a hosted page: one technical and one user-view Fable review
  before the sentence returns.

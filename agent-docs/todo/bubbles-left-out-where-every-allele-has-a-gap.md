---
name: bubbles-left-out-where-every-allele-has-a-gap
description: >-
  6.8.0's bubbles writes no row for a bubble whose alleles all have a gap in them, so the variability track is blank there, up to 2.4 Mb in dog. The blank reads as a stretch where nothing varies.
metadata:
  repo: gfa-to-tabix
---

# The variability track is blank where every allele has a gap

`bubbles` leaves out an allele with a run of 10 N or more, since its length is not
known. Where that is every allele, it writes no row, and the bubble file lists top-level
bubbles alone, so nothing inside the stretch is drawn either.

Counted 2026-12-25, each file of 6.6.1 against the `.gapmarks.` one the configs read:

| graph | rows gone | of 10 kb and over | bp in all | the largest |
|---|---|---|---|---|
| dog | 718 | 12 | 5,797,873 | chr11:8,560,078-10,955,747, 2.4 Mb |
| Arabidopsis | 9 | 5 | 3,927,023 | Chr3:13,556,935-15,487,400, 1.9 Mb |
| fly | 16 | 5 | 831,529 | chr3R:2,754,384-3,185,975, 432 kb |
| rice | 3 | 0 | 3 | 1 bp |

**First move:** write the row with its place and its count of segments, which a gap does
not change, and state no allele length. See first what `MinigraphBubbleAdapter` in the
graph plugin does with a row that has none.

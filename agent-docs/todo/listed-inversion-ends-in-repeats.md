---
name: listed-inversion-ends-in-repeats
description: >-
  Most inversions the coarse tiers' lists add end somewhere in a repeat, and JBrowse draws each end as one exact place, for 17 of 35 with over a tenth of the length in doubt. Settle mouse chr17, and know what the two checks of the ends miss.
metadata:
  repo: gfa-to-tabix
---

# A listed inversion's end is drawn as exact, and most lie anywhere in a repeat

The ends in the lists meet the two rules of
[ADR 0022](../../docs/adr/0022-a-coarse-tier-holds-listed-changes.md). What is left is not a wrong
line but a mark that says more than anyone knows.

An inversion between two reversed copies of a repeat breaks somewhere in the copies, and no
alignment can say where: the DNA reads the same either way. The list gives one base for each end and
the arrow is drawn there. Its last column has the copies, where UCSC lists a pair. For these the
stretches the two ends may lie in add up to over a tenth of the inversion:

| inversion | share of its length |
|---|---|
| human chr7:74.9 Mb | 131% |
| human chr16:32.3 | 103% |
| human chr8, chr7:73.3 | 45% |
| human chr5:177.8 | 36% |
| human chr15:30.4 | 34% |
| human chr16:14.8 | 29% |
| human chr16:16.6, chr7:6.0 | 26% |
| human chr16:21.6 | 25% |
| human chr2:86.7 | 22% |
| human chr17:16.9 | 16% |
| human chr3:195.7-196.0, chr10:79.6, chr2:130.1 | 15% |
| human chr10:46.4, chr17:45.6 | 13% |

**Left:**
1. Mouse chr17:7,402,936-8,160,652 is off the list. CAST, WSB, NZO and JF1 hold it in the graph,
   and the contigs of CAST_JAX, WSB_JAX and NZO_JAX all stop in its repeats, 0.5 to 0.9% apart and
   up to 240 kb long. An assembly or a callset from outside the graph that joins a flank to the
   inside puts it back
2. Human chr5:177.8 Mb and chr22 rest on one study, nstd248, that saw both orientations in 155 of
   the 612 regions it tested. A second source for either would be better

**Not planned:** drawing how far an end is in doubt, as a faded end or the like. It would change what
a link row holds, for a detail few readers ask about.

**chrY and chr22 are settled closer than the table's.** An outside reader compared carriers' contigs
with both copies on 2026-12-25. HG01109#1 and HG02015#1 put chrY's breaks at 6,238,000-6,244,500 and
9,909,900-9,916,400, 3 to 10 kb inside the line. HG01175#1 puts chr22's at 18,172,800-18,173,200 and
20,364,270-20,364,650, about 1.5 kb inside.

**What the two checks miss.** Every line was also read by hand, so no listed end is known to be wrong
for these. They matter if a line is added:
- a wrong line marked `none:` can pass both. Of the 15 human lines corrected on 2026-12-25, as they
  were, 12 did. Such a line needs its ends within 1 kb of its source, or half its carriers reading
  backwards right up to them
- a genome with another inversion over the same place counts as a carrier: HG03239#1 at chr22, NA18976#1
  at chr2:130. Both lines pass with one of two carriers against an end. 18 of the 35 list three
  carriers or fewer
- an end no carrier aligns near passes. Those are the start of chr10:46.4 and chr15:72.7, the end of
  chr12, chr16:70.1, chr22 and chrY, both of chr3:195.7-196.0, and the right end of fly In(2L)t. The
  repeat pair holds all but fly's, which the paper has. Fly's carrier aligns to 87 bp from the left end
- mouse chr1's start is 2.2 kb from its source's 48,911,118

**Seen on the way, and in no line:** human chr16:32.3 Mb's carriers are 28 clean contigs and 26 that
also hold a forward copy. chr16:21.6 Mb's reversed DNA runs on 262 kb past the end in most carriers,
beside a forward copy of it. Where chr22's one carrier reads forward inside its inversion near the
end, that is the turned left copy of a second reversed pair, 18,185,960-18,218,744, aligned to the
right one. The carriers of chr3's long inversion hold the short one as well. About 17 of
chr15:30.4 Mb's 54 lack more beside its start, and about 14 of chr16:16.6 Mb's 40 are built
differently at the left. NA18747 (chr15) and HG00232 (chr16) are rearranged further.

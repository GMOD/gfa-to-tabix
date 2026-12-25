---
name: listed-inversion-ends-in-repeats
description: >-
  Most inversions the coarse tiers' lists add end somewhere in a repeat, and JBrowse draws each end as one exact place, for 19 of 35 with over a tenth of the length in doubt. Decide whether an arrow should show the stretch its end may lie in, and settle mouse chr17.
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
| human chr3:195.7-196.0 | 28% |
| human chr16:16.6, chr7:6.0 | 26% |
| human chr16:21.6 | 25% |
| human chr2:86.7, mouse chr6 | 22% |
| human chrY, about 295 kb at each end | 18% |
| human chr17:16.9 | 16% |
| human chr10:79.6, chr2:130.1 | 15% |
| human chr10:46.4, chr17:45.6 | 13% |

**Left:**
1. Decide whether to draw it. A list line could carry the two stretches, and the tier's arrow a
   faded end over each. That is a change in what a link row holds, so it needs a design first.
   Until then the track's description could say that an arrow's ends are approximate
2. Mouse chr17:7,402,936-8,160,652 is off the list. CAST, WSB, NZO and JF1 hold it in the graph,
   and the contigs of CAST_JAX, WSB_JAX and NZO_JAX all stop in its repeats, 0.5 to 0.9% apart and
   up to 240 kb long. An assembly or a callset from outside the graph that joins a flank to the
   inside puts it back
3. human chr5:177.8 Mb and chr22 rest on one study, nstd248, that saw both orientations in 155 of
   the 612 regions it tested. A second source for either would be better

**What the walk check can't say.** Fly In(2L)t's one carrier doesn't align near either end, so
the check only finds nothing against them; the paper has the places. Human chrY's and chr22's
ends are the one pair of places in their repeats that both rules allow, and 218 and 3.4 kb from
their sources'. The breaks can be anywhere in the copies.

**Seen on the way, and in no line:** human chr16:32.3 Mb's carriers are 28 clean contigs and 26 that
also hold a forward copy. chr16:21.6 Mb's reversed DNA runs on 262 kb past the end in most carriers,
beside a forward copy of it. chr22's one carrier reads 122 kb forward inside its inversion. The
carriers of chr3's long inversion hold the short one as well. About 17 of chr15:30.4 Mb's 54 lack
more beside its start, and about 14 of chr16:16.6 Mb's 40 are built differently at the left.
NA18747 (chr15) and HG00232 (chr16) are rearranged further.

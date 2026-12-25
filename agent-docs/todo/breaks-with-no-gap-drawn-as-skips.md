---
name: breaks-with-no-gap-drawn-as-skips
description:
  from-gaf ends a W line where an alignment ends, and the viewer joins the contig across a short break with no N in it; in mouse 465 such breaks are drawn as deletions of 10 kb and over. Counting copies, the assembly does lack the stretch at 245 and has as many copies or more at 179, so most must stay and the 179 are not deletions.
metadata:
  repo: gfa-to-tabix, bandage-core
---

# Breaks with no gap in them are drawn as deletions

ADR 0023 marks the breaks that hold N, and a reader joins none of those. In the hosted
mouse file, of the breaks a 400 kb view joins across 10 kb or more of reference, 465
go forward and 1,040 go back with no N between the two W lines. An example is `skips
59.6 Mb` at chr6:20,152,600, 418 bp.

**Counted by copies, 12-25.** Where a stretch is gone, the assembly's chromosome holds fewer
copies of it than mm39's. 31-mers sampled from each of the 465 stretches were counted in both
([copies.c](../../docs/walks-container/checks/copy-count/copies.c)), less what divergence
takes from random stretches of the same strain:

| the 465 forward breaks | all | C57BL/6J T2T and C57BL/6NJ |
|---|---|---|
| fewer copies than mm39 by a half or more | 245 | 12 |
| as many, or more | 179 | 23 |
| under 200 countable 31-mers | 41 | 4 |

- **Fewer copies means the assembly lacks it,** so the skip is what the assembly has. Whether the
  mouse lacks it is another question: an assembler can collapse a repeat, and at 4 of them a second
  assembly of the strain has the reference unbroken
- **The two C57BL/6 assemblies are not a set where every break fixed is a gain,** as this file said.
  At chr14:69,491,735-69,709,985 mm39 has two copies in a row and all 18 assemblies have about one
  fewer, C57BL/6J's own T2T among them
- **The check:** it calls 15 of 15 planted stretches right, cut, doubled or left alone, and all 7
  breaks a second assembly confirms have fewer copies. Of random stretches with one copy it calls
  73 of 4,184 changed
- **The 179 are in arrays of copies.** 50 are at chr4:145-150 Mb. 141 have a jump back on the same
  contig within 1 Mb, against 86 of the 245: the walk hops between copies, and each hop forward is
  drawn as a deletion

**The rule, built and not released: a skip is no deletion where the same contig walks the stretch
elsewhere.** bandage-core branch `walked-elsewhere`, `withWalkedSkip` in `src/threadFold.ts`.
Over each stretch, the bp the contig's own W lines step, divided by its length, is how many times
the contig walks it ([skips.cpp](../../docs/walks-container/checks/copy-count/skips.cpp) lists the
skips and measures it). At 0.75 times or more, read off mouse and then held to three species it was
not read off, each rebuilt with 6.6.0's `from-gaf --gaps`:

| on a contig of the skip's own chromosome | nothing lost, removed | real, removed |
|---|---|---|
| mouse, all 465 | 118 of 179 | 3 of 245 |
| rice, 47 assemblies | 26 of 144, at 6 of 23 places | **0 of 123** |
| fly, 29 | 34 of 54, at 5 of 5 places | 1 of 9 |
| worm, 39 | 0 of 3 | 0 of 2 |

- **It is safe and it is partial.** Of rice's 24 real skips on another chromosome's contig it also
  removes none. Fly's one is a chrY repeat with four reference copies, which the contig walks 1.8 times
- **Few places.** Fly's 54 are at 5 and most are in chrX:23.2-23.45 Mb, and 50 of mouse's 179 are at
  chr4:145-150 Mb. Worm has too few to say anything
- All 7 confirmed mouse deletions are walked 0.02 times or less
- Measure it on the W lines. On the GAF's alignments one stretch of the contig can lie on both of
  mm39's copies, and four of the confirmed deletions then look walked whole
- **What stays drawn:** 61 of mouse's, 118 of rice's. In rice most are one skip shared by many strains
  that never walk it, as 11 do at chr1:20.0-20.5 Mb: the sequence is elsewhere on the chromosome

**Judged by the part in view it needs no format change, and is worse.** A window seldom holds a whole skip (the median is 539 kb in mouse), but
the part in view does nearly as well, and the reader holds every walk over that part:

| walked 0.75 or more, of | mouse, nothing lost | mouse, real | rice, nothing lost and real | fly, the same |
|---|---|---|---|---|
| the whole skip | 118 of 179 | 3 of 245 | 26, 0 | 34, 1 |
| its left 400 kb | 112 | 8 | 38, 0 | 32, 0 |
| its middle 400 kb | 101 | 5 | 18, 0 | 32, 0 |
| its right 200 kb | 94 | 4 | 19, 0 | 38, 1 |
| its left 50 kb | 118 | 16 | 47, 0 | 31, 0 |

So a view of 50 kb can lose a real one that a wider view draws.

**In the viewer the part in view gives a skip two answers.** Of the 149 false and 185 real skips
40.1.1 names from a 400 kb window at either end (`ada:~/claude-scratch/walked-elsewhere/`, `drawn.mjs`,
then `ends.py d3/all`):

| | false, of 149 | real, of 185 | the same at both ends |
|---|---|---|---|
| built: the part in view | 57 gone, 37 more from one end only | 1 gone, 9 more from one end only | no |
| the whole skip, worked out from the walks | 93 gone | 3 gone | yes |

Judging the whole skip needs its value stored on the departure, a later addition to format 8 as `nBp`
was. It is the owner's call. Of two expert reviews on 12-25, both would release what is built, one after
the swap is fixed and one with the stored value as the next step; the session that built it advises
waiting for the stored value.

- **The count behind "nothing lost" is a mean.** By a reviewer's count, 9 of the 118, all CAST/EiJ at chr6:59.7-60.3 Mb, have
  no copy at all of over a quarter of the stretch, and 11 of rice's 26. "No fewer copies on average"
  is what it says, anywhere on the chromosome
- **Rice is an easy test.** Its real skips are almost never walked, so any cut-off from 0.5 takes none

**What it leaves:**

- **A swap across a break is taken apart.** Contig records `a | c b d`: 40.1.1 says 30 kb is swapped with
  60 kb, the branch says 30 kb is deleted. Marking the link, as `GraphEdge.swapped` does, in place of
  cutting the thread would keep both this and a contig's own sequence. None found in a hosted graph
- **Skips inside one walk record, or with no missing bp.** The rule judges breaks alone. Seven false
  ones in mouse, such as NZO_HlLtJ at chr4:145,162,905-145,221,204, which it walks 1.67 times. They
  were always drawn, and are now also named, since a contig in more pieces has each told apart. How
  many there are in all is not counted. Count them by copies before widening the rule: these are
  joins the aligner ran straight across, so more of them may be real
- **A jump that changes strand is not judged,** as an inversion's own block is always walked. Beside
  one, the fold can name reference deleted that another piece walks: 2 of 3,000 random graphs, none
  of the 930 mouse windows

**Tried and turned down: draw only the net of hops near each other.** With hops within 1 Mb of
contig summed, 96 of the 179 go, and so do 31 of the 245 that are real.

The 1,040 jumps back were counted too: at 854 the assembly has more copies, as the drawing says.

Per-break counts: `ada:~/claude-scratch/place-by-neighbours/` (`cn.chr*.tsv`), beside the verdicts in
`ada:~/claude-scratch/tier-fix-1224/scripts/`. The other species are in `ada:~/claude-scratch/second-species/`:
`species.sh` lists and scores one with
[score.py](../../docs/walks-container/checks/copy-count/score.py), and
[table.py](../../docs/walks-container/checks/copy-count/table.py) prints its rows of the tables.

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

**The rule to build: a skip is no deletion where the same contig walks the stretch elsewhere.**
Over each stretch, the bp the contig's own W lines step, divided by its length, is how many times
the contig walks it ([walked.py](../../docs/walks-container/checks/copy-count/walked.py)):

| walked, on average | of the 179 with nothing lost | of the 245 that are real |
|---|---|---|
| 0.5 times or more | 137 | 13 |
| **0.75 or more** | **118** | **3** |
| 1 or more | 83 | 3 |

- All 7 confirmed deletions are walked 0.02 times or less
- The 0.75 was read off these 465, so hold it to another species before it ships
- Measure it on the W lines. On the GAF's alignments one stretch of the contig can lie on both of
  mm39's copies, and four of the confirmed deletions then look walked whole
- 61 of the 179 stay drawn as deletions

First move: try it in the reader, which needs no format change. A window that holds the whole skip
holds every walk over it. One inside the skip, or with an end of it, doesn't, and what to draw
there is the open question. A tag from the writer would answer it, and is a format change.

**Tried and turned down: draw only the net of hops near each other.** With hops within 1 Mb of
contig summed, 96 of the 179 go, and so do 31 of the 245 that are real.

The 1,040 jumps back were counted too: at 854 the assembly has more copies, as the drawing says.

Per-break counts: `ada:~/claude-scratch/place-by-neighbours/` (`cn.chr*.tsv`), beside the verdicts in
`ada:~/claude-scratch/tier-fix-1224/scripts/`.

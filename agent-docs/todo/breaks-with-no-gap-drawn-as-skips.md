---
name: breaks-with-no-gap-drawn-as-skips
description:
  from-gaf ends a W line where an alignment ends, and the viewer joins the contig across a short break with no N in it; in mouse 465 such breaks are drawn as deletions of 10 kb and over, 39 of them in the reference's own strain, where nearly none can be real.
metadata:
  repo: gfa-to-tabix, bandage-core
---

# Breaks with no gap in them are drawn as deletions

ADR 0023 marks the breaks that hold N, and a reader joins none of those. In the hosted
mouse file, of the breaks a 400 kb view joins across 10 kb or more of reference, 465
go forward and 1,040 go back with no N between the two W lines. An example is `skips
59.6 Mb` at chr6:20,152,600, 418 bp.

**Many are false.** The two C57BL/6 assemblies are of the reference's own strain and
should have almost none:

| breaks with no N | forward | back |
|---|---|---|
| C57BL_6NJ | 14 | 1 |
| C57BL_6J_T2T | 25 | 65 |
| the other 16, on average | 27 | 61 |

**Some are real, so don't end the walk at all of them.** A second assembly of the same
strain can check 34 of the forward ones and confirms 7, at 3 places. That does not make
the other 27 false: 29 of the 34 are over 100 kb, where the same check confirms only 7 of
47 deletions that several strains share. Of the 18 back ones it confirms none, by a rule
with no positive control.

The contig is mostly right: its two sides meet in the second assembly in 39 of 52, often
at another copy. So the alignment seems to land on the wrong copy of a duplicated stretch,
and the fault is in where `from-gaf` places it, not in how a break is drawn. `lay_out`
leaves out an alignment only where one either side is 10 times as long and over 1 Mb away.

First move: take the 105 breaks of the two C57BL/6 assemblies as the test set, since every
one fixed is a gain and no second assembly is needed. Try placing a contig's short
alignment by its neighbours before its score, and hold the 7 confirmed ones as what must
stay. Per-break verdicts, the control and the scripts:
`ada:~/claude-scratch/tier-fix-1224/scripts/breaks.jsonl`, `breaks.verdicts.jsonl`,
`gaptag.py`.

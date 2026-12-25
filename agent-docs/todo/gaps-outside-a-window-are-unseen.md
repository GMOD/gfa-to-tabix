---
name: gaps-outside-a-window-are-unseen
description:
  A window lists only the assembly gaps over it, so a length or distance along a contig that leaves the window and comes back can hold a gap nobody sees; in mouse a walk row then states a length change it can't know, in about 1 window in 1,000 beside a gap.
metadata:
  repo: bandage-core, gfa-tabix
---

# A gap outside the window goes unseen

ADR 0023 marks a gap on the departure across it, and a read lists the departures over its window. Where
a contig leaves the window and comes back, a gap on the way is not listed, and two things still take
the contig's length across it:

- **Walk rows** (`walkRowLine` and `walkRowReadout`, bandage-core `src/layout/walkRowDraw.ts`) state a
  change in length: 129S1_SvImJ at chr8:71,668,399-72,668,399 reads `799 kb (−215 kb), of which ... 89 kb
  not drawn`, and the 89 kb holds a run of N. Two of 1,263 windows beside a gap
- **The reader's visits to far copies** (`withoutFarVisits`, gfa-tabix `src/walkDepartures.ts`) compare
  that length with a distance on the reference. 13 of 1,588 windows on the mouse file

Neither is new: a file without marks reads the same. The graph drawing itself is not touched.

First move: a row with a stretch `not drawn` between two pieces states no length change where the file has
`nRuns`. It is the row alone that says so, and `crossesAssemblyGap` is where it is decided.

Found by `docs/walks-container/checks/gap-length/`, which makes every gap longer and compares what is
drawn and stated.

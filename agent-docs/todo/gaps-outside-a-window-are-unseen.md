---
name: gaps-outside-a-window-are-unseen
description:
  A window lists only the assembly gaps over it, so a distance along a contig that leaves the window and comes back can hold a gap nobody sees; the reader's visits to far copies compare such a distance with one on the reference.
metadata:
  repo: gfa-tabix
---

# A gap outside the window goes unseen

ADR 0023 marks a gap on the departure across it, and a read lists the departures over its window. Where
a contig leaves the window and comes back, a gap on the way is not listed, and the reader still takes
the contig's length across it:

- **The reader's visits to far copies** (`withoutFarVisits`, gfa-tabix `src/walkDepartures.ts`) compare
  that length with a distance on the reference. 13 of 1,588 windows on the mouse file

This is not new: a file without marks reads the same. The graph drawing itself is not touched.

Found by `docs/walks-container/checks/gap-length/`, which makes every gap longer and compares what is
drawn and stated.

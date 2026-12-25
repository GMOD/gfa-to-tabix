---
name: lanes-join-a-contig-across-a-marked-gap
description:
  The multiway lanes don't read nBp, so across a gap in an assembly they state the reference as replaced by the bases beside it; no hosted lanes track reads a marked file yet, and this has to be fixed before one does.
metadata:
  repo: jbrowse-plugin-graphgenomeviewer, jbrowse-components
---

# Lanes join a contig across a marked gap

The graph track joins nothing across a departure with `nBp` (ADR 0023). The lanes still do,
read from code and not seen on screen:

- **Both sides in view.** `laneGapsOf` in jbrowse-components' `layoutMultiWay.ts` labels the
  space between two pieces of one contig from their coordinates alone, so FVB_NJ at
  chr19:39.77-39.97 Mb would read as 203 kb replaced by 122 bp
- **A window inside the gap.** The plugin's `departureFeature` (`walkLanes.ts`) hands the
  departure over as a `spansWindow` record, and the lane says "no step on the reference
  across 203 kb". That is true, but does not say why

It does not show today. The mouse config has no lanes track, and the datasets that have one
(HPRC, dog, fly, rice, Arabidopsis) read files with no `nBp`.

Fix it before a marked file is hosted for any of those, or a lanes track is added to mouse.
The adapter has the count on `WalkDeparture.nBp`. It needs a record the display takes as "a
gap in the assembly", which states no change, so the display has to learn it first.

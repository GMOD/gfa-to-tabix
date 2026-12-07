---
name: claims-gate-windows-and-plants
description: The claims gate's three windows pass every claim family cleanly and its count plants change with zoom, so a miscount steady at every zoom (as the headline's) passes; choose gate windows by covering the claim families the full sweep logs, add chr8:40,885,235 and chr17:26,848,696, and plant steady miscounts.
metadata:
  repo: gfa-to-tabix
---

# Gate windows by coverage, plants that miscount at every zoom

- Windows: greedy set cover over claim families per window from the full
  sweep's log (`claims-sweep.mjs:686`), about 8-10, plus the two windows
  where the headline was false
- Plants: carrier slack 50 → 500 bp, carriers +1 everywhere, aligned and placed
  swapped, an inversion's size × 1.1, a `readingSentence` count +1, and the
  `row:headline-carriers` plant once a lead sentence returns

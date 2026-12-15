---
name: bandage-core-lane-grouping-by-height
description: bandage-core's walk lanes group the same lane pieces into a different number of SVG paths when only the drawing's height changes (FCGR stress, 11 purple pieces in 3 paths at 347 px, 4 at 342 px); nothing visible changes, but paint order where lanes overlap could. Filed 2026-12-14.
metadata:
  repo: bandage-core
---

# Lane grouping depends on drawing height

Found moving jb2hubs to 31.1.0 (branch core-31-1): the key losing a row
gave GSTM1 stress, PGA fmmm and FCGR stress 5 to 20 px more height, and their
SVGs order or group lanes differently. 30.3.0 at figure height 420 and
31.1.0 at 380 give identical drawings, so height alone does it. Find the
pixel rule in `src/renderer/walkLanes.ts` that regroups pieces, and say
whether paint order where lanes overlap can change what is seen.

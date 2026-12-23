---
name: gate-runs-no-package-plants
description: The claims gate's own-cut check has no plant the gate runs; plant.sh's package faults (cut, length, range, sitelength, sharecount) are run by hand only, so a check of these can go dead unseen.
metadata:
  repo: gfa-to-tabix
---

# The gate runs no package plant

`gate.sh` plants faults in jb2hubs' tree (`hubs-plant.sh`) and two in the
stack (`new-string`, `hollowbp`). `plant.sh`'s faults in graph-fold and
core are not run by it. The `cut` fault had targeted code graph-fold 4.2.0
removed and failed to plant, unseen, until 12-19.

- **Wanted:** `gate.sh` plants `cut` (graph-fold `prepare-walks.js`
  endState `read: false`) at chr1:103,610,000-103,760,000 on the runs route
  and requires it red on `runs|cut|*`; the others the same way, each
  failing the gate when its text is no longer found
- Proven by hand 12-19: 31 own-cut reds with the fault, PASS without
  (`ada:~/work/own-cut-103-1219/plant-read.sh`)
- **Two no longer plant (12-23):** `length` and `range` look for graph-fold's
  `esm/fold.js`, which neither 4.2.0 nor 5.0.0 has. Rewrite each against the
  file that now holds its code, or drop it. `cut`, `sitelength`, `sharecount`,
  `readcount` and `hollowbp` still find their text on bandage-core 39.1.0,
  graph-fold 5.0.0 and gfa-tabix 14.4.1

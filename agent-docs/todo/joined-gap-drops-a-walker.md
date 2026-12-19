---
name: joined-gap-drops-a-walker
description: bandage-core's record join across a clipped gap (elsewhere-join) drops the joined haplotype from the walkers of the reference node it leaves 1 bp short of, so a node at chr22:23.97 Mb says "463 haplotypes" where 464 walk it; the claims gate is red on it and core's minor release is held.
metadata:
  repo: bandage-core, graph-fold
---

# A joined gap drops a haplotype from the node it leaves

Taken 2026-12-18, from core's `preversion` on branch `overview-release`
(main + `eye-open` + `inversion-label-true` + graph-fold ^4.3.0). Every
other step passed; the claims gate's sweep is red on one row. Released
32.0.0 passes the same sweep. Reproduction:
`ada:~/work/eye-open-1218/chr22.mjs <gate dir with node_modules>`.

- **Row:** `runs|double|hover-node:depth`, chr22:23,900,000-24,050,000
  against 23,825,000-24,125,000 under 2,500 bp, `ref:23969581-23971741`,
  "463 haplotypes", 464 walkers in the other read
- **Seen:** HG02583#1 is two records of CM089500.1, 19,381,299 to
  19,397,103 of the contig between them, now joined (the only join in the
  window; NA18508#1's two stay apart). Its first record stops at
  23,971,740. Under 1,250 bp the reference splits there into
  23,969,581-23,971,740 (464) and a 1 bp node 23,971,740-23,971,741 (463).
  Under 2,500 bp the two are one node, 463, HG02583#1 not among its
  `walkedBy` though it walks all but 1 bp of it
- **Not the cause:** the gate's own graph-fold pin (4.2.0); the sweep run
  with `--fold` 4.3.0 is red on the same row
- **Not known:** whether the folded track loses its step on the node in
  graph-fold's runs fold or in `foldedGraph`'s count (`through`,
  threadFold.ts); whether the cut route does the same (the row is on runs)
- **Wanted:** a haplotype that leaves a node into a joined gap counts as
  walking it, as it did as two records; no 1 bp node from a join. A toy:
  two records of one contig, the first ending 1 bp short of a reference
  node's end, a stated gap between them
- **Held by this:** bandage-core's minor, plugin 13.5.0, the events file
  and the demo switch. graph-fold 4.3.0 is released

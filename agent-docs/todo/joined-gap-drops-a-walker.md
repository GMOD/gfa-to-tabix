---
name: joined-gap-drops-a-walker
description: graph-fold folds a short backwards run beside a kept jump into inserted bp and drops the walk's pass over the reference it reads; bandage-core's new record join exposes it at chr22:23.97 Mb, where a node says "463 haplotypes" and 464 walk it; the claims gate is red on it and core's minor release is held.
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
- **Cause (Opus, 12-18; not yet checked by a second reader):** in
  graph-fold, not the join. HG02583#1's second record opens by reading
  23,971,740 back to 23,969,581, 2,159 bp, then goes on forward. Joined,
  that run sits beside the kept gap and under the fold, and
  `detoursOf` (prepare-walks.ts ~139) counts it as inserted bp while
  `foldGap` (run-visits.ts:180) skips `passedBetween` for a detour that
  jumps reference, so the folded track has no step on the node. Apart, the
  run opens its own track and keeps its step. The cut route does the same
- **Smallest input, graph-fold alone:** nodes a 1000, b 1000, c 100,
  d 1000; ref and h2 `a b c d`; h1 `a -c d`; threshold 200: h1's track is
  `a d`, 100 inserted bp on a, no step on b~c. No gap or length-only node
  is needed. `ada:~/work/joined-gap-walker-1218/scratch/gfmin.mjs`
- **Wanted:** graph-fold keeps or credits the pass over reference a short
  backwards run reads beside a kept jump, so a count of a node's walkers
  holds every haplotype that reads 1 bp of it; then a core test on
  `toyTables` (ref, h2 `a b c d`; h1 records `a` and `-c d`, departure
  1000 to 2100 reversed) at folds 50 and 200
- **Declined:** refusing the join where a facing record starts or ends
  with a backwards run under the fold; the join would depend on the fold
  size and the miss stays where there is no gap
- **Also seen, unchecked:** the toy's drawn path at fold 50 reads
  `a+>c+>d+` though h1 reads c backwards
- **Held by this:** bandage-core's minor, plugin 13.5.0, the events file
  and the demo switch. graph-fold 4.3.0 is released

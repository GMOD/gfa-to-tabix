---
name: graph-fold-outside-loops-by-exact-length
description: At chr16 NPIPA1 the graph draws ~50 petals for one ~61 kb route out and back, because graph-fold names each outside run by its exact length (61,101-61,404 bp) where every other fold merges under 1 kb; live on the page today, likely in the plugin and BandageJS too.
metadata:
  repo: graph-fold, bandage-core
---

# Outside loops fold by exact length

- Found by a Fable review, 14 December; run in
  `ada:~/work/walks8-gates/agents/graph-review/` (`diag.mjs`, `out.txt`)
- chr16:14,932,805-14,952,805: about 89 haplotypes leave the window, run about
  61 kb elsewhere and come back at the same two points. graph-fold
  `outside-runs.ts:117` keys each run by its exact length, so the page draws
  about 50 near-identical petals: it reads as 50 routes where there is one
- Released in graph-fold 4.1.0 / bandage-core; check the plugin and BandageJS
- A drawing change: before/after on chr16 and an ordinary window before release
- Live on genomes.jbrowse.org today: the complex-region message (jb2hubs
  `dup-notice`) is unreleased. A 14 December scope run confirmed 46 loops of
  60,962-61,404 bp at this window (`ada:~/work/walks8-gates/agents/scope/`)

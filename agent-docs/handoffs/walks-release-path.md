---
name: walks-release-path
description: Start here. 12-21 - jbrowse.org serves plugin 13.12.0 (core 33.0.0) since 01:02 UTC; genomes.jbrowse.org's gene pages draw their graph and pass keptGeneNames; the flat line and the chr13 label stay owed, with a list of what was seen but not fixed.
metadata:
  repo: graph-fold, bandage-core, gfa-tabix, gfa-to-tabix, jbrowse-plugin-graphgenomeviewer, jb2hubs
---

# Release path (12-21)

## Where things stand

The owner judges by what a first-time user sees. Owner pages:
- stock-take, 26 screenshots of plugin 13.5.0: claude.ai artifact `4WZ9YvHSrbsZ14Z2uyjaMv`
- results, rendered pairs only: `UuG98FyMw3sK7Eq1tTJvUK`

Owner rules: pictures, not tick boxes; a pair has BEFORE and AFTER written large, one above the other, cropped to what changed; anything without a rendered AFTER says "no picture yet". Routine calls are ours.

Screenshot harness: `ada:~/claude-scratch/stocktake-1220/` (`shoot-cand.mjs urls.tsv outdir N [<plugin checkout> <dist>]`; without the last two it uses jbrowse.org's own plugin; with them, the 4th argument must hold `scripts/serveCandidate.mjs`, which only the plugin repo has). Hover cards by real pointer: `ada:~/claude-scratch/live-1312/shoot-hover.mjs`. Live page shots: `ada:~/claude-scratch/land-graph-whole/{page-shot,open-href}.mjs`.

## Live

- jbrowse.org `/latest/` serves plugin 13.12.0 (13.11.0 on core 33.0.0, which is 32.3.1 plus one hit-test change). jbrowse-plugin-list's nightly had not run since 12-19; another session ran `pnpm dep` there at 01:02 UTC on 12-21. Do not assume the nightly moves it.
- On 13.12.0 the deletion hover cards at RHD, ACTB and chr15 50 kb read word for word as on 13.8.0, which were checked against HPRC's raw VCF.
- jb2hubs main 33c064d0, deployed to production on 12-21: the graph-whole page (gene pages draw their graph; changes under 1 kb past an edge stay in the rows), and a typed gene's launch writes `keptGeneNames`. ACTB at 1 Mb is named live, 11 of 43 genes against 10.
- gfa-to-tabix d78a893's claims gate models the graph-whole page's 1 kb margin rule.

## Owed, in order

1. **Flat line.** At the 50 kb desert a 212 bp deletion in 33% of haplotypes vanishes. Measure keeping alleles by how many haplotypes carry them; AFTERs at the desert 50 kb and chr15 10 Mb.
2. The chr13 "146 kb" length label lost by 2 px (RUNS_ON_PX).
3. jb2hubs' website pins bandage-core ^32.0.0 (on 32.0.0). The bandage-core 33 rollout session is taking it to ^33 on a branch, through deploy:staging's full gate and a review, and asks before production; it brings the site 32.3.1's join rule and name gap. Its staging should leave GSTM1's page, ACTB's one arc (2,430 bp at chr7:5,515,790) and ACTB's `keptGeneNames` launch as they are.

## Seen, not fixed

- chr7:13.5's 62.8 kb is now named nowhere (13.8.0-13.10.0's link hover said it, with a false "all of the haplotypes drawn"). Drawing it is the held not-in-graph hollow node: a new mark, the owner's call.
- A deletion card can show two totals: "6 of 463 haplotypes" and "1% of the 464 haplotypes drawn" (GRCh38 counts in 464; one haplotype has no walk across). A reader read "of the 464 haplotypes drawn" two ways.
- `eventPlaces` in core's foldedHover can put a length-only insertion's label on the plain reference link joining its ends; under `nodes` that link would hover. Not reached by pointer at ACTB 1 Mb.
- At ACTB 10 Mb, RNF216 sits about 5 px above TNRC18 in the next column; node names written on their node keep no gap.
- Ranking: the readthrough RBAK-RBAKDN is named over RBAK; a coding-first rule would fix it. The `labels.genes` spec slot was dropped: no picture needed it.

## Held

`not-in-graph` (core) and `split-stretches` (graph-fold) wait for graph-fold 5.0.0. See this file's git history for their steps.

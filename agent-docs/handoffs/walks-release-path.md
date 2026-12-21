---
name: walks-release-path
description: Start here. 12-21 - jbrowse.org serves plugin 13.12.2 (core 33.0.1, no join across sequence the graph lacks) since 05:11 UTC; genomes.jbrowse.org's gene pages draw their graph and pass keptGeneNames; the flat line, the chr13 label and three other sessions' held work stay owed.
metadata:
  repo: graph-fold, bandage-core, gfa-tabix, gfa-to-tabix, jbrowse-plugin-graphgenomeviewer, jb2hubs
---

# Release path (12-21)

## Where things stand

The owner judges by what a first-time user sees. Owner pages:
- stock-take, 26 screenshots of plugin 13.5.0: claude.ai artifact `4WZ9YvHSrbsZ14Z2uyjaMv`
- results, rendered pairs only: `UuG98FyMw3sK7Eq1tTJvUK`

Owner rules: pictures, not tick boxes; a pair has BEFORE and AFTER written large, one above the other, cropped to what changed; anything without a rendered AFTER says "no picture yet". Routine calls are ours.

Screenshot harness: `ada:~/claude-scratch/stocktake-1220/` (`shoot-cand.mjs urls.tsv outdir N [<plugin checkout> <dist>]`; without the last two it uses jbrowse.org's own plugin; with them, the 4th argument must hold `scripts/serveCandidate.mjs`, which only the plugin repo has). Hover cards by real pointer: `ada:~/claude-scratch/live-1312/shoot-hover.mjs`; a haplotype picked out, with its threads and cards dumped: `ada:~/claude-scratch/live-13122/shoot.mjs`. The plugin repo sets `push.default=upstream`: a worktree branch made from origin/main pushes to main. Live page shots: `ada:~/claude-scratch/land-graph-whole/{page-shot,open-href}.mjs`.

## Live

- jbrowse.org `/latest/` serves plugin 13.12.2 (13.12.1 on core 33.0.1) since 05:11 UTC; the hosted bundle is byte-identical to npm's. jbrowse-plugin-list's nightly had not run since 12-19: deploy with `pnpm dep` in ~/src/jbrowse-plugin-list after `pnpm update-plugins` shows only the plugins meant to move. 13.12.0 (01:02) and 13.12.1 (03:00) were live before it.
- Core 33.0.1 removes the thread fold's join of two walk records across 1 kb or more of a haplotype's own sequence the graph lacks, on either strand. 32.1.0-33.0.0 drew it as one unbroken thread, the ends read as touching: GSTT1's HG02583#1 across 15,804 bp (live 01:02-05:11), and HG01123#1's 17q21.31 inversion across 167 kb and 176 kb. 17q21.31 at 1.3 Mb now asks to zoom in to 230 kb, as on 13.5.0; drawing the whole inversion truthfully needs the held not-in-graph node, the owner's call. Pictures: `ada:~/claude-scratch/{gstt1-turn,no-gap-join,live-13122}/`.
- Core's preversion now also runs jb2hubs' check-pangenome-changes on the packed core (`scripts/hubs-changes-gate.sh`, about 13 min from the laptop): HPRC's 333 windows held to the walk file and to jb2hubs' `scripts/pangenomeUndrawnChanges.json`. The claims sweep never read what a drawing leaves out or invents, so the GSTT1 join shipped unseen.
- On 13.12 the deletion hover cards at RHD, ACTB and chr15 50 kb read word for word as on 13.8.0, which were checked against HPRC's raw VCF.
- jb2hubs main 33c064d0, deployed to production on 12-21: the graph-whole page (gene pages draw their graph; changes under 1 kb past an edge stay in the rows), and a typed gene's launch writes `keptGeneNames`. ACTB at 1 Mb is named live, 11 of 43 genes against 10.
- gfa-to-tabix d78a893's claims gate models the graph-whole page's 1 kb margin rule.

## Owed, in order

1. **Flat line.** At the 50 kb desert a 212 bp deletion in 33% of haplotypes vanishes. Measure keeping alleles by how many haplotypes carry them; AFTERs at the desert 50 kb and chr15 10 Mb.
2. The chr13 "146 kb" length label lost by 2 px (RUNS_ON_PX).
3. Left by sessions that have ended or are waiting, each to finish:
   - jb2hubs' website pins bandage-core ^32.0.0. Branch `core-33` (b141628b, ^33.0.0) failed staging's pangenome gate at gstt1 only; take it to ^33.0.1 and through deploy:staging's full gate before production. Staging should leave GSTM1's page, ACTB's one arc (2,430 bp at chr7:5,515,790) and ACTB's `keptGeneNames` launch as they are.
   - ggbandage 0.5.0 (core 33, GitHub-only) sits on a local branch `release-0.5.0`, unpushed: move it to core 33.0.1 and drop any NEWS line claiming the gap join.
   - The inversion-lane work (one flat lane per inversion, keyed "inversion") is on ~/src/bandage-core's local main, unpushed, and the plugin's `inversion-key` branch (renamed from `core-next`, which core CI tests in place of plugin main). It changes what the picture shows, so it needs its own pairs and the owner's yes before core 33.1.0.

## Seen, not fixed

- chr7:13,506,579's 62.8 kb is not an insertion. HG03017#2's contig CM088929.1 holds a 22,250 bp copy of chr7:13,506,579-13,528,830, then 24,598 bp of N, then a 15,912 bp copy of chr7:13,490,673-13,506,579 (minimap2, `ada:~/claude-scratch/chr7-insertion/seq/wg.paf`): an assembly overlap across a scaffold gap, unless reads show a real 38 kb tandem copy. Two pieces is the true drawing; a hollow not-in-graph node there would draw a false 62.8 kb insertion, and 13.10.0's hover "insertion 62.8 kb" was false. The owner called 13.10.0's light-to-dark step potentially better: a mockup (pieces kept apart, shaded on one scale of contig position, `walkHighlight.ts` + key, ~50 lines; step 24% of the shade at 50 kb, 7% at 200 kb) waits on the results page for their yes, with a hover line "62,760 bp of HG03017#2's contig is not in the graph here". 13.12.2's key prints "HG03017#2, 2 pieces here" twice.
- chr15 10 Mb: 13.5.0's fragments beside FAM30B and under CHEK2P2 were 128 bp and 32 bp dead-end pieces of larger variants the fold10000 tier's own fold cut off (gone since 13.6.0, gfa-tabix 14.4.0's `wb:i:1` read by core bdaa12c3); checked right 12-21. Open, as on 13.5.0: at chr15:23.18-23.43 Mb HG03453#1 and HG00329#2 run +556 and +552 kb (VCF chr15:23,177,907; one walk record each, 812,481 and 808,878 bp over 256,280 bp of reference, about 237 kb re-reading nodes), and HG03130#1 and HG03521#2 leave 23,291,222 to 23,430,051 for about 640 kb of their own; the 10 Mb view draws a plain line under "Variants < 440 kb hidden", which measures the walk-less tier's bubbles (`levelOfDetail.ts:770-790`, `graphKey.ts:1212-1216`; largest here 390,375 bp). A first reader takes it to mean no haplotype differs by 440 kb. Rewording ("Sites") does not fix that reading; measuring haplotypes there needs walk data the tier lacks. The owner's call. Evidence: `ada:~/claude-scratch/chr15-fragments/`.
- A deletion card can show two totals: "6 of 463 haplotypes" and "1% of the 464 haplotypes drawn" (GRCh38 counts in 464; one haplotype has no walk across). A reader read "of the 464 haplotypes drawn" two ways.
- `eventPlaces` in core's foldedHover can put a length-only insertion's label on the plain reference link joining its ends; under `nodes` that link would hover. Not reached by pointer at ACTB 1 Mb.
- At GSTT1 on 13.12.2, HG02583#1's 2.2 kb inversion inside the window is labelled "continues past the window"; its node card says 91 haplotypes reverse the stretch where the VCF's whole-stretch alleles give 89, plus HG02583#1, 90.
- At ACTB 10 Mb, RNF216 sits about 5 px above TNRC18 in the next column; node names written on their node keep no gap.
- Ranking: the readthrough RBAK-RBAKDN is named over RBAK; a coding-first rule would fix it. The `labels.genes` spec slot was dropped: no picture needed it.

## Held

`not-in-graph` (core) and `split-stretches` (graph-fold) wait for graph-fold 5.0.0. See this file's git history for their steps.

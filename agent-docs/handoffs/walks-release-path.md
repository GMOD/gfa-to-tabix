---
name: walks-release-path
description: Start here. 12-21 - jbrowse.org serves plugin 13.14.3 (core 33.4.0, graph-fold 4.6.0) since 17:15 UTC; today's releases drew loop sites on wide views, keyed "Not every change is drawn at this zoom", shaded a picked haplotype along its contig, fixed GSTT1's inversion card and took GRCh38 out of every "N of M haplotypes". Events-file marks for the flat line are being fixed on branches.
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

- jbrowse.org `/latest/` serves plugin 13.14.3 (core ^33.4.0, graph-fold ^4.6.0) since 17:15 UTC 12-21, byte-identical to npm's; deployed with `pnpm dep` in ~/src/jbrowse-plugin-list (its nightly has not run since 12-19; check `pnpm update-plugins` moves only the plugins meant to move). Before it: 13.14.2 from 14:00, 13.14.1 from 12:24, 13.14.0 (another session: core 33.2.1 rail fixes, 33.3.0 ref-ticks), 13.13.0 from 09:25, 13.12.2 from 05:11.
- Plugin 13.14.3: a link drawn for a fold event no longer adds "1% of the 464 haplotypes drawn" under its label, which already counts them ("deletion 3.7 kb, 6 of 462 haplotypes" at ACTB). Links drawn for no event keep their share line. Released from a worktree, because the main checkout holds the owner's unpushed "Bump deps" (383ebee3).
- graph-fold 4.6.0 and core 33.4.0 (the inversion session): every "N of M haplotypes" counts M without GRCh38, and the inversion rail's M without the haplotypes whose walks break on it; M equals the raw VCF's AN (GSTT1 inversion 461, ACTB 3.7 kb deletion 462, chr15:20,082,955 252).
- Core 33.3.1: a node card drops an inversion's own line where its line of haplotypes running opposite to GRCh38 names every carrier, and an inversion whose stretch stops inside the window no longer "continues past the window" (GSTT1's 2,159 bp node). The card keeps "91 haplotypes run through this opposite to GRCh38": the VCF's 89, HG02583#1, and NA20129#1, whose contig is stored back to front. A walk's own direction taken from its steps inside the window failed the claims gate (564 claims changed with the read, chr16:14.93 Mb 57 against 149): direction needs the whole record, which a clipped read lacks.
- What 13.13.0 changes against 13.12.2:
  - Core 33.2.0 `rereadSites.ts`: a walk-less site where a route can read a segment again (round a cycle or turned) is kept whole by the cut fold and never collapsed. chr15:23.29 Mb at 10 Mb now draws its loop (non-reference s370728/s370742, carrying HG04199#1's GOLGA8S exons); genome-wide, of 479 places where the walk file's changes pass a 10 Mb view's bound, 5 are drawn (3 on 13.12.2), the SMN 1.04 Mb deletion among the new.
  - Core 33.2.0 `graphKey.ts`: a cut of a coarse tier keys what it hides as "Not every change is drawn at this zoom" (`NOT_EVERY_CHANGE`), not "Variants < 440 kb hidden", which measured the tier's bubbles and was false at 476 of those 479 places.
  - Core 33.2.0 walk lift: a haplotype picked alone shades light to dark along its own contig across the pieces a thread fold leaves apart, one key row ("HG03017#2 · 262 kb"); the node hover where a piece ends says "62,760 bp of HG03017#2's contig is not in the graph here".
  - Core 33.1.0 (another session): an inversion draws as its own rail, keyed "inversion".
- Core's preversion runs the claims gate and jb2hubs' check-pangenome-changes on the packed core (`scripts/hubs-changes-gate.sh`); 33.2.0 passed both, one window doing better than `pangenomeUndrawnChanges.json` lists.
- jb2hubs main 33c064d0 is deployed (graph-whole gene pages, `keptGeneNames`); its retry on "no walk read" (ca165000f453) is on origin/main.

## Owed, in order

1. **Core 33.2.1** (another session, on npm): plain links under an undrawn rail keep their arrowheads; the hit index is cached by `widths.key`. It reaches jbrowse.org with plugin 13.14.0, which the session "Plugin 13.12.1 haplotype threading" cuts on its core 33.3.0 (ref-ticks) and deploys with `pnpm dep`.
2. **Flat line on wide views.** Of 479 places past a 10 Mb view's bound, the walk-less fold10000 tier lacks most: unaligned stretch or centromere (W1, about 138-203), own sequence mostly absent from the graph (W2, 205-262), aligned changes only the MC walks hold (W3, 62-70), IGH chains the folds break (4-6); counts at `ada:~/claude-scratch/chr15-loops/`. Rebuilding the tier from the MC graph is ruled out (139.5 M nodes, past ada's 125 GB). Plan (fits `overview-tier-plugin.md`): draw events-file rows at or over the view's bound, missingBp 0, under half their span uncovered, same strand, checked against HPRC's VCF. Branches, not pushed: core `events-marks` 4fecaf9c, plugin `events-marks` b2e16502, gfa-to-tabix `events-check` b694dac/ca46f32. Held from 13.13.0 for: drawing chr15:23.29 Mb a second time beside the loop the tier now draws; a new key row with the off-path chip already used; chr1:120.46 Mb's 4.6 kb piece drawn about 25 px; chr15's gene count (192 to 201) and chr1's gap label (15.9 to 15.5 Mb) changing unexplained. Being fixed; then pairs, host the events file, jb2hubs `eventsLocation` in one deploy.
3. The chr13 "146 kb" length label lost by 2 px (RUNS_ON_PX).
4. Left by sessions that have ended or are waiting:
   - jb2hubs' website pins bandage-core ^32.0.0. Branch `core-33` (b141628b) failed staging's pangenome gate at gstt1 only; take it to ^33.2.0 and through deploy:staging's full gate before production.
   - ggbandage 0.5.0 (core 33, GitHub-only) sits on local branch `release-0.5.0`, unpushed: move it to core 33.2.0 and drop any NEWS line claiming the gap join.

## Seen, not fixed

- chr7:13,506,579's 62.8 kb is not an insertion. HG03017#2's contig CM088929.1 holds a 22,250 bp copy of chr7:13,506,579-13,528,830, then 24,598 bp of N, then a 15,912 bp copy of chr7:13,490,673-13,506,579 (minimap2, `ada:~/claude-scratch/chr7-insertion/seq/wg.paf`): an assembly overlap across a scaffold gap. Two pieces, shaded on one contig scale (13.13.0), is the true drawing; a not-in-graph node there would draw a false 62.8 kb insertion.
- chr15 10 Mb: 13.5.0's fragments beside FAM30B and under CHEK2P2 were 128 bp and 32 bp dead-end pieces the fold10000 tier's own fold cut off (gone since 13.6.0, gfa-tabix 14.4.0's `wb:i:1` read by core bdaa12c3); checked right 12-21. Evidence: `ada:~/claude-scratch/chr15-fragments/`.
- GSTT1 50 kb with HG02583#1 picked: the hidden line reads 3,190 on 13.12.2 and 3,225 on 13.13.0 (3,138 unpicked on both), and both are true. The count is the hidden sites whose place on the drawn reference falls in the pane. The pane's canvas is never shorter than the key; 13.13.0's key is 25 px shorter (one walk row, "inversion" on one line), so the canvas is 320 px, not 324, the drawing zooms out from 3.9307 to 3.8762 px per unit, and 35 hidden sites on the two end reference nodes come into view. The count spans about 131 kb of reference (chr22:23.896-24.027 Mb), not the ruler's 50 kb, since long nodes are drawn short. Evidence: `ada:~/claude-scratch/gstt1-count/`.
- `eventPlaces` in core's foldedHover can put a length-only insertion's label on the plain reference link joining its ends; under `nodes` that link would hover. Not reached by pointer at ACTB 1 Mb.
- At ACTB 10 Mb, RNF216 sits about 5 px above TNRC18 in the next column; node names written on their node keep no gap.
- Ranking: the readthrough RBAK-RBAKDN is named over RBAK; a coding-first rule would fix it. The `labels.genes` spec slot was dropped: no picture needed it.

## Held

`not-in-graph` (core) and `split-stretches` (graph-fold) wait for graph-fold 5.0.0. See this file's git history for their steps.

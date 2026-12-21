---
name: walks-release-path
description: Start here. 12-21 - jbrowse.org serves plugin 13.15.0 (core 33.5.0) since 18:56 UTC, and HPRC's config names the VCF-confirmed events file since 19:09, so 10 Mb views draw the 10 large changes HPRC's VCF confirms; today's releases also drew loop sites on wide views, keyed "Not every change is drawn at this zoom", shaded a picked haplotype along its contig, fixed GSTT1's inversion card, took GRCh38 out of every "N of M haplotypes", stopped long arcs curling at their feet and made each load lay out the same.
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

- jbrowse.org `/latest/` serves plugin 13.15.0 (core ^33.5.0) since 18:56 UTC 12-21, byte-identical to npm's; deployed with `pnpm dep` in ~/src/jbrowse-plugin-list (its nightly has not run since 12-19; check `pnpm update-plugins` moves only the plugins meant to move). Before it: 13.14.3 from 17:15, 13.14.2 from 14:00, 13.14.1 from 12:24, 13.14.0 (another session), 13.13.0 from 09:25, 13.12.2 from 05:11.
- Plugin 13.15.0 / core 33.5.0: a cut of the coarse tier draws the large changes an events file holds where the tier draws none (core `withWalkEvents`, plugin GfaTabixAdapter slot `eventsLocation`; unset draws none). HPRC's config names https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz.confirmed.events.gz (uploaded 19:09 UTC by jb2hubs' upload.sh, jb2hubs 1ba0a7ce and 7b71853f, recorded in hosted-files.tsv), which holds only the marks HPRC's raw VCF confirms by size: 715 of 2,115 candidates, built by gfa-to-tabix `docs/walks-container/checks/events-marks/confirm.sh` (manifest in `confirmed-20261221/`). Across every 10 Mb view it draws 10 marks (chr2:135.07, chr7:56.69, 76.43, 144.34, chr15:30.07, chr16:30.31, chr22:22.32 and 22.36 twice, chrY:9.40), 265 haplotype calls all within size; whole-chromosome views draw none. Checked on the live plugin: chr15:25-35 draws the 476 kb arc (hover: 32 haplotypes, 6,962-6,997 bp in place of 476,043 bp), chr22:17-27 three IGL arcs (GNAZ's name gives way to RSPH14, which overlaps it), chr16:26-36 a 3.6 Mb skip, chr1:116-126 nothing. Also in 33.5.0: long arches no longer leave their node backwards (`routedEdgeCurves`, `archOf`); in 13.15.0, a layout is sized beside the key's column on every load (590a48d6; a cut landing before the key mounted was laid out 228 px too wide).
- Tags not on a branch head: core v33.5.0 (aa7fc36e) is merged into core main (33318a77, with 28fe2719). Plugin v13.15.0 (ba78a4bd, on b6cd1df9) is NOT on plugin main: main is red at 8ac77d15, whose strip commits need core 36d1caab; the session "Coarse tier on jb2hubs pangenomes" releases that core and merges v13.15.0 into plugin main with its bump. A core whose SPEC_KEYS descriptions change the plugin's docs/config.md needs a plugin `core-next` branch for core's Publish (it tests that branch when it exists); delete it after the publish.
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

1. **jb2hubs website build** fails in Astro (`@astrojs/markdown-remark` 7.3.10 render: "Cannot read properties of undefined (reading 'catch')" on every blog post), with no repo dependency change since the last good deploy (33c064d0); the PATH pnpm is 12.25.1. Blocks every jb2hubs deploy; the coarse-tier session is diagnosing it in its own worktree. HPRC's config change does not need a site deploy (upload.sh publishes it), so staging and production were not run for it.
2. **Flat line, what is left.** The tier still lacks most of the 479 places past a 10 Mb view's bound (unaligned or centromere, own sequence absent from the graph, IGH chains); the confirmed events file draws the 10 the VCF confirms by size. The coarse-tier session's rebuilt anchored tiers and overview marks come next; it checks they never draw a change twice with the walk-event marks (`drawnChanges`).
3. **Short ranges in the key** (owner 12-21: "use shortened ones like 15.43-15.44 Mbp"). Core branch `short-range` writes `rangeText` as "chr13:110.1-114.4 Mb (4.3 Mb)", with exact bases only under 1 kb. Core tests are green on ada, and the claims sweep reads both forms (gfa-to-tabix 3c24b58). It releases after the coarse-tier core (from 5ddb2698), rebased onto that core, with plugin 13.16.0 as its base: the plugin bump changes `legendSections.test.ts:160` to '1-123 kb (122 kb)'. Show a BEFORE/AFTER of the key once it is live.
4. **chr13:111.26-113.26 Mb**: live 13.15.0 still draws the 146 kb allele under LINC02337 (an off-reference loop about 40 px long) without its length, so it reads as a small loop. The label is dropped by core `loopLabelCandidates`: `runsOnPast` needs the loop to run on `RUNS_ON_PX` (13 px) past the label's box at both ends, and this loop falls 2 px short. 13.5.0 wrote "146 kb". The fix is in core `graphLabels.ts`, after the coarse-tier core release. Live shot: `ada:~/claude-scratch/chr13-label/live/`.
5. Left by sessions that have ended or are waiting:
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

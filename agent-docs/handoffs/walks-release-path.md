---
name: walks-release-path
description: Start here. 12-20 night - jbrowse.org moves from plugin 13.5.0 to 13.11.0 at 00:00 UTC; chr7:13.5's false thread and run-together gene names are fixed in core 32.3.1; ACTB keeps its name once jb2hubs' kept-gene-names branch deploys; the heading-only pages are still held by a red claims gate.
metadata:
  repo: graph-fold, bandage-core, gfa-tabix, gfa-to-tabix, jbrowse-plugin-graphgenomeviewer, jb2hubs
---

# Release path (12-20 night)

## Where things stand

The owner judges by what a first-time user sees. Owner pages:
- stock-take, 26 screenshots of plugin 13.5.0: claude.ai artifact `4WZ9YvHSrbsZ14Z2uyjaMv`
- results, rendered pairs only: `UuG98FyMw3sK7Eq1tTJvUK`

Owner rules: pictures, not tick boxes; a pair has BEFORE and AFTER written large, one above the other, cropped to what changed; anything without a rendered AFTER says "no picture yet". Routine calls are ours.

Screenshot harness: `ada:~/claude-scratch/stocktake-1220/` (`shoot-cand.mjs urls.tsv outdir N <plugin checkout> <dist>`; its 4th argument must hold `scripts/serveCandidate.mjs`, which only the plugin repo has). Worked examples with lifted haplotypes and hovers: `ada:~/claude-scratch/{chr7-135,hover-138,kept-genes,name-gap}/`.

## Released 12-20 night

- Plugin 13.8.0 (another session): a fold's deletion skip hovers under the default `nodes` and names the variant. Checked against HPRC's raw VCF at ACTB, RHD and chr15 50 kb: every number on the cards matches.
- Plugin 13.9.0 (another session): bubble leader line and outline band. Not pictured by us.
- Plugin 13.10.0: `keptGeneNames` on the graph display keeps those genes named at every zoom (they join `highlighted.genes`). No effect until jb2hubs sends it.
- Core 32.3.1, then plugin 13.10.1 on it:
  - a thread fold joins walk records across a gap the graph leaves out only where the strand turns. At chr7:13,506,579, HG03017#2's 62.8 kb drew as one thread along GRCh38 in 32.1.0-32.3.0; it is "2 pieces here" again, as on 13.5.0. The 17q21.31 turn is kept.
  - names side by side in a row stand 12.4 px apart; "ACTB RNF216" and "GOLGA6L2PWRN4" read as one name before. No view lost a name.

jbrowse.org's `/latest/` updates from jbrowse-plugin-list's nightly deploy (00:00 UTC). Plugin 13.11.0 (another session, `pinnedLeaders`) sits on 13.10.1 and is what tonight's deploy serves.

## Owed, in order

1. **jb2hubs `kept-gene-names`** (6d2c6ef88bb4, on origin/main 2df41c01; tests, typecheck, lint pass): a typed gene's launch writes `keptGeneNames`. Deploy only once `/latest/` serves 13.10.0 or later, since older plugins warn on the unknown key. Fast-forward main, then `pnpm run deploy:staging` and `pnpm run deploy` on ada. Then shoot the ACTB 1 Mb pair from the deployed page and put it on the results page as live.
2. **Heading-only pages** (jb2hubs `graph-whole`): the site's claims gate on staging is red on 51 claims (complex, rows-shown, note-words, row-members, graph-refused over hprc, dog, fly, rice, arabidopsis; `ada:~/claude-scratch/deploy-1220/staging.log`), from the branch's two page rules 9bdc6d13 and 26623ec5. Judge each red: page wrong, or gate model stale. ACTB BEFORE is in `deploy-1220/actb-before`.
3. **Flat line.** At the 50 kb desert a 212 bp deletion in 33% of haplotypes vanishes. Measure keeping alleles by how many haplotypes carry them; AFTERs at the desert 50 kb and chr15 10 Mb.
4. The chr13 "146 kb" length label lost by 2 px (RUNS_ON_PX).

## Seen tonight, not fixed

- chr7:13.5's 62.8 kb is now named nowhere (13.8.0-13.10.0's link hover said it, with a false "all of the haplotypes drawn"). Drawing it is the held not-in-graph hollow node: a new mark, the owner's call.
- A deletion card can show two totals: "6 of 463 haplotypes" and "1% of the 464 haplotypes drawn" (GRCh38 counts in 464; one haplotype has no walk across). A reader read "of the 464 haplotypes drawn" two ways.
- `eventPlaces` in core's foldedHover can put a length-only insertion's label on the plain reference link joining its ends; under `nodes` that link would hover. Not reached by pointer at ACTB 1 Mb.
- At ACTB 10 Mb, RNF216 sits about 5 px above TNRC18 in the next column; node names written on their node keep no gap.
- Ranking: the readthrough RBAK-RBAKDN is named over RBAK; a coding-first rule would fix it. The `labels.genes` spec slot was dropped: no picture needed it (the desert has no coding gene to win, and no field ranks ACTB over its neighbours).

## Held

`not-in-graph` (core) and `split-stretches` (graph-fold) wait for graph-fold 5.0.0. See this file's git history for their steps.

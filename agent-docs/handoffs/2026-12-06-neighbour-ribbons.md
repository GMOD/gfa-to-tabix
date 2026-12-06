---
name: 2026-12-06-neighbour-ribbons
description: Train two's neighbour ribbons after seven reviews and a minimap2 check. Three plugin fixes are on main (b9c2eb85) and chips off is on jbrowse-components local main; the default change and the track rename are held on branches. The owner declined a band for repeated copies, so ribbons ship with extra copies bare; a notice in words is being prototyped. Next is that notice's picture, the anchor budget, then the release of the bundle.
---

# Neighbour ribbons: next steps

## The rule

The owner, 6 December: "a 'mantra' for us is we want to avoid plotting things inaccurately to the best extent that we can". Judge each drawn mark by whether the walk file states it. His check for it: compare with minimap2 "to see if we are grossly inaccurate".

## Decisions

The page is https://claude.ai/artifact/XYnA3azyjjEQDEGuhpN9zt, with its ticks in db collection `approvals`. The owner said "if you are happy with it just accept all ticks", then "land stuff as needed".

- **Ticked:** `placement-from-file`, `runs-not-crumbs`, `drop-pairing`, `chips-off`, `flip-after-fixes`, `anchor-cap`.
- **Open, waiting on a picture:** `lane-length`.
- **Declined by the owner or the reviews:**
  - A band for repeated copies between haplotype rows (`extra-copies`). The owner, 6 December, after the prototype: "the repeats thing has been persistently confusing ... we keep trying and it keeps not working. we should probably ship without". Extra copies stay bare. His alternative, offered tentatively: tell the user the window holds repeats and point them to sequence alignments of the haplotypes.
  - Paler secondary ribbons, and a paler class of any kind. A secondary is a mix of inversions, further copies and flanks; a class by "walked more than once" changes with the window; pale reads as a weaker match.
  - Legend swatches at the ribbons' 30% opacity. The owner: "the darker red and blue is fine here".
  - Joining a lane's several pieces once across pieces. It left 22% of DEFB's joined bases with no ribbon.
  - A low cap on anchors per node. Forced on at AMY1 it changes the partner of 94,866 of 169,242 bases.

## Heads

- **Plugin main b9c2eb85**, pushed, CI green with e2e, unreleased:
  - a display that says it reads lanes against the reference gets lanes placed from the walk file under `neighbours` too;
  - a lane pair's records are runs of a chain (`runsOf` in `sharedNodePairs.ts`): a run ends at a 10 kb gap and at a gap wider than the shared bases on either side of it, and a run under 100 bp is left out;
  - `pairing` is gone from the records;
  - JBrowse releases before the `readsLanesAgainstAnchor` statement keep whole chains (`records: 'chains'`).
- **Plugin branch `synteny-rebase`** (f164614c, `.claude/worktrees/synteny-rebase`): the default change, one commit on main, with the adapter's 164 tests passing, held until the bundle is released.
- **jbrowse-components local main 64e84867e0:** chips off, four commits, fast-forwarded on 6 December. Its three touched test files pass (42 tests) and the post-merge hook left no `main-red`. Not pushed: local main is 26 commits ahead of origin and the owner pushes it.
- **jb2hubs branch `lanes-track-title`** (8e4fedfce40d, `.claude/worktrees/lanes-track-title`): the track titled "HPRC release 2 haplotypes, read from the haplotype walk files". Held, because the tutorials name the track by its title (below).

## Next, in order

- **A notice in place of the band**, on branches `repeat-notice` in both repos, unpushed. The owner agreed to one line beside the key with no figure: "Some repeated sequence here has no ribbon. A ribbon joins one copy; to match copy to copy, align the haplotype sequences." It shows when a shown row pair has 1 kb or more of repeated sequence without a ribbon; DEFB and FLNA show none. Built (plugin e2908f97, jbrowse-components e547e8793c): the line on screen and in the SVG export, a `withoutRibbon` record per lane pair so a pair with no ribbon still states its figure, and a paragraph in `website/docs/user_guides/multiway_synteny_display.md` that a ribbon joins sequence on the same graph node. Touched test files pass on lambda; the jbrowse-components typecheck has not run, and no unit test covers the SVG line. Not landed: it is a visible change the owner has seen as a prototype only. Pictures are on https://claude.ai/artifact/AnajX6Q7dybzaLmuC4PYR8 and in `~/src/walks8-evidence/repeat-notice-20261206/`.
  - The band prototype it replaces: pictures in `~/src/walks8-evidence/band-proto-20261206/` and on https://claude.ai/artifact/AnajX6Q7dybzaLmuC4PYR8, code on unpushed branches `band-proto` (plugin c7ac979b, jbrowse-components e4f113e847). AMY1 filled with overlapping fans, DEFB turned gold over a stretch each row shows once, and bands changed on a pan.
  - LPA is not covered by the count: every node there is walked once, and the graph chose which KIV-2 copy shares a node. For LPA the fix is wording, that a ribbon joins sequence on the same graph node.
- **The anchor budget** (`anchor-cap`), plugin. Sum query passes times target passes per node before building anchors in `anchorsOf`; over about a million, the nodes with the largest product pair their passes in order from each end. A prototype is `lambda:~/src/ggv-main-4859/tr2-contract/capped.ts` (3,000 against 2,500 loops: the same record in 6 ms). The hosted maximum is 62,515 anchors, so no hosted record changes. The test needs a pair whose record differs once passes pair in order, or a count of anchors the aligner reports.
- **Release the bundle together**, with or without the notice as the owner picks:
  - jbrowse-components with chips off. Add a display test for array records under `neighbours` first: read from the code, `legend.ts:140` can list "Repeat, copies not paired" and `laneHeader.ts:180` can say "no single ribbon is drawn" for a lane whose ribbons are pair ribbons, and `structureOrder.ts:81` skips array records. Figures to reshoot: `pangenome/hprc_igl_deletion_lanes`, `pangenome/hprc_inversion`, `pangenome/worm_sup35_lanes`.
  - jb2hubs: land `lanes-track-title` and upload the config. In the same step change the tutorials that name the track (`website/docs/tutorials/pangenome_hprc.md:300`, `pangenome_hprc_repeats.md:406`, and the config excerpt at `pangenome_hprc_haplotypes.md:174`) and regenerate `website/scripts/figure-track-names.json` and `website/src/lib/spec-recipe/hostedConfigs.generated.ts` in jbrowse-components.
  - Plugin: land `synteny-rebase` and release.
  - Before the release, run the plugin's e2e and gates, and shoot the lanes the hosted pages launch (`haplotypeLanesForRegion` in jb2hubs). Every picture so far uses the demo or tutorial lanes.
- **Later, each with its own picture:** one bp scale across rows, which retires the "squeezed" tags and answers `lane-length`; gene names per row.

## Inexact today, and known

- **Tandem arrays.** Every joined base is the same base in both assemblies: 3,573,423 of 3,573,423 across AMY1, C4, FLNA, KIR, LPA and RHD, read from the assembly sequences (`identity.py`; a one-base shift drops it to about 30%). So a ribbon never joins unlike sequence, and what differs from minimap2 is which copy. Its primary joins a different copy for a quarter of the bases at LPA and over half at AMY1. At LPA every disagreement is a whole number of 5.55 kb KIV-2 units away. No published AMY1, LPA or HPRC figure found draws ribbons from copy to copy.
- **Bases minimap2 reports no alignment for at our place** (1 to 4% at AMY1, LPA, C4 and KIR) are the same copy choice, on copies past the secondaries minimap2 prints by default: 5.5 kb away at LPA, 26.4 kb at C4, 23.7 kb at AMY1, 14.8 kb and up at KIR (`why.py`). All are identical base for base.
- **The plan's key line** "no ribbon means no shared node" is false while extra copies have no ribbon.
- **"Squeezed N×" tags** state the drawing scale and read as a length ratio. The figure is the lane's axis span over the window's, gaps included (`scaleOf` in `laneHeader.ts`), so HG00133#2 at AMY1, half of hg38's length, is tagged 1.5× and its bases are drawn 1.5× smaller. Taking the tag out would leave a scale difference unstated; one bp scale across rows is what retires it.
- **Equal chains** are settled by storage order: reading HG00133#1 on HG00128#1 from the other end changes the partner of 15,649 of 143,508 joined bases.
- **A ribbon ends where the read ends** while the row draws on, so rows with the same genes and no ribbon look unshared (DEFB, right of 7,917 kb): `agent-docs/todo/neighbour-ribbons-end-where-the-read-ends.md`. Open, and to settle before the default change ships; a fix is prototyped on branches `row-ends-with-read` (plugin 9c7cc7bf, jbrowse-components d9fc7bf90f), stacked on `repeat-notice`, and waits on the owner seeing it.
- **Gene names** disagree across lanes at AMY1: a ribbon joins one lane's "AMYP1" to the next lane's "AMY2A".

## How to rerun things

All on lambda; start commands with `source ~/.zshenv`.

- **Captures:** `~/src/ggv-main-4859/tr2/shoot.mjs` (`LOCUS`, `LOC`, `HAPS`, `SORT`, `MODE`, `NAME`, `OUT`, `PLUGIN_DIST`, `APP`, `DISPLAY_EXTRA`). It loads the hosted config and answers the plugin's hosted bundle from `PLUGIN_DIST`. `run-v2.sh` beside it is a worked example; it waits on the capture jobs by pid, because a bare `wait` also waits on the web server.
- **Builds:** `~/src/ggv-proto` is plugin main's tree as a diff on 4859a252, built. `~/src/jbc-chips-off/products/jbrowse-web/build` is jbrowse-components dfd4a77b3b with chips off, served with `python3 -m http.server`.
- **Main against a change, on 48 haplotypes:** `~/src/ggv-proto/v2/check3.mts` (sparse records, bases joined twice, bases no longer drawn, time).
- **The audits:** `~/src/ggv-main-4859/tr2-audit/` and `~/src/ggv-proto/audit2/` (base-for-base truth, secondaries, window shifts).
- **minimap2:** `~/src/ggv-proto/mm2/` holds `records.mts`, `fetch-align.sh` (sequence by `samtools faidx` from the HPRC release 2 assemblies, then minimap2 2.28) and `compare2.py`, `why.py` (each stretch with no agreeing alignment and its distance from the nearest one) and `identity.py` (the assemblies' bases compared at every joined position). The three need numpy; lambda has none, so copy `records.json`, `paf2/` and `fa/` to a machine that does.
- **jbrowse-components on lambda:** jest runs (`JEST_SCOPE=local pnpm jest <file>`); the repository's typecheck does not start there, because `tsrs` needs a newer glibc.

The three lambda directories are removable once the default change ships.

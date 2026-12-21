---
name: coarse-tier-rebuild
description: 12-21 - the eight anchored fold10000 tiers are uploaded but not switched on; core 33.6.1 and plugin 13.16.0 must be out first; the review of the whole coarse tier concept is under way, with a tier built from walk events as its prototype.
metadata:
  repo: gfa-to-tabix, bandage-core, jbrowse-plugin-graphgenomeviewer, jb2hubs
---

# Coarse tier rebuild and whole-chromosome views (12-21)

## Found

- Seven hosted tiers (mouse, rice, bovine, tomato, fly, arabidopsis, dog)
  were built `--layout contig`; cut through reader 14.4.0 they draw alleles
  meeting the reference outside the view, floating pieces, and miss alleles
  over the key's size. HPRC's is anchored and clean. Audit:
  `ada:~/claude-scratch/coarse-review-1221-audit/`
- Large inversions in the mouse tier stay missing after the rebuild: the rGFA
  has no breakpoint links for them, only walks (`mouse-inversions-coarse-tier.md`)
- Anchored tiers built with main pass the tier check in every window
  (mouse 0/2,016, rice 0/273, dog 0/1,713):
  `ada:~/claude-scratch/fbp-review-a/`
- Whole chromosomes draw as a plain line: core's `smallSitePx` collapse
  (37.7 px, 9.2 Mb at chr1) hides every site, not the tier. Baseline beside
  PangyPlot: `ada:~/claude-scratch/overview-baseline-1221/` (harness reruns on
  candidate tiers: `run-candidate.sh`). Anchored tiers alone paint fewer
  whole-chromosome sites (tomato chr1 20 to 0), so they ship with the drawing
- PangyPlot (`~/src/vendor/pangyplot`, run on ada:
  `ada:~/claude-scratch/coarse-pangyplot-1221/`): shows none of chr8:39.37,
  chr15:23.18 or MUC12 at chromosome fit; its bubble "Length" sums alleles.
  Taken from it: size a site by its whole bubble

## Decided

- **Filing by points (branch `file-by-points`) dropped.** Reviews
  `ada:~/claude-scratch/fbp-review-{a,b,c}/`: the reader already filters far
  alleles; point filing loses the backbone link at a cut edge (HPRC chr7 13
  of 569 windows unjoined, 0 on main) and grows the .tbi 10-48%
- **`build` keeps contig for a plain GFA.** See
  `../todo/build-layout-by-reference-link-depth.md`
- Hosted tiers: rebuild all eight `fold --below 10000 --layout anchored`
  with main, upload under new names, switch `coarse.uri`, update
  jb2hubs `website/pangenome-config/hosted-files.tsv` in the same commit

## In flight

- `scripts/check-tier.sh` is on main (487250e): hosted contig tiers red,
  main's anchored tiers green save fly chr3R:20-22 Mb
  (`../todo/allele-spanning-cut-drawn-detached.md`)
- bandage-core and plugin `overview-marks` (on 33.3.1 / 13.14.1, to be
  rebased onto 33.4.0): per 24 px column the largest site is kept; sites
  too small for their own size draw as rings of three size steps, deletions
  as open arches, inversions floored; the pick applies to anchored cuts only.
  Three review rounds (naive reader, critic, Fable go/no-go "go with named
  fixes": `ada:~/claude-scratch/overview-{critic-1221,critic-r2,gonogo}/`).
  Rounds 4-7 done (round 7: exons restored below 4.5 px gene spacing, ring
  labels dropped, key heading over arches, ring links follow the ring):
  `ada:~/claude-scratch/overview-impl-1221/pairs-r7/`, `r7/zoom-r7.mp4`.
  Still open: GOLGA8S nodes drawn 1-3 px smaller than live at chr15 10 Mb,
  two overlapping rings near THSD4, arch length labels touching the arch
- Mouse inversions: the coarse tier, rebuilt or not, holds none of mouse's
  large inversions (walk file only): `mouse-inversions-coarse-tier.md`.
  The rebuild neither loses nor restores them; the fix is events marks

## Release state (12-21, 22:35 UTC)

- **Core 33.6.0 is on npm but is not the version to ship:** three of its
  coarse-view rules leaked into fine cuts (sites under ~38 px drawn as
  smudges, short inversions stretched to 18 px, skips painted under nodes).
  13a7307b on core's main fixes it (`src/pickedFold.ts`, `isPicked`);
  33.6.1 is being released from ada
  (`~/claude-scratch/release-1316-figs/core-release`, log beside it)
- **Plugin branch `release-1316`** (310e76c0, pushed; worktree
  `.claude/worktrees/release-1316`): the Add track tests on rc.2's one-page
  form, a gate that no longer draws the live plugin when a candidate file is
  missing, and `legend.counts: false` honoured. On ada with the fixed core:
  1,679 unit and 51 end-to-end tests pass, 6 skipped as in CI. Left: bump
  core to ^33.6.1, fast-forward main (`git push --no-verify origin
  release-1316:main`), Push and Gates green, release 13.16.0, `pnpm dep` in
  ~/src/jbrowse-plugin-list, compare the hosted esm.js with npm's
- **Figures looked at:** against 13.15.0 on rc.2, 23 of 28 are identical and
  force_kiv2_*, force_mhc and force_founders differ in the key's off-path
  swatch only. The "18 redrawn" came from a stale `img/`
- **pane-fit at chr7-102451348** went red once in Gates and passed alone on
  ada; rerun it before believing it
- **jb2hubs** worktree `anchored-coarse-tiers`: e3187874b9aa, one commit on
  origin/main, not pushed. After 13.16.0 is live: push, `upload.sh`, commit
  its stamps, check the eight live config.json, run check-tier.sh, take live
  pairs for the owner page. Not before: 13.15.0 draws the anchored tiers as a
  plain line
- **panbandage `core-next`** 8e3669ec, CI green: bump to ^33.6.1, merge into
  its main, then delete `core-next` there and in the plugin repo
- **The owner's local plugin `main`** holds 383ebee3 and ca3f5f90, not on
  origin. ca3f5f90 is superseded: core renamed its setting to
  `strip.collapsed`, which plugin main already reads. The cleanup session is
  asking the owner about both; leave them
- **Waiting on our versions:** the short-range key session (also on both
  `core-next` branches being gone, and on our claims gate being finished),
  the lane-strip session, the cleanup session
- **jb2hubs site build:** broken by mangled files in
  `~/src/jb2hubs/node_modules`. Fix: delete both node_modules and reinstall
  with the frozen lockfile. Asked the owner 12-21, no answer yet
- **Owner page:** https://claude.ai/artifact/Pg1sE5wd4VwRwnJb1iQ4UM. Its
  two coarse-tier calls were approved 12-21; the inverted-row format call
  is open, and may not be needed (below)
- **Small, open:** two rings overlap near THSD4 (chr15); deletion length
  labels touch their arch; some inverted sites draw as small unkeyed dots;
  the inversion glyph is a short grey dash on wide views

## Concept review, in progress (12-21)

Brief, reviewers' folders and a prototype:
`ada:~/claude-scratch/coarse-concept-1221/`.

- **A first-time reader** misreads position first: the ruler spans the full
  width, the drawing stops at the key column. Whole chr1's marks stand a
  median 155 px from their coordinate; `legend.placement: corner` cuts that
  to 12 px. It departs from the owner's key column, so it is their call
- **The purpose review** says build wide views from the walks, not by folding
  the graph. A prototype does that with no reader, format or drawing change:
  `events-tier/ev2gfa2.py` writes the events rows as an rGFA and
  `gfa-to-tabix` indexes it. The picture keeps its form and gains large
  inversions (8p23.1, the fly's 3R). Of 185 VCF sites of 50 kb or more it
  draws 78 against 71 and holds 157 against 145. Taken unfiltered it drew
  tangles and false mouse inversions, so its rows need a rule
- **What that would mean for the inverted rows:** the audited inversions of
  `mouse-inversions-coarse-tier.md` could go into such a tier as links, with
  no new row kind. Not decided
- **The review of layers, checks and cost** (`machinery/`) says simplify: 31
  draw-or-drop rules, of which "largest per 24 px column" supplies all but
  about 280 of 5,161 marks; three exceptions (re-read, live, smudge) change
  138, 6 and 3; 37 of 42 drawn inversions keep one of their two breakpoint
  links; the walk-event overlay draws nothing on whole HPRC chromosomes. No
  check compares a tier with its source: `check-tier.sh` passes 9 of 11
  planted faults, a tier with every change missing among them. A real pggb
  chromosome has no layout after 600 s
- **Still out:** a check of the prototype's marks against published callsets
  (`truth/`)

## Owed first: a comprehensive review of the whole coarse tier concept

The owner asks that whoever picks this up starts with a review of the
coarse tier as a concept, not only its open defects. It grew by patches:
a fold under 10 kb, anchored filing, a 37.7 px collapse, rings and arches
drawn larger than scale, walk-event marks from a second file, and (planned)
`inverted` rows from a third. Judge it whole, with fresh independent
reviewers and no anchoring on this file's conclusions:

- **Purpose:** what a reader needs from a whole-chromosome view of a
  pangenome, and whether a folded graph tier is the right source for it at
  all, against the walk file, the events file or a summary built for the
  purpose. Compare PangyPlot (`~/src/vendor/pangyplot`) and other tools
- **Truth:** what the tier can and cannot claim. Sites it folds away, sites
  only walks hold (HPRC chr8:39.37 Mb's 155 kb deletion, every large mouse
  inversion), the key's "Not every change is drawn at this zoom", and
  whether a first-time reader can tell what is missing
- **Layers:** tier marks, rings and arches, walk-event marks and inverted
  rows. Is any change drawn twice or by two rules? Could one source and one
  rule replace them?
- **Build:** contig against anchored layout and choosing by reference-link
  depth (`../todo/build-layout-by-reference-link-depth.md`), the fold
  threshold, pggb graphs (chrY), and building HPRC's tier from the
  base-level graph (`../ideas/waiting-on-a-number/hprc-tier-from-base-level-graph.md`)
- **Checks:** whether check-tier.sh, the file check, the dropped-site check
  and the claims sweep fail when the picture is false, with planted faults
- **Cost:** draw time and bytes per whole-chromosome view on all eight
  pangenomes

Deliver one recommendation (keep, simplify or replace), the evidence for
it, and BEFORE/AFTER pairs for the owner wherever a picture would change.
Format changes follow the usual rule: an alarm, three fresh reviews, the
owner's go-ahead.

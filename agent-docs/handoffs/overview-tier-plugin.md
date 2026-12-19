---
name: overview-tier-plugin
description: Live state of the overview tier from core renderer to JBrowse release: branches, pictures, reviews done, what is left before the owner's BEFORE/AFTER and the releases.
metadata:
  repo: bandage-core, jbrowse-plugin-graphgenomeviewer, jb2hubs
---

# Overview tier: core and plugin, 2026-12-18

Plan and rulings: `ideas/waiting-on-a-call/walk-file-overview-tier.md`.

- **bandage-core** branch `overview-tier`, worktree
  `.claude/worktrees/overview-tier`, not pushed. Standalone pictures
  `ada:~/work/overview-fixes-1218/png/`
- **Plugin** branch `overview` in jbrowse-plugin-graphgenomeviewer, worktree
  `.claude/worktrees/overview`, not pushed; builds only with core linked
  (ada `~/work/plugin-overview-1218/`, `DEVELOPING.md`). Rename to
  `core-next` when pushing so core's CI builds it
- **Review material** `ada:~/work/plugin-overview-1218/review/`
  (before-/after- stills, `panzoom.mp4`), made by the plugin's
  `scripts/overview-shots.mjs`
- **Reviews done:** core renders (critic + two naive readers, fixed); JBrowse
  pictures (naive reader + critic), fixed: dim while stale, white canvas,
  top title "not to scale with the ruler", force load in the track menu,
  named read errors, singular captions
- **Open:** the 44–47 Mb cut at 17q21.31 draws no inversion and keys "1 to
  9 haplotypes" while the overview shows "inversion, 42 hap."; cause and fix
  in `todo/cut-flattens-split-inversion.md`; graph-fold fix and key line
  being built (`ada:~/work/cut-17q21-fix-1218/`)
- **Fable go/no-go: go.** Release gates it set: plugin CI green on the
  published core (not the linked build); after hosting, retake one still
  against the hosted URL (ranges, CORS, pairing hash) before jb2hubs
  deploys; jb2hubs loads 13.5.0 in the same deploy that sets
  `eventsLocation`; whatever regenerates the hosted walk file rebuilds the
  events file
- **Owner's page:** https://claude.ai/artifact/QN3qmEz8CDkXqjZVPYFgoa (files in
  the session scratchpad `page/`); one call open: ship unaligned (my pick)
  or align to the ruler first
- **Cut fault branches, not for release alone:** graph-fold
  `reversed-record-inversion` d247609 (event found, picture unchanged),
  bandage-core `key-chosen-haplotypes` 39306182, plugin
  `chosen-haplotypes` 0013679a ("8 chosen haplotypes of 463 in the file").
  Fable is planning the drawing fix (own-bp node joining the records)
- **Left:** the owner's answer; then
  core minor release, plugin 13.5.0, events file hosted beside the walk
  file, jb2hubs `eventsLocation`, `behind.tsv`; graph-walks `docs/api.md`
  gains a line on `getHeader().holes`
- Ruler alignment deferred: `todo/overview-ruler-aligned.md`

## State at 12-18 evening

- **Layout:** ruler only. Core `overview-ruler` (a0d6491f, af70a3d9,
  07f38ac2, plus the "IO" fix in flight) on `overview-tier`; force path
  removed. Plugin `overview` 60036f1a lays it on the view's ruler and
  redraws per pan frame
- **Cut fix:** graph-fold `length-only-junctions` (5b4287f, 431b03a); core
  `elsewhere-join` (a29d68d1, 4d0073ef) on `key-chosen-haplotypes`; plugin
  `elsewhere-join` 05d1f398 (turn row in the key)
- **Combined review build** (throwaway, ada only):
  `ada:~/work/overview-ruler-1218/review-build/`, material in `review2/`
- **Owner's page** updated with both BEFORE/AFTERs and a release call
- **Release order once approved:** graph-fold patch; core merges
  `overview-tier`+`overview-ruler` and `elsewhere-join`, bumps graph-fold,
  minor release (plugin branch pushed as `core-next` for core's CI); plugin
  merges `overview` and `elsewhere-join`, bumps core, 13.5.0; host events
  file; retake one still against the hosted URL; jb2hubs config + 13.5.0 in
  one deploy; `behind.tsv`; graph-walks api.md holes line

## Final reviews, 12-18 evening

- **Fable go/no-go: go once the owner ticks.** Order changes: graph-fold is
  a minor (431b03a is a feat), 4.3.0; core raises its floor to ^4.3.0 and
  adds it to `minimumReleaseAgeExclude`; run core's full `preversion`
  (claims gate included) on the merged branch; `core-next` is the *merged*
  plugin branch (overview + elsewhere-join, gfa-tabix ^14.3.0), deleted
  after the plugin release; step 6 one commit so revert restores 13.4.0;
  after hosting, retake chr17:44–47 Mb from published packages and
  spot-check 8p23.1 and 1q21 cuts for a turn without an events row; fix
  jb2hubs `checkPangenomeGraphs` (SRGAP2) before its deploy; make the walk
  file's rebuild also rebuild the events file
- **Critic: fix the page first.** Arrowhead into the 167 kb node from both
  ends (checking); "8 chosen haplotypes" over "1 to 9 haplotypes" (9
  counts GRCh38) → "GRCh38 and 8 chosen haplotypes of 463 in the file";
  retake the shots taken before 014216f8; page: narrow the lede, explain
  the HG00099/HG00133 233 kb pair, "four joins checked", lost thickness
  row wherever a hollow node draws, deletions 5b4287f now hides, declined
  asks in one line

## Final tips, 12-18 night (session stopped on a usage limit)

- **Simplified per owner** ("solve problems for readers"): overview title
  only, no caption; key = position, sequence not in the reference,
  skipped, inversion (eye), 3 widths; one capsule per column; only
  labelled inversions draw, one eye each, narrow ones label-only. Cut:
  no pills; clipped gap crossed by a turn link; turn arcs bow by chord
  (`turnRise`); "inversion, N of M hap." on graph-fold-reported inversions
- **Tips:** core `overview-ruler` 2c8f5bf5; core `elsewhere-join` 6fc8a1ed
  (has key line ae3b3747); plugin `overview` 7d949878, `elsewhere-join`
  96b433fc; graph-fold `length-only-junctions` 431b03a. Combined build and
  final material `ada:~/work/overview-ruler-1218/final/`; owner's page
  updated
- **Left:** a last strict first-time-reader check of `final/`; the owner's
  release call; then the release order above with the go/no-go's changes.
  Known: the 5 Mb handover jumps (cut not on the ruler, black eye to grey);
  chr1 454 ring reads as a blob; chr8 eye lopsided; jargon todo
  `todo/graph-track-controls-jargon.md`

## Review of the final tips, 12-18 late

- **First-time-reader check of `final/` run:** worst reads were the chr8
  eye (lopsided, a count range) and the chr1 blob; nothing new and false.
  Code review of the six late core commits found two faults, fixed below
- **Core `eye-open` 92b80b7b** (on `overview-ruler`): an inversion narrower
  than twice the line and the eye's stroke together is its label alone; the
  chr1 454 hap. blob is gone. The old test pinned the blob as "a ring"
- **Core `inversion-label-true` b8c0448a** (on `elsewhere-join`): a link is
  an inversion's turn only at the stretch's own edge, and the eye's count
  is of the haplotypes walking the drawn link. Before, an overlapping
  inversion's turns took the first inversion's name and count. No new test
  holds the overlapping case; one is owed before release
- **Not fixed:** the overview eye takes its most common turn in and most
  common turn out, which can come from different haplotypes (chr8: in at
  7.6→12.2 Mb, out at 8.0→12.3 Mb). "N of M hap." counts in M every shown
  haplotype with a walk in the window, spanning the inversion or not
- **Release merges take these two branches** in place of `overview-ruler`
  and `elsewhere-join`. Plugin `main` has moved (key column, bd2189bb, 3
  commits not pushed, another session's): rebase the plugin branches first
- **Build and material:** `ada:~/work/eye-open-1218/` (`build/`, `final/`);
  core lint, format, typecheck green there; its one failing test,
  `index.test.ts`, is the build's linked graph-fold. Owner's page updated;
  the release call is still open

## Release attempt, 12-18 night: stopped at core's claims gate

- **Out:** graph-fold 4.3.0 (main 73cecd0, on npm)
- **Stopped:** core's `preversion` on `overview-release` (the two review
  branches merged, graph-fold ^4.3.0, 6b15df5e); lint, format, typecheck,
  tests, build, smoke green; claims gate red on one row,
  `todo/joined-gap-drops-a-walker.md`. Core's local main was put back to
  origin; the merge is on `overview-release`, not pushed
- **Overlapping-inversion test** written (cd361161), fails on the old code
- **Plugin:** local branch `core-next` (origin/main + `overview` +
  `elsewhere-join`), not pushed: its pre-push hook typechecks, which needs
  the new core. Plugin local main still holds another session's three
  unpushed commits; the owner has not said whether to include them
- **Next:** fix the dropped walker, rerun core's `pnpm version minor` from
  main fast-forwarded to `overview-release` (run `pnpm install` in the main
  checkout first, or tests run on the old graph-fold), then the plugin

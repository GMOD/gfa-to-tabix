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

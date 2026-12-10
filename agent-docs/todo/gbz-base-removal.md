---
name: gbz-base-removal
description: gbz-base is still in bandage-core (gbzCut, gbzJoin, gbzWindow and the @gmod/gbz-base dependency) and the plugin (GbzBaseSyntenyAdapter and its launch and track wiring) as of 2026-12-09; the owner decided its removal on 2026-11-18. A 70-file attempt from 2026-11 sits uncommitted on ada.
metadata:
  repo: bandage-core, jbrowse-plugin-graphgenomeviewer
---

# Remove gbz-base

Decided 2026-11-18 and repeated 2026-11-20 (memory `no-gbz-base`). On
2026-12-09, `git grep gbz-base origin/main` finds it in 18 files of
bandage-core and 13 of the plugin.

- bandage-core: `gbzCut.ts`, `gbzJoin.ts`, `gbzWindow.ts`, their tests and
  the `@gmod/gbz-base` dependency. A major release, gated on the plugin,
  panbandage and ggbandage.
- The plugin: `GbzBaseSyntenyAdapter`, its config and wiring in
  `GraphAddTrackWorkflow`, `GraphTrack`, `launchFromGraph/syntenyTracks.ts`
  and their tests, and the dependency. Leave the store's old versioned
  builds in place. The npm description's gbz-base wording goes with it
  (`train-one-release-leftovers.md`).
- The walk-lanes path no longer takes the aligner from gbz-base (plugin
  4859a252); check nothing else in the walk path imports it.
- panbandage's reading of gbz-base databases, if any is left.
- Then this repo's docs: `../ideas/waiting-on-someone-else/gbz-base-docs.md`.
- A starting point, not something to land: the ada session's uncommitted
  removal, `ada:~/work/handoff-1121/plugin-nogbz`, branch `drop-gbz-base`.
- The memory notes that the plugin adapter's removal waited on the paper's
  gbz table; the paper since says only that gbz-base was tested. Confirm
  with the owner only if the paper still cites the adapter.

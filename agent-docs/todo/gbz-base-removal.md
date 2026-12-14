---
name: gbz-base-removal
description: gbz-base is still in bandage-core (gbzCut, gbzJoin, gbzWindow and the @gmod/gbz-base dependency) and the plugin (GbzBaseSyntenyAdapter and its launch and track wiring) and panbandage (src/gbz.ts) as of 2026-12-10; the owner decided its removal on 2026-11-18. A 70-file attempt from 2026-11 sits uncommitted on ada.
metadata:
  repo: bandage-core, jbrowse-plugin-graphgenomeviewer
---

# Remove gbz-base

Decided 2026-11-18 and repeated 2026-11-20 (memory `no-gbz-base`). On
2026-12-10, `git grep -il 'gbz-base\|GbzBase' origin/main` finds 30 files in
bandage-core, 59 in the plugin (docs and agent-docs among them) and 25 in
panbandage; the plugin and bandage-core still depend on `@gmod/gbz-base`.

- bandage-core: `gbzCut.ts`, `gbzJoin.ts`, `gbzWindow.ts`, their tests and
  the `@gmod/gbz-base` dependency. A major release, gated on the plugin,
  panbandage and ggbandage.
- The plugin: `GbzBaseSyntenyAdapter`, its config and wiring in
  `GraphAddTrackWorkflow`, `GraphTrack`, `launchFromGraph/syntenyTracks.ts`
  and their tests, and the dependency. Leave the store's old versioned
  builds in place.
- The walk-lanes path no longer takes the aligner from gbz-base (plugin
  4859a252); check nothing else in the walk path imports it.
- panbandage's reading of gbz-base databases: `src/gbz.ts`, its dialogs and query wiring, and the `.gbz.db` e2e fixtures.
- Then this repo's docs: `docs/comparison.md`'s "Read by" row and any README line
  that says a viewer reads gbz-base. The plugin's `GbzBaseSyntenyAdapter`
  stays while the paper's supplementary gbz table cites it.
- A starting point, not something to land: the ada session's uncommitted
  removal, `ada:~/work/handoff-1121/plugin-nogbz`, branch `drop-gbz-base`.
- The memory notes that the plugin adapter's removal waited on the paper's
  gbz table; the paper since says only that gbz-base was tested. Confirm
  with the owner only if the paper still cites the adapter.

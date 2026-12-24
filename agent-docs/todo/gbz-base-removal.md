---
name: gbz-base-removal
description: gbz-base is still in bandage-core (gbzCut, gbzJoin, gbzWindow and the @gmod/gbz-base dependency) and the plugin (GbzBaseSyntenyAdapter and its launch and track wiring) and panbandage (src/gbz.ts) as of 2026-12-24; the owner decided its removal on 2026-11-18. A 70-file attempt from 2026-11 sits uncommitted on ada.
metadata:
  repo: bandage-core, jbrowse-plugin-graphgenomeviewer
---

# Remove gbz-base

Not in bandage-core 40.0.0, released 2026-12-24 with the code still in. Since it
needs a major of core and all three apps moved together, give it a
release of its own.

Decided 2026-11-18 and repeated 2026-11-20 (memory `no-gbz-base`). On
2026-12-24, `git grep -il 'gbz-base\|GbzBase'` finds 31 files in bandage-core
beside its changelog, 60 in the plugin (docs and agent-docs among them), 25 in
panbandage and 1 in ggbandage; the plugin and bandage-core still depend on `@gmod/gbz-base`.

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
  that says a viewer reads gbz-base.
- A starting point, not something to land: the ada session's uncommitted
  removal, `ada:~/work/handoff-1121/plugin-nogbz`, branch `drop-gbz-base`.
- The paper no longer holds this up: on 2026-12-24 `paper.tex` named
  `@gmod/gbz-base` once, inside a `\cut{}`, and the plugin's adapter nowhere.

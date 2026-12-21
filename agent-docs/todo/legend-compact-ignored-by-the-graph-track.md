---
name: legend-compact-ignored-by-the-graph-track
description:
  The plugin's docs/config.md lists legend.compact, but nothing passes it to the key, so setting it changes nothing; seen in the code on 12-21 while fixing legend.counts.
metadata:
  repo: jbrowse-plugin-graphgenomeviewer
---

# `legend.compact` does nothing on a graph track

`docs/config.md` says it "lays the key in two lines where it can", and the
spec parses it, but `src/GraphGenomeView/model.ts` passes only
`legend.counts` to `graphKey` (since 310e76c0). First move: find whether any
hosted config sets it. If none does, take the setting out of the schema and
the docs rather than wire it up.

---
name: fold-threshold-unstated
description: The plugin's graph view and panbandage fold differences under a threshold that grows with the span drawn, and say nothing of it by default, so the same place draws differently at another zoom with no word why. jb2hubs already says it under its graph. Fix in bandage-core, shown by both hosts outside the key.
metadata:
  repo: bandage-core
---

# The fold threshold is unstated in the plugin and panbandage

The zoom-invariance gate (`docs/walks-container/checks/claims-sweep/zoom.mjs`,
`foldScope`) reads every window at its own width, half, double and shifted.
Each read of the plugin's two fold routes and panbandage's folds under
`autoFoldBp` (bandage-core `src/graphTransform.ts:28-37`: 10 px over the
drawing's width), and no text in the drawing names that threshold.

- The key states it only in the length-tick row (`siteGroupTickKey`,
  `src/threadKey.ts:28`), and length ticks are off by default.
- `figureData.ts:1135-1141` writes no `notDrawn` sentence for a thread-folded
  graph (`graph.threadFold ? '' : tooSmallText(...)`), so a host has nothing
  to show outside the key.
- The marks are true of the fold, but a 300 bp insertion drawn at 20 kb and
  gone at 40 kb has no word to say why.
- jb2hubs says it under its graph, in the figure caption rather than the key:
  "Differences under 1 kb are left out." (`pangenomeProse.ts` `foldCaption`,
  jb2hubs 793e0c68). The gate's `nocaption` plant shows the check fails there
  when the caption is removed.

## Proposed fix

- bandage-core: give thread-folded graphs a `notDrawn` sentence from
  `threadFold.belowBp`, in the same words as jb2hubs' caption, built by one
  exported function that every host calls.
- plugin and panbandage: show it under the graph, outside the key, as jb2hubs
  does (the owner wants no grey note rows in the key).
- This is a visible change: it needs BEFORE/AFTER pictures before release.
- When it lands, delete the `drawing:fold-scope` row of
  `claims-sweep/expected-red.tsv`; the sweep then holds every route to it.

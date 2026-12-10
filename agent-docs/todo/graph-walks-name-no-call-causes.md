---
name: graph-walks-name-no-call-causes
description: gfa-tabix should name each no-call's cause (a stretch covered twice, two paths, a change past the edge) so the plugin's forms track and jb2hubs can say which, replacing the interim notice that a haplotype's walks "could not be placed".
metadata:
  repo: graph-walks
---

# Name each no-call's cause

- `StructuralForms.unplaced` mixes four causes: no path across the window,
  two overlapping paths, a change running past the window's edge, and
  covering none of the places the forms differ; only `pastEdge` is named
- A minor release could name the others: `twice` for the stretches
  `coveredOnce` drops in walkDepartures.ts, `twoPaths` beside `pastEdge` in
  `StructuralForms`
- Then the plugin's forms notice (formRows.ts `formWarnings`, now "N
  haplotypes are in no row: their walks across the pinned window could not be
  placed") and jb2hubs' "not aligned" (pangenomePanels.ts STATE_WORDS, see
  `jb2hubs-haplotypes-left-out-of-rows.md`) can say which cause

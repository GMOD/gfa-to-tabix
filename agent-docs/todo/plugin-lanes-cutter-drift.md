---
name: plugin-lanes-cutter-drift
description: The plugin keeps its own copy of clipFeatureToRegion, which has drifted from the host's. The host's now lives in @jbrowse/synteny-core, so once a release carries it the plugin imports that and deletes its two copies.
metadata:
  repo: jbrowse-plugin-graphgenomeviewer
---

# The plugin's piece cutter, after the host re-cuts

Found 2026-11-24 by a Fable investigation of the false "deletion" and "insertion" lane labels; the host-side fix rides on jbrowse-components branch `lanes-truth-l1-l5`.

## What the code holds

- **Cutter copy.** `ComparativeAdapterBase.ts:66` calls the plugin's own `clipFeatureToRegion.ts:92`, which calls `splitSyntenyFeatureAtGaps` from the bundled `@jbrowse/synteny-core` 5.0.0-beta.20. That splitter folds every indel under the gap threshold into the neighbouring piece, so a replacement reaches the lanes as a piece with an unaligned tail and a lane gap of 0.
- **No window-spanning gap piece.** The host's copy has one; the plugin's does not.

## To do

- When a JBrowse release after 5.0.0-rc.3 is out, bump the `@jbrowse/*` pins, import `clipFeatureToRegion` and `SyntenyFeature` from `@jbrowse/synteny-core` (jbrowse-components f4d4a75c4c), and delete `src/synteny/clipFeatureToRegion.ts` and `SyntenyFeature.ts`. The plugin's clip tests passed against the shared version on 2026-12-29; its adapter suites and lane pictures have not been run on it.
- Look at the lanes after the switch: a window inside a deletion then yields a `spansWindow` piece, and a run pairing no base in the window is dropped.
- Cutting in the display's RPC instead was ruled out: the star adapter mixes gene children, kept whole, with alignment children, so the adapter decides what is cut.

## Also open from the same investigation

- **Clamped anchor side.** `layoutMultiWay.ts:601-604` starts the anchor side past what earlier pieces reached, so `anchorBp` can be 0 while the raw anchor gap is positive, giving "insertion". The comment at 558-562 says this is meant for copies; nobody has counted how often it fires or whether it is ever false.
- **Pairwise synteny view words.** It names CIGAR ops "insertion" and "deletion" per op (`tables.ts:133-134`, `colorLegend.ts:155-158`), so an adjacent I and D, one replacement, reads as two events.

---
name: length-key-line-without-a-length
description: bandage-core's key says "length: sequence off <reference>" whenever lengths are on and some off-reference node exists, even when label placement drew no length; ggbandage's kiv2_walks, kiv2_overlay and syng_rhd show the line with no length on the figure.
metadata:
  repo: bandage-core
---

# A length key line with no length drawn

- Seen on 30 November redrawing ggbandage's gallery on the 17.0.0 bundle
  (`scripts/gallery.R` on the laptop): kiv2_walks keys "length: sequence off
  GRCh38 chr6" and syng_rhd "length: sequence off grch38 chr1", and neither
  figure writes a length anywhere. Before and after shots:
  `~/src/walks8-evidence/sessions-20261130/ggbandage-gallery-17/`.
- Cause: `graphKey` (`src/graphKey.ts`, the `length-label` entry) keys the
  line from `o.lengthLabels` plus "some drawn node is off the backbone".
  Whether a length is written is decided later or elsewhere by label
  placement (`sizeLabelCandidates` in `src/graphLabels.ts` drops a node
  drawn too short, too small in bp, off the pane or crowded out). Present since
  2b4892b (core 16.0.0).
- Callers: `src/figureData.ts` passes `lengthLabels: o.nodeLengths`, though
  `placed.sizes` is already in hand there; the plugin passes its `lengths`
  layer setting (`src/GraphGenomeView/model.ts`), so its key can say the same
  at a zoom where every length is crowded out. `src/figure.ts` passes none.
- Fix: key the line from the lengths actually placed, off-reference ones only
  (static figures from `placed.sizes`; the plugin from its placed labels for
  the frame). A planted always-true condition must turn a test red.
- The ggbandage gallery is not committed on 17.0.0 until this lands, so the
  docs do not show the false line. Its pale thickness swatches are
  `ggbandage-thickness-swatch-pale.md`.
- A visible change: BEFORE/AFTER to the owner before release.
- **Decided 30 November after one independent review** (Opus; Fable out):
  drop the key lines that only explain a label that reads on its own
  (`length-label`, `site-range`, `thread-lane`), and key the rest from drawn
  marks (`shares` from placed labels, the walks thickness scale from varying
  widths, `halo` from drawn halos, the tube map's `off` chip from drawn
  segments). A first build that reserved the length line's row in the plugin
  (to avoid a key-size and label-placement loop) left a blank row in the key
  and is replaced. Being rebuilt on `key-lengths` branches; frames go to
  `walks8-evidence/sessions-20261130/key-lines/` for the owner before release.

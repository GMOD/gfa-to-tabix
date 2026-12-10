---
name: figure-wording-rollout
description: bandage-core branch figure-wording (628f658c, 6cbf5195, 5db5e671) words figure keys so they cannot be false - "(partly in view)", open row-box ends, "skips part of {ref}", "off {ref}'s path", no gold label frames, required walkRowsKey referenceName; reviewed, shown to the owner, waiting on the host rollout and release
metadata:
  repo: bandage-core
---

# Figure wording rollout

- Branch: `~/src/bandage-core/.claude/worktrees/figure-wording`, unmerged, full
  suite and typecheck green
- Owner page: https://claude.ai/artifact/8G1zrLLSrL6sYGs53zHiWX
- Reviews: naive reader, Opus critic, Opus wording decision ("off {ref}'s
  path": the graph key's "not on {ref}", from 0f88c2ff, is false at KIV-2 and
  C4 copies)
- Hosts to update in one pass, then release: plugin (`walkRowsKey`
  referenceName at `WalkStrip.tsx`, `legendSections.ts`; `keyMotif` skip
  `nodes`; `LabelLayer.tsx` EXON_COLOR frame -> `GENE_LABEL_STYLE`; pins of
  "deletion from", "(short ones solid)", "(part shown)", "not on GRCh38 chr6";
  `model.geneNames.test.ts` needs `covered > 0`), BandageJS (`derived.ts`,
  `overlays.ts` referenceName and frame; legend, describe and links e2e pins),
  ggbandage (`test-figure.R`, `scripts/figure.mjs` offReferenceKeyText,
  vignettes, R docs), graph-walks `text.ts` offReferenceKeyText, claims gate
  (`templates.tsv`, `inventory-26.tsv`, `hubsTruth.mjs` part-shown parse and
  the covered === 0 named-alone case)
- Then redraw `~/src/ggbandagepaper` figures

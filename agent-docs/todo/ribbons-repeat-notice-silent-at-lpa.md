---
name: ribbons-repeat-notice-silent-at-lpa
description: The multi-way display's repeat notice never fires at LPA, where ribbons between haplotype rows join KIV-2 copies the graph paired, a quarter of bases on a different copy than minimap2 picks; and at C4 an extra C4B-TNXA module sits bare with no notice.
metadata:
  repo: jbrowse-components
---

# The repeat notice is silent at LPA and C4

- **What the notice counts:** 1 kb or more of repeated sequence without a ribbon on a shown row pair (`repeatNotice.ts`). At LPA every node is walked once, so nothing counts, yet the graph chose which KIV-2 copy shares a node. Every disagreement with minimap2 is a whole number of 5.55 kb units away. Bases are identical in all 3,573,423 joined positions checked, so the false reading is "this copy matches that copy", not unlike sequence.
- **C4:** HG00128's extra C4B-TNXA module, about 26 kb, has no ribbon above or below and reads as new sequence.
- **What is on screen today:** the walk-file key says "Same graph node as lane above" (jbrowse-components 93b0c44724), and the user guide says a ribbon joins sequence on the same graph node.
- **Evidence:** `~/src/walks8-evidence/hosted-lanes-20261206/` (`lpa/flip.png`, `c4/flip.png`, `verdicts.jsonl`); the minimap2 comparison scripts are in `lambda:~/src/ggv-proto/mm2/`.

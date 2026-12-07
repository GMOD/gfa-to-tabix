---
name: jb2hubs-forms-tooltip-under-a-tenth
description: The row tooltip "{n} forms whose changes differ in size or place by under a tenth" (PangenomeMap.tsx:187) is false for changes under 500 bp, since sidesAlike/placedAlike (pangenomePanels.ts:496-531) also allow 50 bp. Visible false text; reword or drop, shown before/after first.
metadata:
  repo: jb2hubs
---

# "Differ by under a tenth" is false under 500 bp

`sidesAlike` and `placedAlike` group forms whose sides differ by up to
`max(50 bp, 10%)`; the tooltip says "under a tenth". At a 60 bp change, forms
65% apart in size share a row. Found by the 7 December reliability review.

- Fix: state what groups them, or say "{n} forms" with the row's stated
  range carrying the sizes; or tighten the grouping to the words
- Visible text: before/after to the owner, one Fable (or Opus interim) review
- A claims-sweep check: every pair of forms in a row within the stated bound

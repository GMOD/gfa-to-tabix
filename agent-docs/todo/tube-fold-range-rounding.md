---
name: tube-fold-range-rounding
description: bandage-core's merged tube-map fold box (since 26.1.2, still in 29.1.1) captions a length range at more precision than its label uses ("99.84–99.85 kb" at LPA KIV-2); round both ends to the label's usual precision and show a range only when the rounded ends differ.
metadata:
  repo: bandage-core
---

# Round a folded box's length range

- `sameDetour` boxes in `src/tubeMap/fold.ts` keep the shortest and longest carrier (`lengthSpan`), and `src/tubeMap/draw.ts:505` captions them with `formatBpSpan` (`src/graphLabels.ts:882`), which adds decimals until the two ends differ. At LPA KIV-2 that reads "99.84–99.85 kb", a 10 bp spread on a 100 kb box.
- Round both ends as a single length is rounded ("99.8 kb"); keep a range only where the rounded ends differ ("200–260 bp" stays). Hover and details keep exact bp.

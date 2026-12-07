---
name: tube-fold-range-rounding
description: bandage-core 26.1.2's merged tube-map fold box captions a length range at more precision than its label uses ("99.84–99.85 kb" at LPA KIV-2); round both ends to the label's usual precision and show a range only when the rounded ends differ.
metadata:
  repo: bandage-core
---

# Round a folded box's length range

- `sameDetour` boxes in `src/tubeMap/fold.ts` (26.1.2) keep the shortest and longest carrier and caption the range. At LPA KIV-2 that reads "99.84–99.85 kb", a 10 bp spread on a 100 kb box.
- Round both ends as a single length is rounded ("99.8 kb"); keep a range only where the rounded ends differ ("200–260 bp" stays). Hover and details keep exact bp.
- Core main is held by bandagejs-20's size-label batch (6 December); land after it, or hand it to that session.

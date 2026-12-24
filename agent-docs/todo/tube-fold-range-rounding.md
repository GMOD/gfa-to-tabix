---
name: tube-fold-range-rounding
description: bandage-core's merged tube-map box can caption a few bp of spread as a range ("99.84–99.85 kb" at LPA KIV-2), but only where the two lengths round to different values; one length would do on a box, with the exact bp left in the hover.
metadata:
  repo: bandage-core
---

# Round a folded box's length range

`lengthCaption` in `src/tubeMap/draw.ts` captions a box with `formatBpSpan`
(`src/graphLabels.ts`), which prints one length where both round to the same
value and otherwise adds decimals until the two are as far apart as the lengths
are. So the caption turns on where the lengths fall, checked 2026-12-24:

- 99,840 and 99,850 bp read "99.8 kb"
- 99,844 and 99,851 bp read "99.84–99.85 kb"

Of spreads of 2, 7 and 20 bp on lengths of 10 to 200 kb, 5% print a range.

- Caption the box with its longest length where the spread is smaller than the
  last digit a single length shows. "200–260 bp" stays a range
- Rounding both ends is not enough: the second pair would read "99.8–99.9 kb",
  a spread of 100 bp
- Change the caption alone. Labels, the key and hovers share `formatBpSpan`,
  whose decimals are on purpose (bandage-core 4f4d2d02)

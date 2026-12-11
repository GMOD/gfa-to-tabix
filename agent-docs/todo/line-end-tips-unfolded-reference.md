---
name: line-end-tips-unfolded-reference
description: In an unfolded walk-file cut the reference's own ends get no line-end tip, though the read holds reference steps past them; never wrongly marked, only left bare (since bandage-core 19.1.0, still so in 29.1.1)
metadata:
  repo: bandage-core
---

# Line-end tips: the reference's ends in an unfolded cut

- bandage-core 19.1.0 ends a line in a small arrow tip where the loaded data
  proves its sequence leads outside the loaded region (`lineEnds: 'tip'`,
  the default; `src/renderer/looseEnds.ts`).
- In both kinds of fold the reference's own ends are marked where the reader
  holds reference steps past the drawn end. In an unfolded cut they are not
  looked at, so those ends stay bare, as every end was before 19.1.0: only
  the thread fold sets a node's `continuesPastRead` (`src/threadFold.ts:782`),
  which `continuingEnds` in `src/renderer/looseEnds.ts` reads.
- A reference end where nothing is read past it is unknown and stays
  unmarked on purpose.
- The checker that reads the walk file itself is the plugin's
  `scripts/check-line-ends.mjs` (`--plant stop|mark`); extend its loci with
  an unfolded view when this is fixed. Frames and its rows from the build:
  `~/src/walks8-evidence/sessions-20261202/line-ends/`.
- In facet panels each haplotype's line gets a tip at both cut ends, the
  left one pointing against the walk's direction. True, since the walk goes
  on both ways; look again if a reader takes it for the walk's direction.

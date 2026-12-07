---
name: claims-sweep-truth-independent
description: The claims sweep's jb2hubs truth runs the page's own modules (hubs.mjs imports structuralPanel, alignedAt; ownSides copies sidesAt; mostWalked copies walkedByMost), so a modelling error passes both; build a small VCF-based truth (vg deconstruct AT plus genotypes) over the gate windows sharing no code with the page, as claims-inventory.md promised.
metadata:
  repo: gfa-to-tabix
---

# Truth that shares no code with the page

- Carriers, sizes and aligned counts per change from the raw VCF over the gate
  windows; each claim's tolerance stated
- Stricter checkers meanwhile: `ownSizes` passes on any of three readings
  (`hubs.mjs:55-59`); `headlineCarriers` bounds from above only
- Property tests in jb2hubs on random departures: every stated count at most
  the haplotypes whose own sides lie in the stated range, every stated range
  holding each member
- The page's own text now has such a truth: `hubsTruth.mjs` holds every
  number the rendered page shows to the departures without the page's code;
  the checks above on `hubs.mjs`'s own reads still share it

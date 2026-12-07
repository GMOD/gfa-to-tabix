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
- What `hubsTruth.mjs` holds the page to is still the walk file as
  `@gmod/gfa-tabix` decodes it: the departures and covered stretches of the
  page's own `getWholeFormsForRange` call, over the window that call answered
  (not the page's `forms.widened`), at gfa-tabix's `autoFloor` for that width
  (not the page's `floorBp`, which `pageFloor` holds to it). A decoding fault
  in gfa-tabix, or a walk file that misstates a haplotype, passes both page
  and check; raw vg-deconstruct VCF is the ground standard still to reach
- Its bounds are measured: a sweep prints, per check, how many claims had the
  least and most equal and the median and most (most - least) / stated. On the
  gate windows `other` (chr1:146.95 Mb, 214 held between 0 and 271) and
  `row-versions` (2 held between 0 and 33, no haplotype surely in the row) are
  near-vacuous; both need the page's grouping, which only a truth of forms
  could bound

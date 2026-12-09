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
- 9 December: a first VCF truth for one window, chr1:146,949,995-146,999,994,
  in `~/src/walks8-evidence/vcf-truth-20261209/` (python and numpy only;
  `ada:~/work/vcf-truth/` holds the slice of
  `/mnt/sdb/cdiesh/vcfcheck/vcf/hprc-v2.1-mc-grch38.raw.vcf.gz`). It gives
  57 for "5.63 kb replaced by 13.5 kb, 2.61 kb replaced by 2.61 kb" as the
  page does, split 42 + 15 as before and after the fix, if GRCh38 node
  6785691 is 1-4 bp (the VCF holds no node lengths; the graph's S line
  settles it). Planted genotype changes move the count
- Open from it: "Each change gains or loses under 1 kb" is 46 on the page and
  47 in the VCF; the page's 4 "not read whole here" have no VCF site crossing
  a window edge (the VCF calls 457 where the page places 453); naming the
  haplotypes needs the page's members per row dumped for the window

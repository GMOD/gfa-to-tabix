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
- 9 December, the same check over the 12 featured loci, chr7:73.08 Mb and
  chr2:242.0 Mb (`vcfrows.py`, `compare.py` in the evidence folder;
  `ada:~/work/vcf-truth/featured/refined/compare.txt`): `compare.py` tallies
  74 rows as 56 supported exactly by named members, 8 off by a few, 6
  contradicted and 4 it cannot decide; every allele card count matches
  (GSTM1's deletion alone 306 against 305). A planted swap of two haplotypes
  at UGT2B17 left the counts alone and was named
- All 6 contradicted rows and 2 of the 8 off by a few are at chr7:73.08 Mb and
  chr2:242.0 Mb, where the window lies inside one top-level site and
  `compare.py` held the page to the haplotype's allele over the whole site
  ("5 bp replaced by 2.3 Mb"), which cannot see a change inside the window
- 13 December, those two windows again, from jb2hubs main 8569f711 and
  @gmod/gfa-tabix 14.1.0 (`~/src/walks8-evidence/vcf-truth-20261213/`,
  `ada:~/work/audit-1213/nested/`): each haplotype's allele traversal at the
  top-level record, cut to the window with node lengths from the graph's S
  lines (`ada:~/work/paf-vs-minimap2/nodes/node_lengths.tsv.gz`) and joined
  as the page joins. No member of any row is false at either window. chr7:
  "28 kb deletion, starting before this window" 338 true and 39 with no
  top-level call, "28 kb insertion" 33 and 2, the first row 21 and 5; chr2:
  all eight shown rows true of every member, and 319 of the 320 haplotypes in
  rows under 5 members, the other (HG03516#1) a "no call" where the VCF calls
  no change. A planted allele at chr7 and a planted swap at chr2 each turned
  a named member false
- The traversals' departures of 50 bp or more equal the reader's for all 406
  called haplotypes at chr7 and 461 at chr2. The nested records (LV > 0)
  cannot size these changes: none spans the 28 kb deletion or the insertion
  point, and vg deconstruct gives '.' at a nested site the parent allele does
  not pass through
- Its join and its names restate the page's, so like 9 December it tests that
  the page reads the graph as vg's traversals do. It is two windows, run by
  hand: the same method over the nightly's windows would put the rows on the
  nightly (`atwin.py`, `judge.py` and `dump.ts`, which runs the page's own
  `walkFileForms`)
- A nightly of rows against the VCF by this method was weighed on 13
  December and not built: the departures the rows are made from are held to
  the VCF nightly through the page's own read
  (`../reference/walks-against-vcf.md`), the sweep holds the rows to those
  departures, and the method restates the page's join and names in a second
  language. It stays the spot check for a window in doubt
- At chr2:242.0 Mb 320 of the page's placed haplotypes sit in 243 rows of
  under 5 members, none shown as a row of its own
- The other 6 off by a few are each one haplotype, at the featured loci
- The 4 undecided rows need node lengths the VCF lacks (C4 "23 bp replaced by
  26 kb", PGA "11 bp replaced by 19 kb", two chr1 rows): cut the window from
  `hprc-v2.1-mc-grch38.gbz` with `vg chunk` for the S lines
- The six off by one are filed in `jb2hubs-haplotypes-left-out-of-rows.md`
- Its rules restate the page's rule from the brief, so it tests whether the
  page reads the graph as vg does, not whether the graph is right
- Assembly-based calls on shared samples (HGSVC) are the next outside source
  after the raw VCF (56 of 74 rows by named members) and
  `../reference/jb2hubs-allele-frequencies-vs-callsets.md`, for the owner's
  concern that the page's rows are ad hoc variant calls

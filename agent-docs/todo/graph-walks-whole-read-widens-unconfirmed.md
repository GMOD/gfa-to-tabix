---
name: graph-walks-whole-read-widens-unconfirmed
description: getWholeFormsForRange widens its window on departure records that touch it, edge included; chr20:52,243,327-52,343,327 and chr2:3,871,609-3,921,609 read 1 kb further for a deletion that ends at the window's first base, and jb2hubs then says "Haplotypes' changes run past" the window, which the claims sweep holds red.
metadata:
  repo: graph-walks, jb2hubs
---

# A whole read widens where no change crosses the window

Found triaging the first full claims sweep, 13 December
(`claims-sweep-first-full-run.md`). Per-haplotype reads of each window:
`ada:~/work/agent-pagetruth/out/`.

- `recordsSpan` (`walkFile.ts`) moves the window to the far ends of every
  departure record with `span.end >= window.start && span.start <=
  window.end`, and `crossedSpan` (`structuralForms.ts`) does the same with a
  joined run's `refEnd >= window.start && refStart <= window.end`, so a
  change that only abuts an edge widens the read. Two windows of the sweep:
  - chr20:52243327-52343327 reads from 52,242,320: NA19391#1 and NA20827#2
    insert 8 bp at 52,243,320 and delete 52,243,322-52,243,327, a run that
    ends where the window starts
  - chr2:3871609-3921609 reads from 3,870,606: HG02668#2 deletes
    3,871,606-3,871,609
- jb2hubs says of any widened read "Haplotypes' changes run past {range} so
  the map reads on to where they end" (`pangenomeWalkForms.ts` `widened`,
  `PangenomeRegionBox.tsx`), false on these two: `page:region-widened` stays
  red on them, with no row in `expected-red.tsv`
- To do in the reader: take a run as touching the window as jb2hubs'
  `touches` does (a stretch where `refEnd > start && refStart < end`, a point
  where it lies within), in `recordsSpan`, `crossedSpan` and
  `haplotypePieces`. Then regenerate
  `docs/walks-container/checks/vcf-nightly/expected-whole.tsv`, since the
  answered windows change
- Until then jb2hubs could say the sentence only where a run of the read
  crosses the window asked
- Not this fault: chr12:405319-455319, chr4:189705349-189755349 and
  chr5:97679271-97779271 widen for a tandem copy whose copied stretch
  crosses the asked edge (NA18522#2 copies 320,453-437,544, NA18945#2
  189,704,778-189,835,694, HG02135#2 97,718,333-97,810,409). The departure
  lies at a point, its `copied` span crosses, and the sentence is true;
  `hubsTruth.mjs` now reads `copied`

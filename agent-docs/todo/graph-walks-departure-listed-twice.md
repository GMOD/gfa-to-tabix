---
name: graph-walks-departure-listed-twice
description: At chr14:105.69 Mb and chr22:20.34 Mb @gmod/gfa-tabix lists one departure twice for five haplotypes where the raw vg-deconstruct VCF calls it once; 979 of the nightly VCF check's accepted "different" calls are these. A diagnosis started on 2026-12-11.
metadata:
  repo: graph-walks
---

# One departure listed twice

- The nightly VCF check (`docs/walks-container/checks/vcf-nightly/`) holds
  the published reader to HPRC's raw vg-deconstruct VCF. Its accepted
  baseline, `expected.tsv`, carries 979 "different" calls where the reader
  lists the same departure twice and the VCF calls it once
  (`reference/walks-against-vcf.md`).
- The rows: window `rand-chr14-2`, haplotypes NA18944#2 (764 calls),
  HG02735#1 (68), HG03041#1 (43) and HG03669#1 (44); window `rand-chr22-4`,
  HG03540#1 (60).
- Why it matters: a consumer that sums or counts departures counts the change
  twice, in a size, a carrier count or a row.
- A diagnosis was started on 2026-12-11 on graph-walks branch
  `doubled-departure`.

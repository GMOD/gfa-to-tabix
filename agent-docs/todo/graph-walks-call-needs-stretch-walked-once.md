---
name: graph-walks-call-needs-stretch-walked-once
description: A haplotype that walks a stretch of the reference twice inside one chain gets a call holding both copies' departures, and none when the two visits fall in two chains, so its calls change with zoom; @gmod/gfa-tabix should call a stretch only where the haplotype walks it exactly once. HG03540#1 at chr22:20.34 Mb carries the nightly VCF check's 60 remaining "different" calls.
metadata:
  repo: graph-walks
---

# A call needs the stretch walked exactly once

- In window `rand-chr22-4` (chr22:20.34 Mb) the nightly VCF check
  (`docs/walks-container/checks/vcf-nightly/`) accepts 60 "different" calls
  on HG03540#1, where the reader lists a departure twice and HPRC's raw
  vg-deconstruct VCF calls it once (`reference/walks-against-vcf.md`).
- The cause: a second visit to a stretch inside one chain is read as a
  tandem copy, and the call holds both copies' departures; a second visit
  in two chains gets no call. Which of the two happens depends on how much
  of the walk the read holds, so the call changes with zoom.
- Proposed rule, from a review: a call needs the stretch walked exactly once
  by the haplotype, counting passes rather than chains. A tandem copy gets
  no call over its copied span, and the jump back stays listed as a point
  departure.
- Why it matters: a consumer that sums or counts departures counts the
  change twice, in a size, a carrier count or a row, and only at some zooms.
- The other four haplotypes this file used to list (NA18944#2, HG02735#1,
  HG03041#1 and HG03669#1 in `rand-chr14-2`) were fixed in @gmod/gfa-tabix
  13.4.2, where a chain covers the stretch its forward crossings span.

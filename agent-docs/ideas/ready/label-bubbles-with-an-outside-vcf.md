---
name: label-bubbles-with-an-outside-vcf
description: The graph says "skips" and "adds" for what it reads off the walks, by the owner's rule of 27 December 2026. A VCF made by an outside caller could give a bubble a real call, which the label would then name with its source.
metadata:
  repo: GMOD/bandage-core, jbrowse-plugin-graphgenomeviewer
---

# Label bubbles with the calls of an outside VCF

The owner, 27 December 2026: "the only caveat would be labeling e.g. vcf bubbles
in graph with what an external tool supplied", "that could give a real 'call'".

A track would take the address of a VCF. Where a record has the same two ends as a
loop, the loop's label says what the record says, and who said it: "DEL, PAV".
Everything else stays "skips" and "adds". Nobody has asked for it to be built.

What is known already:

- HPRC release 2 has PAV calls for 231 people
  (github.com/wwliao/hprc_release2_variant_calling). They miss real losses, 11
  haplotypes at CFHR and 6 at LCE3, and are wrong at chr11:1.89 Mb. A label has to
  name its source for that reason
- A VCF that `vg deconstruct` or minigraph wrote from the same graph is no outside
  call: it repeats the graph's own way of laying a haplotype out
- The haplotypes that the hosted list of moved copies names
  ([docs/moved-copies.md](../../../docs/moved-copies.md)) are the ones to compare
  such calls with first

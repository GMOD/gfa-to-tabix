---
name: jb2hubs-carrier-slack
description: stateCarriers (pangenomeWalkForms.ts:351-363, 520-536) counts a haplotype as carrying a change within max(50 bp, 10%) of its sides, overstating small changes' carriers; count a haplotype only where its own sides fall in the range the page states, or cut stateCarriers where nothing true reads it.
metadata:
  repo: jb2hubs
---

# Carriers by slack

The cause of the false headline (`jb2hubs-headline-names-one-size-counts-all.md`).
With the lead sentence gone, `stateCarriers`, `similarCarriers` and
`alignedAtAny` feed only tests. Either remove them, or make a carrier a
haplotype whose own sides lie inside the stated range, before any text reads
a carrier count again. Known-allele matching (`pangenomeKnownAlleles.ts:53-73`,
1 kb and 10%) and `carriersHere`'s share over `panel.placed` rather than the
haplotypes aligned at the site (`pangenomeProse.ts:256-299`) want the same look.

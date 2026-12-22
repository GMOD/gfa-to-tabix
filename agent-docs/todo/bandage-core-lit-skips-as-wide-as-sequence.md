---
name: bandage-core-lit-skips-as-wide-as-sequence
description: A highlighted haplotype's strand is as thick along a deletion as along sequence, so a strand level over the exons it skips can be read as carrying them. At RHD the plugin on bandage-core 35.0.0 labels it `skips 70.3 kb`, at one end only. The owner has been asked whether highlighted deletions should be thinner everywhere.
metadata:
  repo: bandage-core, jbrowse-plugin-graphgenomeviewer
---

# A highlighted deletion is drawn as thick as sequence

With GRCh38 and HG00099#1 highlighted in the Ordered layout at
chr1:25,260,000-25,300,000, the strand of the 86 haplotypes that lack RHD runs level
above the reference over RSRP1's and RHD's exons. A fresh reader's go/no-go on 12-22:

- No-go without a label: a flat band over exons reads as sequence, where the arc of a
  deletion with both ends in view reads as a jump
- Go, narrowly, once it said `skips 70.3 kb` where it leaves the reference. A reader who
  looks first at the right end, 850 px from the label, can still take it for sequence

Left:

1. **Thinner than sequence along every highlighted deletion, arcs included**, so that
   thickness means sequence. Asked of the owner 12-22. It changes every highlighted
   deletion: BEFORE/AFTER first
2. The label again near the far end, or kept in view along the band
3. The key's mark for the skip is a thin pale line where the strand drawn is thick and in
   its colour
4. The arrow at the strand's end stands on the node's line and not on the strand: at RHD
   10 px above it, half of it hidden. `looseEndAt` (`src/renderer/looseEnds.ts`) takes the
   tip from the node's segments. True of any highlighted strand that leaves the window

[bandage-core-lit-skip-jog](bandage-core-lit-skip-jog.md) is the same question for short
skips.

---
name: jb2hubs-plain-window-sentence
description: Plain jb2hubs pangenome windows (no rows, no message) now show only the heading and links; a count-free "no change of 1 kb or more" sentence could come back, only if held to the VCF.
metadata:
  repo: jb2hubs
---

# A sentence for plain windows, held to the VCF

Since jb2hubs removed the reading sentence ("The 460 haplotypes the graph
calls here have no change of 1 kb or more"), a window that neither trips
the "too complex" message nor has rows shows only its heading and links.
That is most of the claims sweep's random windows.

A sentence with no count, such as "No haplotype here has a change of 1 kb
or more", may come back only where a check holds it to the graph's raw
vg-deconstruct VCF at that window (no record of that size with an ALT
genotype). Without that check, stay silent.

---
name: jb2hubs-reading-sentence-ignores-rare-changes
description: jb2hubs' reading sentence says "In the graph's 462 haplotypes here, each change gains or loses under 1 kb" where a haplotype it counts deletes 2.9 kb inside the window; the claims sweep's pageSentences check (reading-under) is red on it at chr5:117.45 Mb at every zoom.
metadata:
  repo: jb2hubs
---

# The reading sentence counts rare large changes as under the floor

At chr5:117,449,724-117,499,723 (a claims gate window) the page says "In the
graph's 462 haplotypes here, each change gains or loses under 1 kb. 1
haplotype also carries something rarer." HG04115#2's walk leaves out 2,877 bp
of GRCh38 at 117,449,923, inside the window. Read at double width and shifted
right, HG02129#1's 11,582 bp deletion at 117,509,808 joins it.

`readingSentence` counts every called haplotype not set apart, and the
haplotypes whose only large change is too rare for a form are among them.
Either set those apart ("The other 1 is set apart: 1 has a change of 1 kb or
more fewer than 1% carry") or say the sentence of the common forms only.

---
name: jb2hubs-click-grows-graph
description: On the jb2hubs pangenome page a row click or expand that grows the folded graph past 25 nodes, or gets it refused, swaps the rows for the "too complex" message; the sweep checks only the opening drawing.
metadata:
  repo: jb2hubs
---

# A click that grows the graph swaps rows for the message

The trigger reads the current drawing (PangenomeRegionBox.tsx). Lighting
another row or loading an abridged haplotype in full can change the fold,
so a page that opened with rows can turn into the message after a click.
Decide whether the opening drawing alone should judge the window, and have
the claims sweep check clicked states too.

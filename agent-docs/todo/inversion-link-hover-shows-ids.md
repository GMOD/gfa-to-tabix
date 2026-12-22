---
name: inversion-link-hover-shows-ids
description:
  With hover set to everything, an inversion's link on the coarse tier says "Edge: s3069+ → s3726-", not that it is an inversion, how long or where; a skip's says all three. Seen 12-21 on plugin main f7ac5992.
metadata:
  repo: bandage-core, jbrowse-plugin-graphgenomeviewer
---

# An inversion link's hover names two node ids

A hovered skip reads "skips 155,260 bp of GRCh38 chr8" and its place. A
hovered inversion link, listed (`fold --add`) or the graph's own, reads "Edge:
s3289.7616815- → s3738.12338568+". The drawing's key calls the same mark
"inversion". `edgeHoverText` (bandage-core `src/hoverText.ts:55`) has no case for
a link between two reference nodes that turns strand.

First move: in `edgeHoverText`, where both ends are on one reference sequence and
the strands differ, say "inversion, N bp of <reference>" and the stretch between
the two ends, as `deletionHoverText` does. Only at the setting "everything": by
default a pointer on a graph link shows nothing.

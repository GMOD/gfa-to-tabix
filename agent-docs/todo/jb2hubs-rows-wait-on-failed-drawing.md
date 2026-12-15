---
name: jb2hubs-rows-wait-on-failed-drawing
description: On jb2hubs inversion-rows, a window whose graph drawing times out shows no table either, only its links and the graph's error. Seen at the unlisted HLA window on a loaded machine, 15 December. The rows no longer depend on the drawing, so they need not wait for it.
metadata:
  repo: jb2hubs, gfa-to-tabix
---

# A failed drawing takes the table with it

`website/src/pangenome/PangenomeRegionBox.tsx` holds the rows back until the
drawing settles ("a drawing that fails unrefused leaves the rows waiting and
its error alone"). Since bc74ac87 the rows are judged on their own (a tenth
or more of the aligned haplotypes in no row), so nothing about them waits on
the drawing but whether they are buttons.

Seen at HLA (unlisted, chr6:32,653,737-32,670,000, eight rows, six folded
nodes, 197,361 nodes in the cut): on ada at a load average of 23 the page
showed its heading, "Open in JBrowse", "Multiway synteny" and "The graph gave
no answer in 30 s.", and no table
(`~/src/walks8-evidence/inversion-rows-landing-20261215/rerun/hprc-mhc-hla.png`).
The same read and fold in node took 43 s there against 9 s for CFHR; the
twelve listed examples all drew under the same load.

- Show the rows, not buttons, beside a failed drawing's error.
- The claims sweep's `complex-unjudged` check and its `unjudged` plant hold
  the present behaviour (no rows beside a failed drawing); change them with
  the page.
- The window's heading is widened to 32,653,737 and the "runs past" hint is
  not shown without rows.

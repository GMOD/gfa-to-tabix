---
name: overview-ruler-aligned
description: In JBrowse the overview is a force layout whose Mb ticks sit under the view's ruler without matching it; both 12-18 reviews read it against the ruler; try a ruler-aligned overview after v1 ships with a "not to scale with the ruler" title.
metadata:
  repo: jbrowse-plugin-graphgenomeviewer, bandage-core
---

# A ruler-aligned overview in the linear view

Taken 2026-12-18, after the first JBrowse pictures of the overview tier
(`ada:~/work/plugin-overview-1218/review/`).

- **The problem:** past the cut cap the walk track draws bandage-core's
  overview as a force layout with √ lengths. Its own Mb ticks sit under
  JBrowse's ruler and do not match it: on whole chr17 its "40 Mb" sits
  under the ruler's ~61M, and its centromere gap under 28–31M while the
  gene track's gap is at 23–27M
- **Both reviews read it against the ruler.** The first-time reader would
  read loops as events at the genes above and asked for one x scale. The
  critic called the ticks the main risk
- **v1 ships unaligned,** as the track's graph cuts already default to an
  unaligned force layout. Its in-track title says "not to scale with the
  ruler", its canvas is white over the gridlines, and its ticks stay
- **To try:** pin the reference to the view's bp-per-px and draw skips,
  turns and capsules as arcs and bumps off it, as at 8p23.1 at 100 kb,
  which already lies flat. The prototype found pinned capsules stacking
  into towers and labels colliding at 20 and 50 Mb windows
  (`walk-file-overview-tier.md`, "10–50 Mb windows and v10"), so measure
  that first. A visible change: naive reader, critic, then BEFORE/AFTER to
  the owner

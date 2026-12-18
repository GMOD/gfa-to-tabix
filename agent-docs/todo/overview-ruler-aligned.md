---
name: overview-ruler-aligned
description: Decided 12-18: the overview in the JBrowse track is ruler-aligned and the force layout leaves the track; being finished on bandage-core overview-ruler and plugin overview before the owner's BEFORE/AFTER.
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

## Decided, 18 December

The owner called the force layout at chr8:7–13 Mb "very crazy". A ruler
prototype (core branch `overview-ruler`, a0d6491f) went to a first-time
reader and a critic; both judged it clearly better, and the critic advised
dropping force from the track. Fixes, all removals: no push-out loops for
narrow arcs (chr1 1q21 read as "80"), capsules within half their length of
their insertion point, straight capsule legs. Pictures
`ada:~/work/overview-ruler-1218/`.

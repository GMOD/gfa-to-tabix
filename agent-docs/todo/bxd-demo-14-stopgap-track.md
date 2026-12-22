---
name: bxd-demo-14-stopgap-track
description:
  BXD demo 14 draws mouse chr3's DBA/2J inversion through a stopgap track, pangenome_graph_wide, because the coarse tier held no inversion; the hosted mouse tier has it since 12-22, so the stopgap and its raised handover can go.
metadata:
  repo: bxd-jbrowse
---

# BXD demo 14 no longer needs its stopgap track

`pangenome_graph_wide` raises the coarse handover to 4,000 bp per px so that a 3.3 Mb
view of chr3:29.02-31.66 Mb stays on the fine cut. The tier at
`mouse-mm39-minigraph.curated.fold10000` draws that inversion. First move: point the
demo at the ordinary track, redraw figure 14, and check two things the fine cut gave:
the rail's label ("inversion, 1 of 18 hap."), which a tier's link has no count for, and
the key, which `legend.counts: false` clears of "1 to 19 haplotypes" since 13.16.0. If
the count matters to the figure, keep the stopgap.

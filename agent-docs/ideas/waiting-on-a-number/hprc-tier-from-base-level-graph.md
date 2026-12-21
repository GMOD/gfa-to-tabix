---
name: hprc-tier-from-base-level-graph
description: HPRC's coarse tier is folded from minigraph sv.gfa, which lacks sites the base-level graph has (chr8:39.37 Mb's 155 kb deletion in 110 of 463 haplotypes); folding it from the base-level graph, as fly, rice, arabidopsis and dog are, is the only fix and is unsized.
metadata:
  repo: gfa-to-tabix, jb2hubs
---

# Fold HPRC's coarse tier from the base-level graph

- 76 of 629 raw-VCF sites with an allele of 50 kb or more have nothing in
  the tier; 106 of 240 absent 10 kb sites are not in sv.gfa at all
  (`ada:~/claude-scratch/coarse-review-1221-audit/`)
- Eight sites of 50 kb or more stay absent even with the overview-marks
  rule, chr8:39.37 Mb among them
  (`ada:~/claude-scratch/overview-plan-1221/`). PangyPlot, on the
  base-level graph, draws that deletion as one loop at 2 Mb
- Waits on: the base-level GFA's size and fold time per chromosome (only
  sv.gfa is on ada), and which path stands for an allele crossed by
  ~2,000 nested bubbles

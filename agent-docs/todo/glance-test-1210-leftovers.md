---
name: glance-test-1210-leftovers
description: What a naive-reader glance test and a critic review of bandage-core figures (28.4.0, then the figure-wording branch) found and the figure-wording rollout does not change - a dashed skip's arrowhead, range lengths, the undefined "walk", thick skip arcs over-read as "most people lack the gene", PanSN row labels, the grey no-gene-track note and exon outlines that read as gene outlines.
metadata:
  repo: bandage-core
---

# Glance-test leftovers from the 28.4.0 review

Found on 2026-12-10 by a naive reader shown only the after figures, and by a
critic shown the before/after pairs and the owner's figure rules. Each predates
28.4.0. Figures: README `img/figure_kiv2_genes.svg`, ggbandage gallery
`c4_genes`, `cyp2d6_deletion`, `gstm1_core`.

- **A dashed skip's arrowhead** reads as flow, not as reference left out.
- **Lengths:** "73.3–105 kb" is a range where every other length is one number,
  and "22.2 kb" sits between two thin lines and could name either.
- **"walk"** in the thickness key ("4 walks") is not defined for a new reader.
- **Thick skip arcs over-read.** At GSTM1 a naive reader took the thick
  "skips part of GRCh38 chr1" arc as most people lacking GSTM1. Thickness
  counts walks on the link, so it is true as drawn, but reads as a frequency.
- **PanSN row labels.** Walk rows still label "GRCh38#0", "HG00133#1".
- **Grey note row.** The KIV-2 rows key keeps "no gene track for 3 rows".
- **Exon outlines as gene outlines.** In C4, exon outlines run the length of
  C4A and CYP21A1P and read as whole-gene outlines.
- **A loop longer than its window.** CYP2D6's 27 kb loops in an 18 kb window
  puzzle a reader; nothing says the window counts GRCh38 bp only.

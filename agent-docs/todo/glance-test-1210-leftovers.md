---
name: glance-test-1210-leftovers
description: What a naive-reader glance test and a critic review of bandage-core 28.4.0's figures found that the release did not change - the walk rows' key names the reference "GRCh38#0's path" beside a graph key's "GRCh38 chr6", the deletion key's three colours are unexplained, gold frames gene labels and outlines exons, and "part shown" can read as a truncated gene.
metadata:
  repo: bandage-core
---

# Glance-test leftovers from the 28.4.0 review

Found on 2026-12-10 by a naive reader shown only the after figures, and by a
critic shown the before/after pairs and the owner's figure rules. Each predates
28.4.0. Figures: README `img/figure_kiv2_genes.svg`, ggbandage gallery
`c4_genes`, `cyp2d6_deletion`, `gstm1_core`.

- **Two names for one reference in one figure.** In the KIV-2 figure the
  graph's key says "not on GRCh38 chr6" and the walk rows' key "sequence not on
  GRCh38#0's path". GRCh38#0 is a PanSN name a new reader does not know. The
  rows' key should name the reference as the graph's does.
- **The deletion key's swatch** shows three coloured squares joined by dashes.
  A reader cannot tell what the colours mean (the rainbow position at each
  end). "short ones solid" has no solid swatch beside it.
- **Gold means two things.** Exon outlines and gene-label frames are both gold;
  where a figure draws no exons the frames read as exon marks (`gstm1_core` drew
  none until ggbandage's 28.4.0 rebundle).
- **"(part shown)" at a ragged end** can read as a gene truncated in the genome,
  not by the window, most at C2's red stub with its small loop.
- **A dashed skip's arrowhead** reads as flow, not as reference left out.
- **Lengths:** "73.3–105 kb" is a range where every other length is one number,
  and "22.2 kb" sits between two thin lines and could name either.
- **"walk"** in the thickness key ("4 walks") is not defined for a new reader.
- **Walk rows' gene box.** In the KIV-2 figure the graph says "LPA (part
  shown)", but the GRCh38 walk row draws a plain "LPA" box whose edges sit at
  the bar's ends, which reads as LPA ending there. The box should say part
  shown too, or leave its cut ends open.

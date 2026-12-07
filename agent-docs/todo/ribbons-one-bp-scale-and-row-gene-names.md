---
name: ribbons-one-bp-scale-and-row-gene-names
description: Multi-way rows are drawn at different bp per pixel, so genes in a shorter row look narrower, and gene names disagree across a ribbon at AMY1 (AMYP1 ribboned to AMY2A); one bp scale across rows and gene names per row are the planned fixes, each to be shown in a picture first.
metadata:
  repo: jbrowse-components
---

# One bp scale across rows, and gene names per row

- **Scale:** each row is fitted to the width, so rows differ in bp per pixel. The "squeezed N×" tag that stated this read as a length ratio and was removed (jbrowse-components 93b0c44724); a row's hover now gives its bp per pixel beside the ruler's. Genes in a squeezed row are still drawn narrower (C4A in HG01123 against hg38). One bp scale across rows cures that and answers the open `lane-length` tick.
- **Gene names:** a ribbon joins one row's "AMYP1" to the next row's "AMY2A" at AMY1 (`~/src/walks8-evidence/hosted-lanes-20261206/amy1-tut/flip.png`), and AMY1B to AMY1C between other rows. Names come from each assembly's own annotation.
- **Equal chains:** where two chains tie, storage order picks the partner. Reading HG00133#1 on HG00128#1 from the other end changes the partner of 15,649 of 143,508 joined bases.
- **A test case for one bp scale and pairing:** pantubemap main 84b9354, exampleData/toxo-mt-paper/synteny-ribbons.tsv (one line per ribbon: rows, shared node, both positions, twist), expected figure docs/images/toxo-mt/synteny-rows.png, columns in docs/toxo-mt.md. Rule: each step of the upper row joins the first unjoined step of the lower row on the same node; all rows on one bp scale; covers straight, slanted and twisted ribbons and a node passed twice against once.

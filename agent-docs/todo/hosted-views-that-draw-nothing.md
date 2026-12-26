---
name: hosted-views-that-draw-nothing
description: What remains of the 27 November hosted audit after the 6-7 December fixes; AMY1's graph on genomes.jbrowse.org is still too tangled to draw (130 nodes folded), "MHC" opens HLA-C, and old panbandage ?walks= links open the KIV-2 example.
metadata:
  repo: jb2hubs, panbandage
---

# Hosted views that draw nothing readable

Re-audit of 6 December: `~/src/walks8-evidence/hosted-audit-20261206/` (verdicts.jsonl, 53 views). Fixed that day: panbandage MHC II, KIR and HLA open drawn (draw limit 40,000, reader 13.2.4); the C4 tube map draws full tubes (bandage-core 26.1.1) and its fold draws one shared copy (26.1.2); genomes.jbrowse.org's false AMY1 "94.2 kb deletion" is gone, AMY1 by name reads on to where changes end (graph-walks 13.3.0, jb2hubs 1ab063f) and a refused drawing says so.

Still open:

- **AMY1 on genomes.jbrowse.org draws no graph:** it folds to 122-143 nodes at any threshold from 1 to 50 kb, past the page's cap of 100, and says so; its table of haplotypes' changes carries the answer. HLA class II, KIR and GYPA/GYPB draw since 7 December (jb2hubs c2433b367646, folded from runs; reviewed against the VCF in `~/src/walks8-evidence/hubs-review-20261207/`), with a caption stating the fold threshold (793e0c689669). A readable AMY1 likely needs the bubble hierarchy (`bubble-hierarchy-future` in memory) or per-haplotype rows.
- **"MHC" typed** opens HLA-C (the gene lookup finds it first); "HLA" opens HLA class II since 793e0c689669.
- **Hover wording:** filed in `plugin-hover-and-paint-faults.md`.
- **Old panbandage `?walks=` links** silently open the KIV-2 example.
- **Size-label piles** (GSTM1, C4, the 54 kb insertion, the 1 Mb HLA view) belong to bandagejs-20's size-label decimation.
- **Human chr14:19,000,001-20,200,000 draws no graph** in a window 1,400 px wide (2026-12-25): at 1.2 Mb the page reads the walk
  file and not the coarse tier, and says "Zoom in to about 260 kb to see the graph". At 2 Mb the tier is drawn

---
name: hosted-views-that-draw-nothing
description: What remains of the 27 November hosted audit after the 6 December fixes; genomes.jbrowse.org still says "too large to draw" for AMY1, HLA class II and KIR (folded graphs over 60 nodes), "HLA" typed is not found, and small hover wording leftovers in the plugin and panbandage.
metadata:
  repo: jb2hubs, panbandage
---

# Hosted views that draw nothing readable

Re-audit of 6 December: `~/src/walks8-evidence/hosted-audit-20261206/` (verdicts.jsonl, 53 views). Fixed that day: panbandage MHC II, KIR and HLA open drawn (draw limit 40,000, reader 13.2.4); the C4 tube map draws full tubes (bandage-core 26.1.1) and its fold draws one shared copy (26.1.2); genomes.jbrowse.org's false AMY1 "94.2 kb deletion" is gone, AMY1 by name reads on to where changes end (graph-walks 13.3.0, jb2hubs 1ab063f) and a refused drawing says so.

Still open:

- **genomes.jbrowse.org draws no graph at AMY1, HLA class II or KIR:** each says "This stretch of the graph is too large to draw." The layout worker refuses a folded graph over 60 nodes (`pangenomeGraphLayout.worker.ts:150,171-172`); panbandage draws MHC II and KIR in 14-28 s. Measure what the worker can draw and raise the cap or fold further.
- **"HLA" typed** says it is neither a region nor a gene; no example names it.
- **Hover leftovers:** the plugin's rGFA hovers show raw segment ids, "depth 1.0" and "(rank 0)", "and 1 more haplotype" after 8 names, and a one-base range as "157,774,279-157,774,279"; panbandage hovers show raw ids, "depth 16.0", "(rank 0)" and full GRCh38#0#chr7 names (core `hoverText.ts`, panbandage `describe.ts`; send the core side to bandagejs-20 first).
- **Old panbandage `?walks=` links** silently open the KIV-2 example.
- **Size-label piles** (GSTM1, C4, the 54 kb insertion, the 1 Mb HLA view) belong to bandagejs-20's size-label decimation.

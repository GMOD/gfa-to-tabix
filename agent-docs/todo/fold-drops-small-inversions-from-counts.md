---
name: fold-drops-small-inversions-from-counts
description: graph-fold 4.1.1's fold from runs leaves a haplotype out of a node's count where it turns a stretch shorter than the fold's threshold, so the plugin's hover at GSTT1 over 300 kb says 375 haplotypes and 2 backwards for 464 and 91. It keeps bandage-core's claims gate red. Filed 2026-12-16.
metadata:
  repo: graph-fold
---

# Inversions under the fold's threshold leave the hover's counts

- `GRCh38#0#chr22:23825000-24125000` in the plugin's runs route folds under
  2,500 bp. The 2,160 bp node `23969581-23971740` then says "375 haplotypes" and
  "2 haplotypes run through this opposite to GRCh38". Read over 150 kb, folded
  under 1,250 bp, it says 464 and 91, as the walk file does
- 89 of the 91 that turn the stretch are dropped from the node; a change of
  sequence under the threshold is merged and its haplotypes counted
- The same three claims are red on bandage-core 31.0.1, 31.1.0, 31.2.0 and 31.2.1:
  `runs|double|hover-node:depth`, `runs|double|hover-node:against` and
  `runs|double~|hover-node:against`. GSTT1's window joined
  `gate-windows.jsonl` on 15 December (1107669, c9f6d53), after 31.1.0
- jb2hubs' page has no hovers; the plugin and panbandage show the count
- The fix is in graph-fold (`src/chain.ts`, `src/backbone.ts`). Decide first
  what a merged inversion says: counted as passing the node, and either way of
  reading it, or named as folded. `expected-red.tsv` takes no row for it: the
  text is false on screen

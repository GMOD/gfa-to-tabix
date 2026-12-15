---
name: claims-sweep-fold-line-removed
description: jb2hubs' graph key no longer writes "{n} sites under {bp} folded…" (bandage-core 0809cdb7, legend.counts false); hubsTruth's removed check should go red if it returns, with a plant. Filed 2026-12-14.
metadata:
  repo: gfa-to-tabix
---

# The folded-sites line in hubsTruth's removed check

Once the page runs bandage-core 31.1.0, add the line to REMOVED in
hubsTruth.mjs, mark its templates.tsv rows as hosts-with-counts-on only, and
plant it back on the page to see the check go red.

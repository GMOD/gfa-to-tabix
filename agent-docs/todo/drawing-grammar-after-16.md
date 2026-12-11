---
name: drawing-grammar-after-16
description: After bandage-core 16.0.0, the node and link encodings join the site encoding in one grammar (marks, fields, channels, scales, the key derived from it); every reader folds and takes the same encoding.
metadata:
  repo: bandage-core, jbrowse-plugin-graphgenomeviewer, panbandage, ggbandage
---

# The rest of the drawing grammar

The plan is `walks8-evidence/sessions-20261129/grammar/plan.md`. Before the release only `encoding.site` lands, in place of `band` and `ticks`. What follows:

- **`encoding.node` and `encoding.link`.** `colorScheme`, `nodeWidth`, `edgeWidth`, `colorDomain` and the plugin's `encoding.color` and `size` are read as shorthands. `nodeColor.ts` and `nodeSize.ts` move into core.
- **Every reader folds.** Only the plugin calls `foldThreads` today, so `sites` and `encoding.site` reach one reader. Core's `figure()` should fold, so panbandage, ggbandage and bandage-figure take them the same way.
- **The plugin's two `links`:** which links are loaded, and `size.links` (link thickness).
- **The key is one table** from (mark, channel, field) to a swatch and a short entry, tested both ways against the resolved encoding.
- **Not to build:** an expression language, free pairing of fields with channels, user scales beyond the colour domain, a spec editor, dash or texture channels, layout as an encoding.

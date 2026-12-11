---
name: hover-names-segment-ids
description: Node hovers on an unfolded graph lead with GFA segment ids (8469182~8470855) and show "depth 1.0" and "(rank 0)", in-house terms a user cannot read; the plugin (HoverTooltip.tsx, plugin 11.6.1) and panbandage (core hoverText.ts, panbandage describe.ts) both, with a few smaller wording faults.
metadata:
  repo: jbrowse-plugin-graphgenomeviewer, bandage-core, panbandage
---

# Segment ids, depth and "(rank 0)" in node hovers

- The plugin's hover on an unfolded graph (`HoverTooltip.tsx:150-166`) opens
  with the node's name, its GFA segment ids, then "depth {n}" to one decimal
  and "(rank {n})". A thread-folded graph's hover is core's `foldedNodeLines`
  and names a fold-made node by its length.
- panbandage's hovers show raw ids, "depth 16.0", "(rank 0)" and full
  `GRCh38#0#chr7` names (core `hoverText.ts`, panbandage `describe.ts`).
- Smaller, seen on the plugin's rGFA hovers in the 6 December hosted audit
  (`~/src/walks8-evidence/hosted-audit-20261206/`): "and 1 more haplotype"
  after 8 names, and a one-base range written "157,774,279-157,774,279".
- Decide what a user needs as the title (the gene, the GRCh38 stretch, the
  length), and drop "(rank 0)" and the depth or say them in plain words.
  Segment ids may stay in the node details widget for someone matching the
  GFA.
- Part of `claims-inventory.md`'s list of hover text.

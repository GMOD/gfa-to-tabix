---
name: thick-threads-leftovers
description: Left from bandage-core 19.2.0 / plugin 10.26.0 (thick curved threads, Drawing › Bandage graph): user docs for the Drawing setting, other readers' node thickness, two width scales, explicit 6 px, restore recut, curve cost.
metadata:
  repo: jbrowse-plugin-graphgenomeviewer
---

# Thick curved threads: leftovers

Released 3 December 2026 (core 02b808c, plugin 192ef8a2); the owner ruled thick curved threads the default and true Bandage drawing an opt-in (memory `bandage-organic-look`).

- The plugin's user docs don't mention **Drawing: Haplotype threads / Bandage graph**; only the changelog does.
- panbandage and ggbandage draw thread-folded nodes at their own 6 px until they read core's `THREAD_CONTIG_THICKNESS` (14 px); threads and curves already match.
- A lifted thread is 9 + 2·ln(n) px and a graph node 14 px × its share of the most walks: near equal with all haplotypes, 9 px against about 1.6 px at one. Choosing one scale is a design call.
- A track config stating exactly 6 px nodes counts as unstated, since JBrowse stores a slot at its default like an unset one.
- After a session restore, the first drawing switch recuts the held region once (`cutDrawing` volatile, `model.ts`); it heals itself.
- Curves split each segment into 6 pieces (straight ones too); `MORPH_MAX_NODES` budgets by node count; on the stress engine `clearOfReference` runs before the curve, which can nibble clearance by up to 12% of a node's extent.
- At chr18 the 14 px reference line meets the track's top edge on pan step 1 (four "ink stops" the pan gate permits).

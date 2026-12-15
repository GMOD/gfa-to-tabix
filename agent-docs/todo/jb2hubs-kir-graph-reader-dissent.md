---
name: jb2hubs-kir-graph-reader-dissent
description: A naive reader of 15 December preferred KIR's page with its table and no graph. jb2hubs inversion-rows bc74ac87 keeps the graph, as the live page does. What the reader saw, what is true of it, and what would settle it.
metadata:
  repo: jb2hubs, bandage-core
---

# KIR's graph beside its table

jb2hubs `inversion-rows` bc74ac87 draws KIR's graph (43 folded nodes) beside
its nine rows, as the live page does; `unplaced-count` 23201f47 withheld it
over 25 nodes. A reader shown both preferred the table alone.

- The reader's case: the lit "30 kb deletion" row is one bar in the table
  and two arcs in the graph; the 79 kb deletion, in three rows, is grey
  until a row is clicked; grey loops and arrowheads have no key entry
- The two arcs are the walk: the row's deletion spans 29,603 bp of the
  reference and removes 29,589, so its haplotypes keep 14 bp inside it and
  the thread touches that node. The table joins the two skips, as the VCF
  name check does, and the row qualifies there. "31 kb deletion" keeps 24 bp
  and the 79 kb deletion 2 bp the same way
- KIR is a claims gate window (chr19:54750000-54840000), so its drawing is
  held by the sweep, and it is unlisted
- What would settle it: a thread that returns to the reference for under the
  fold's 1 kb drawn as one arc, in bandage-core, shown before and after

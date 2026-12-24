---
name: fold-variants-floating-allele
description: 71 pieces with no reference node remained in the whole-graph fold of HPRC on 2026-12-19, 52 of them for a dropped link between two segments of one sequence; they are filed off GRCh38 and not drawn. Recount on today's fold first.
metadata:
  repo: gfa-to-tabix
---

# Pieces the whole-graph fold leaves without a reference

The floating allele at chr4:45.5 Mb this note was opened for is fixed in both
folds (bandage-core 637cba43, here 29804a2), and the hosted tiers have been
rebuilt since.

Left: on 2026-12-19, 71 pieces of the whole-graph fold held no reference node.
52 were a dropped link between two segments of one sequence, since that fold
lacks the bridges rule bandage-core's cut has. They are filed off GRCh38 and not
drawn, so a reader misses them without knowing.

6.4.0 and 6.4.1 changed which links the fold keeps, so recount before fixing.
Evidence: `ada:~/claude-scratch/opus-float-1219/`.

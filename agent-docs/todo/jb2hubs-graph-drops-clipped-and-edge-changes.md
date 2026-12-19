---
name: jb2hubs-graph-drops-clipped-and-edge-changes
description: The pangenome page's graph draws no branch for a change of 1 kb or more whose sequence the HPRC graph lacks (missingBp > 0) or whose far end lies past the window; live at chr15:20.29 Mb, chr10:133.41 Mb (graph-only) and chr10:46.80 Mb (beside rows). Diagnosed 2026-12-18; refusal and a per-change gate being built on jb2hubs branch graph-refuse, drawing it right after.
metadata:
  repo: jb2hubs
---

# The graph draws no branch for clipped or edge-crossing changes

Diagnosed 2026-12-18 on ada (scripts and outputs in `~/claude-scratch/graph-loss`;
screenshots taken that day of genomes.jbrowse.org).

A change of 1 kb or more draws no branch in the page's graph when:

- **its sequence is missing from the graph** (`missingBp > 0`: the contig is
  split across two walk lines there, walks-format.md's "between two lines of
  the contig, which the graph lacks"). bandage-core 32.0.0 `threadFold.ts`
  `joinRecords` joins the two pieces only when `hopsTo` finds the gap under
  `FOLD_BELOW_BP`, graph-fold 4.2.1 `prepare-walks.ts` `openEnd` opens a
  branch only for a `beyond` end with `missingBp === 0`, and `foldedGraph`
  drops `graph.gaps`. HG03017#2's 62,760 bp insertion at chr7:13,506,579
  folds to 2 nodes, 1 edge, no branch.
- **its far end lies past the window**, sequence in the graph or not: the
  carrier's thread stops at the line with no arch.

Live, where the page says "The graph shows the paths haplotypes take here."
with no rows beside it:

- chr15:20,290,432-20,330,432: 10 haplotypes' 30-54 kb replacements, partly
  clipped, drawn as the line.
- chr10:133.41 Mb (read 133,302,118-133,451,278): HG03139#2's 115,754 bp
  missing between lines, not drawn.

Beside rows: chr10:46,799,218-46,839,218, a row of 70 with "12 kb deletion,
ending after this window" whose lit thread stops mid-line. The 16 example
loci draw every row's change of 1 kb or more (FLNA's inversion and a sub-floor
HLA row not judged). A 66 kb insertion fully in the graph draws as a loop
(chr10:12,104,165-12,144,165).

Neither gate catches it: `checkPangenomeGraphs`' `graphRule` fails only where
no row takes an off-reference node, per page and on examples only; the claims
sweep holds strings and the page's case, not each change to a branch.

## Chosen fix (2026-12-18, after a Fable review)

1. Refuse the graph, with the page's existing notes, wherever a held
   haplotype has a change of 1 kb or more (`ownBp` or reference span), leaving
   or rejoining in the window, whose painted thread has no off-reference node
   or link between its ends, strand included, and no edge arrow. The trigger is
   the outcome, not the causes above, so it also covers
   `graph-fold-end-runs-left-undrawn.md`, `joined-gap-drops-a-walker.md` and
   FLNA's strand. Count refusals over the examples and ~300 random windows
   first; an example locus that loses its graph goes to the owner.
2. A gate that holds each such change to a branch, its truth read from the
   walk file's departures apart from the fold, failing on five planted faults
   (refusal off, an edge deleted, a second change removed, an inversion drawn
   forward, the edge arrow suppressed) and on a rise in the examples' refusal
   rate.
3. Then draw it right in graph-fold and bandage-core: the edge arrow for a
   far end past the window (an existing key mark), and a new mark for sequence
   the graph lacks, which goes to the owner as a before/after.

The diagnosis judged a haplotype drawn if any of its changes branched, so
"examples draw every row's change" is an upper bound. chr1:2,632,022 loses two
haplotypes with 210 and 297 kb past the edge with no event, cause not traced.

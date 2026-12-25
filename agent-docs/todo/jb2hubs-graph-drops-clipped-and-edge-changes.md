---
name: jb2hubs-graph-drops-clipped-and-edge-changes
description: The pangenome page's graph draws no branch for a change of 1 kb or more whose sequence the HPRC graph lacks (missingBp > 0) or whose far end lies past the window; live at chr15:20.29 Mb, chr10:133.41 Mb (graph-only) and chr10:46.80 Mb (beside rows). Diagnosed 2026-12-18; the owner wants the drawing fixed, not the graph refused.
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
  drops `graph.gaps`. HG03017#2's 62,760 bp at chr7:13,506,579 folds to 2
  nodes, 1 edge, no branch (no new bases there: an N gap between copies of
  the flanks, see walks-release-path.md).
- **its far end lies past the window**, sequence in the graph or not: the
  carrier's thread stops at the line with no arch.
  JBrowse's graph track does the same on a coarse tier (seen 2026-12-24, plugin
  14.2.0): fly's `fly_minigraph_tier` at chr2L:2.20-2.26 Mb draws a plain line
  over a breakpoint of In(2L)t, though the window's rows hold both of its links
  (2,230,297 to 13,156,571).
  bandage-core draws a deletion that runs past the window as a raised line
  that never comes down (`openSkips`, `src/layout/openSkips.ts`), but reads it
  off a node of 0 bp only the fold of walks makes, and a tier has no walks.
  An inversion has no such mark in either.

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

## Fix: draw it right

The owner, 2026-12-18: "aim for the ideal fix not interim solutions". A
refusal of the graph where it would miss a change (jb2hubs branch
`graph-refuse`, started and stopped unfinished) is dropped. Case (a) has
no drawing: core's join across such a gap was released and taken out again on
2026-12-20 (`cut-flattens-split-inversion.md`). Still needed: that one, a
drawing for a change whose far end lies past the window, the page drawing the
graph at heading-only windows, and a gate that holds each change of 1 kb or more to a
branch, its truth read from the walk file apart from the fold, failing on
planted faults.

The diagnosis judged a haplotype drawn if any of its changes branched, so
"examples draw every row's change" is an upper bound. chr1:2,632,022 loses two
haplotypes with 210 and 297 kb past the edge with no event, cause not traced.

---
name: graph-draws-every-change
description: Making the pangenome graph draw every change of 1 kb or more, sequence missing from the graph as a hollow node and a far end past the window as the edge arrow, with a per-change gate; stages, branches and what waits on the owner. Started 2026-12-18 from a Fable plan.
metadata:
  repo: graph-fold, bandage-core, jbrowse-plugin-graphgenomeviewer, jb2hubs
---

# The graph draws every change

The fault: `todo/jb2hubs-graph-drops-clipped-and-edge-changes.md`. The owner,
12-18: "aim for the ideal fix not interim solutions", so no refusal of the graph.

## What the plan found (Fable, 12-18)

- Core `cut-fixes` / fad3bdeb's join fires at chr7:13.5 Mb but draws the
  length-only node as none (`threadFold.ts:853-857`, 1146-1149): the picture is
  today's. A plain link across a same-strand gap reads as a deletion
  (chr10:133.41 Mb, 116 kb). The hollow node (a29d68d1, 4d0073ef) was replaced
  by the link at 18:07 for the inversion; it is kept on core branch
  `hollow-node-1218`.
- (a') is not joined: `recordJoin` needs `betweenBp === gapBp` and both
  `missingBp === gapBp` (chr2:205.04, chr16:32.28, where the contained cut's
  1 kb context trims in-graph steps).
- (b') chr1:2.63 and chr15:20.29 are `beyond` ends with `missingBp > 0`,
  which graph-fold `openEnd` never opens (`prepare-walks.ts:84`); the page also
  drops past-edge haplotypes from a rows-withheld graph
  (`pangenomeGraphLayout.ts:107-114`). (b): an open branch gets a node only
  with own sequence over the threshold (`walk-branches.ts:77-83`), and core
  hangs the arrow tip on it, so a deletion past the edge draws none.

## Rules chosen

- Join consecutive records of a contig wherever both facing ends state the
  same departure (place, strand, `ownBp`, `missingBp`), any size, through one
  length-only node of the pieces' gap carrying `missingBp`; hollow where every
  walker lacks all of it, else solid with the hover line.
- A far end past the window: the existing "continues outside the region"
  arrow tip on the leaving thread (a zero-length end node where there is no
  own sequence); a `beyond` end with `missingBp > 0` opens. No widening of the
  cut.
- Heading-only windows draw the graph once the gate is green: one line only
  where every aligned haplotype is in the cut and none has a departure of
  1 kb or more touching the window. No new text.
- The gate (jb2hubs `checkPangenomeGraphs`): truth from `getFormsForRange`
  departures, subject the drawn geometry; per change, and the converse; 16
  examples, 300 seeded windows, fixed cases with expected counts; 13 planted
  faults.

## Stages

1. graph-fold `walker-credit` (2a33105) → 4.3.1, after a second reader
   confirms the cause (`todo/joined-gap-drops-a-walker.md`).
2. graph-fold `open-ends` off 4.3.1: the two end gates above and
   `todo/graph-fold-end-runs-left-undrawn.md`; three Fable reviews; 4.4.0.
3. Core `not-in-graph` off `cut-fixes` with `hollow-node-1218`: the join rule,
   hollow paint, arrow tip, hover. One core release carrying `cut-fixes` too,
   so turnRise and the naming reach the owner on the same BEFORE/AFTER page
   (chr7:13.5, chr10:133.41, chr2:205.04, chr16:32.28, chr10:46.80,
   chr15:20.29, chr1:2.63, 17q21.31 retaken) after naive reader, critic and a
   Fable go/no-go.
4. Plugin: key row and hover, on the same owner page. Its main holds another
   session's four unpushed key-column commits: the owner's call.
5. jb2hubs `change-gate` (from the start, against released packages, the
   named loci as expected failures), then `graph-whole`: adopt releases,
   delete `readWhole`'s past-edge filter, strand-aware route test, gate green,
   the graph at heading-only windows; owner BEFORE/AFTER; one deploy.

Open: an outside check for sequence the graph lacks (the source GFA's W
lines or an assembly-based callset) before stage 3's owner page; `recordJoin`
ignores `leavePasses`/`rejoinPasses`.

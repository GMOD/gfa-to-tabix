---
name: jb2hubs-rare-only-windows-silent
description: A pangenome-page window whose only changes are too rare for a row (ACTB, HBB, BRCA1, GAPDH typed) shows its heading and launch and nothing else. Filed 2026-12-18; the quiet-window note offered beside it was reverted (jb2hubs aec7351).
metadata:
  repo: jb2hubs
---

# Windows whose only changes are rare say nothing

`structuralPanel` returns no panel where the written rows hold only the
reference's (`rows.length > 1 || !result.written`), so a window whose changes
are each carried by fewer than `minCarriers` haplotypes shows only its heading
and "Open in JBrowse". Typed ACTB, HBB, BRCA1 and GAPDH do this on
genomes.jbrowse.org: GAPDH's one change is HG00735#2's 341 bp insertion, which
the HPRC callset holds too.

The quiet-window note, "No haplotype here has a change of 1 kb or more from
GRCh38." (jb2hubs 5264281), was reverted the same day (aec7351) without
reaching the site: it is a reading sentence of the kind jb2hubs e4b0b7d removed
on 2026-12-14, and this repo's claims gate (`hubsTruth.mjs` REMOVED, "headline
or reading") failed the deploy on it. Any line for these windows, or for
SRGAP2's "Nothing draws legibly at this window.", meets the same gate: say on
its BEFORE/AFTER page that it brings back a sentence the 12-14 cut removed.

No graph shows at these windows either: `PangenomeRegionBox` opens the graph
on a row (or, where rows are withheld, on a picked haplotype), and a window
with only the reference's row has neither, so `graphed` is undefined.
Drawing it there was tried and rejected the same day (jb2hubs branch
`quiet-graph`, 36b71ef, not merged): the graph drew one straight line under
"Changes under 1 kb are left out." where the walk file holds larger changes.
In 60 random 40 kb HPRC windows, 43 had no row and 3 of those drew a single
line over a change of 1 kb or more: HG03017#2's 62,760 bp at
chr7:13,504,664-13,544,663 (2 nodes, no branch; since found to hold no new
bases, an N gap between copies of the flanks), HG03209#1's 336 bp replaced
by 16,449 bp at chr2:205,042,278-205,082,277, and 11 and 34 kb deletions past
the right edge at chr7:62,782,097-62,822,096. A quiet window has
`unplaced = false`, so none of `answerParts`' tests for a graph without rows
runs, and `pastEdge` haplotypes drop silently from the drawing. Not checked:
whether a window with rows draws such an insertion as no branch when its
carrier is in a row. A first-time reader also could not tell "no change" from
"no change of 1 kb or more" in the straight line.

Any line for them is a visible change: BEFORE/AFTER to the owner first.

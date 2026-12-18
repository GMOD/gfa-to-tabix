---
name: jb2hubs-rare-only-windows-silent
description: A pangenome-page window whose only changes are too rare for a row (ACTB, HBB, BRCA1, GAPDH typed) shows its heading and launch and nothing else. Filed 2026-12-18 beside the quiet-window note (jb2hubs branch quiet-window).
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

The quiet-window note does not cover them: it is withheld wherever any
haplotype has a change at the floor. `checkPangenomeGraphs`' row rule would
fail such a window ("shows no rows, though 0 of 462 … are in no row"), which is
why GAPDH is held only to the note there.

Any line for them is a visible change: BEFORE/AFTER to the owner first.

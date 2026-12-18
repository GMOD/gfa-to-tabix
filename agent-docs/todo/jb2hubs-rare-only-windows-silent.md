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

`checkPangenomeGraphs`' row rule fails such a window ("shows no rows, though 0
of 462 … are in no row"), and on main it fails unlisted SRGAP2: the page draws
no panel where the only row is the reference's, and `mapShown` waits for
`.ui-lanes, .ui-refused, .ui-no-graph`, none of which comes. The fix belongs in
the check: a window whose only row is the reference's expects no panel.

Any line for them is a visible change: BEFORE/AFTER to the owner first.

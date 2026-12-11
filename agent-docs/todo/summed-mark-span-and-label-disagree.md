---
name: summed-mark-span-and-label-disagree
description: At a site under 1 kb, a summed structural-forms mark's bar and its label measure different things, so "repl 7bp->63bp" draws 94 bp wide and "repl 86bp->4bp" 52 bp.
metadata:
  repo: graph-walks
---

`siteChange` in `structuralForms.ts` takes `refStart`/`refEnd` from the pieces
that reach the floor alone, and `refLength`/`altLength` from every piece at the
site. A bar is therefore wider than its label where unchanged reference lies
between pieces, and narrower where small pieces lie outside it.

Seen at HPRC chr1:108,374,700-108,375,000, where a naive reader called the
widths broken.

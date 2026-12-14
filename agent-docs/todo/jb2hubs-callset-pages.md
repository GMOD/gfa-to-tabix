---
name: jb2hubs-callset-pages
description: jb2hubs' callset-sourced pangenome pages (the six species with no walk file) keep size ranges no sweep holds, never name a cattle gain an insertion because cattle's REF keeps its anchor base, and draw a bar's width as the site's span while the label states the net size; no claims sweep renders these pages.
metadata:
  repo: jb2hubs, graph-walks
---

# Callset pages

No sweep route renders a callset page, so none of the claims below is held;
the HPRC page has read only walks since 11 December. A route that renders
one callset page is what lets them be checked (`claims-sweep.md`).

jb2hubs eb61635b removed the rest of what walk pages dropped on 9 December:
the rare fold and "another change" (`minCarriers` is 1 at every callset
dataset's 11 to 47 haplotypes, and no published sidecar holds a `~` or a
`_`), "another route", and the row hover "N versions grouped here". All 40
callset examples read as before.

## Size ranges

- A callset row still groups forms whose major changes are alike and names
  each change by its members' range ("66–73 kb longer" at PSTOL1). Each end is
  a member form's sidecar state, so the range holds by construction; a sweep
  route over a callset page would check it

## Cattle's REF keeps its anchor base

- A callset change is an insertion only at a 0 bp REF; cattle's vg-built
  sidecar REF includes the VCF anchor base, so no cattle gain is named an
  insertion and KIT's 6.9 kb ancestral sequence draws as a "longer" tick
- Safe as is (it says nothing false); trim the anchor base at sidecar build,
  check the other datasets' sidecars do the same, and rebuild

## A bar's width is its site, not its size

- Callset marks draw over the record's REF span; the label is the net change,
  rounded to two figures in the sidecar
- A first-time reader (11 December) read width as size on tomato CSR ("260 bp
  longer" over ~940 bp), Arabidopsis RPS5 ("6.1 kb longer" over ~4 kb), rice
  qSW5 (no-deletion and 950 bp deletion rows draw the same block) and cattle
  KIT
- graph-walks' summed structural-forms marks do the same: since 5ce5596 a
  summed mark's bar spans every piece its label counts, so it is wider than
  the label's reference length wherever unchanged reference lies between
  pieces ("repl 7bp->63bp" over 94 bp at HPRC chr1:108,374,700-108,375,000)
- Decide: a mark whose width states nothing (a fixed-width tick at the site,
  size in the label and hover), or say in the key that a bar spans the site.
  Show before/after first

---
name: jb2hubs-callset-pages
description: jb2hubs' callset-sourced pangenome pages (the seven species with no walk file) still show claims walk pages dropped ("another change", "N versions grouped here", size ranges), can put "another change" on a haplotype that matches GRCh38, never name a cattle gain an insertion because cattle's REF keeps its anchor base, and draw a bar's width as the site's span while the label states the net size; no claims sweep renders these pages.
metadata:
  repo: jb2hubs, graph-walks
---

# Callset pages

No sweep route renders a callset page, so none of the claims below is held;
the HPRC page has read only walks since 11 December. A route that renders
one callset page is what lets the removals here be checked
(`claims-sweep.md`).

## Grouping walk pages dropped on 9 December

- Callset pages keep "another change", "N versions grouped here, differing by
  smaller changes" and size ranges. Decide per claim: hold it against the
  callset, or remove it as on walk pages
- The callset reader's rare fold folds no state at `minCarriers` 1, which
  every dataset that reads a sidecar has (11 to 47 haplotypes), unless a
  sidecar file itself carries a rare state, unchecked; if none does, the fold
  and "another change" are dead on every page and go
- The reader still handles `_`, "another route" (`PLACED_STATE`, the
  `bypassed` mark, its key text), which only HPRC's sidecar wrote and no page
  reads since jb2hubs 6ab1fef4: remove it with its claims strings

## "Another change" on a haplotype with no change

- `pangenomeSvStates.ts`, the form key: a state that is not in `site.common`,
  not missing and not placed becomes `OTHER_STATE` where the site's majority
  is missing, and `OTHER_STATE` draws as the `rarer` mark
- If the reference state is under `minCarriers` there, a haplotype matching
  GRCh38 gets the mark, whose hover says "Another change here that this row
  does not name". Read from the code on 9 December, seen on no page
- Find a window that shows it, or prove the reference state cannot be rare
  where the majority has no call. Moot if the rare fold goes as above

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

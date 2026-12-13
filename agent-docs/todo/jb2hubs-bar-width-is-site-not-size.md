---
name: jb2hubs-bar-width-is-site-not-size
description: On jb2hubs callset pages a row's bar spans the site's reference span while its label states the net size change, so a reader takes width as size (tomato CSR "260 bp longer" over ~940 bp; rice qSW5's no-deletion and 950 bp deletion rows draw the same block). Found by a first-time-reader review on 11 December.
metadata:
  repo: jb2hubs
---

# A bar's width is its site, not its size

- Callset marks draw over the record's REF span; the label is the net
  change, rounded to two figures in the sidecar
- A first-time reader read width as size on tomato CSR, Arabidopsis RPS5
  ("6.1 kb longer" over ~4 kb), rice qSW5 and cattle KIT
- graph-walks' summed structural-forms marks do the same: since 5ce5596 a
  summed mark's bar spans every piece its label counts, so it is wider than
  the label's reference length wherever unchanged reference lies between
  pieces ("repl 7bp->63bp" over 94 bp at HPRC chr1:108,374,700-108,375,000)
- Decide: a mark whose width states nothing (a fixed-width tick at the
  site, size in the label and hover), or say in the key that a bar spans the
  site. Show before/after first

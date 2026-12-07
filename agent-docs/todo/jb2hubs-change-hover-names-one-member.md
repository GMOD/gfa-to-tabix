---
name: jb2hubs-change-hover-names-one-member
description: A change's hover on the pangenome page names one haplotype's sizes ("1.46 kb replaced by 1.55 kb: 18 of 450") for a row whose haplotypes carry 1.27-2.08 kb, as the row's own label says; the hover should name the same range.
metadata:
  repo: jb2hubs
---

# A change's hover names one member's sizes

A form groups haplotypes whose net change agrees, and its mark carries the
members' spread. The row label names the spread (`rangedName`), but the
mark's hover uses `plainName` (`PangenomeMap.tsx` `changeTitle`), the sizes
of the one mark the state was built from, and counts every carrier against
them.

- chr5:181,449,000, read over 181,404,988-181,454,988: the row "1.27-2.08 kb
  replaced by 1.37-2.17 kb" (18 haplotypes) hovers "1.46 kb replaced by
  1.55 kb". HG03521#2 in that row replaces 2,079 bp
  (181,449,442-181,451,521) with 2,173 bp; read over a 100 kb window its own
  row says "2.08 kb replaced by 2.17 kb".
- chr2:242,010,013, HG01940#2 replaces 333 bp with 1,803 bp; its row hovers
  "332 bp replaced by 1.72 kb" in one read and "332 bp replaced by 1.63 kb" in
  the shifted one.
- Most cases differ by rounding ("6.8 kb insertion" where the walk inserts
  6.79 kb), some by a third or more.
- The gate's `row:size` check (`claims-sweep/hubs.mjs` `ownSizes`) holds each
  hover to each of its row's haplotypes, summing that haplotype's own
  length-changing departures at the site. In every group at least one member
  matches the hover exactly, so the sum is computed as the page computes it.

## Proposed fix

- Name the hover's change with `rangedName(m, [m])`, the mark's own spread,
  as the row label does; then update `ownSizes` to accept a member whose
  sizes lie in the stated range.

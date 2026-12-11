---
name: claims-sweep-unseen-page-states
description: What the claims sweep of jb2hubs' pangenome page never renders or holds: the named-allele box and its carrier counts, mark colours against their titles, the callset source, clicked rows, loading and error states, the deployed bundle, the windows users open, the share left in no row, any dataset but HPRC on GRCh38, the abridged haplotypes themselves, and untriaged reds on plant windows outside the gate.
metadata:
  repo: gfa-to-tabix
---

# Page states the sweep does not see

The forms route renders the page's own components for every read
(`hubsPage.mjs`), lists each string in `templates.tsv`, and holds every number
of the rows, the rows that count the rest, the headline and the reading
sentence to the walk file's departures (`hubsTruth.mjs`, sharing no code with
the page). A sweep fails on a page template seen with a number nothing holds.
What it does not reach:

- Named alleles: the cited-allele box and `carriersHere` are in no gate
  window, and they are the numbers most likely to be quoted
- Words and marks: "deletion", "not aligned" and the key are unheld, as are
  bar colours; `templates.tsv` lists `span.ui-mark.replacement` titled
  "{bp} deletion" and "{bp} insertion"
- States: the callset source, a clicked row, the loading lines, the box's
  error line and a drawing's timeout are not rendered; the sweep reads a
  server render with stubs, not the deployed bundle
- Abridged haplotypes: the abridged fold's count is held only to the
  haplotypes it lists (`consistency:pageAbridged`), and the graph's "{gene} ·
  N of {bp}" to the annotation's length and the drawn window
  (`consistency:pageGenes`). Holding each listed haplotype as abridged needs a
  walk-file read with `unabridged: 'none'`, the read the page itself makes, so
  it would not be independent of it
- Windows: featured examples and gene loci at several widths are not the
  gate's windows. The template list was built from the gate's and the plants'
  windows; the scheduled full sweep will find more
- Reds on plant windows outside the gate, against jb2hubs truth-fixes-now (9
  December), untriaged: chr7:73.08 Mb read at 100 kb and at 50 kb shifted left
  ("28 kb insertion" 32 and 37 where 35–40 and 40 hold it alone), chr2:242.0
  Mb (rows below their holders: "13–14 bp replaced by 1.27–2.03 kb" 24 where
  25 hold it, "332–333 bp replaced by 1.59–1.93 kb" 20 where 22–23 do,
  shifted left "3.59–3.92 kb replaced by 35–352 bp" 11 where 19 do and
  "2.29–3.92 kb replaced by 443 bp–2.58 kb" 16 where 18–41 do, shifted right
  "2.3 kb replaced by 434 bp" 56 where 57 do; "1 bp replaced by 1.01–1.02 kb"
  names HG01109#2, whose 2.69 kb replaced by 6.39 kb the row does not mark),
  and chr22:50.78 Mb at half width ("84 bp replaced by 456 bp, other change"
  11 with "2 versions" where 34–39 hold its changes and 3 are surely apart).
  jb2hubs b5ee72f has since rewritten rows from each haplotype's own changes;
  rerun these windows before triaging
- Usefulness: nothing measures the share of haplotypes in no row (47% at
  chr1:146.95 Mb)
- Datasets: `EXCLUDED = ['CHM13#']` and "GRCh38" are fixed in `hubsTruth.mjs`

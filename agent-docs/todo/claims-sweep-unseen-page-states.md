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
  December): chr7:73.08 Mb at 100 kb and at 50 kb shifted left, chr2:242.0
  Mb and chr22:50.78 Mb at half width. Their unshifted windows are now gate
  windows (`gate-windows.jsonl`), green on jb2hubs hubs-1211 6adcadf0 (a0edb13); the shifted
  reads (git history of this file has the counts) wait on the first
  scheduled sweep
- Usefulness: nothing measures the share of haplotypes in no row (47% at
  chr1:146.95 Mb)
- Datasets: `EXCLUDED = ['CHM13#']` and "GRCh38" are fixed in `hubsTruth.mjs`

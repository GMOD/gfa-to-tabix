---
name: claims-sweep-unseen-page-states
description: What the claims sweep of jb2hubs' pangenome page never renders or holds, from a 9 December review: the named-allele box and its carrier counts, mark colours against their titles (a replacement-coloured mark titled "{bp} deletion"), the callset source, clicked rows and error states, the deployed bundle as opposed to the server render, the windows users open (featured examples, gene loci), the share left in no row, and any dataset but HPRC on GRCh38.
metadata:
  repo: gfa-to-tabix
---

# Page states the sweep does not see

- Named alleles: the cited-allele box and `carriersHere` are in no gate
  window, and they are the numbers most likely to be quoted
- Words and marks: "deletion", "not aligned" and the key are unheld, as are
  bar colours; `templates.tsv` lists `span.ui-mark.replacement` titled
  "{bp} deletion" and "{bp} insertion"
- States: the callset source, a clicked row and error states are not rendered;
  the sweep reads a server render with stubs, not the deployed bundle
- Windows: featured examples and gene loci at several widths are not the
  gate's windows
- Usefulness: nothing measures the share of haplotypes in no row (47% at
  chr1:146.95 Mb)
- Datasets: `EXCLUDED = ['CHM13#']` and "GRCh38" are fixed in `hubsTruth.mjs`

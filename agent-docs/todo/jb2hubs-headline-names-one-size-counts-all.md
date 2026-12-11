---
name: jb2hubs-headline-names-one-size-counts-all
description: jb2hubs' headline "Largest common change: X, in N%" left the page with cf835c0a (7 December) because its count pooled every loosely similar change; what it needs before a screen reader hears the main change again.
metadata:
  repo: jb2hubs, gfa-to-tabix
---

# The headline's main change, before it returns

The old sentence named one size and counted every haplotype with a change
within 50 bp or 10% of it: at chr8:40,885,235-40,905,235 "5 bp replaced by
87 bp, in 100%" where 45 of 462 carried it. Study and evidence:
`claims-sweep/headline-share-study.mjs`,
`claims-sweep/results-20261207-headline-share.jsonl`. Git history of this
file holds the full account.

- Count it as the rows count it: a row's members over placed, worded like
  the row label, the same at every zoom
- Plant a fault for `row:headline-carriers` in `gate.sh`
- One technical and one user-view Fable review before the sentence returns

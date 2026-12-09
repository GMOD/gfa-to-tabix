---
name: claims-sweep-jb2hubs-strings-listed
description: jb2hubs' page strings are rendered, listed and, for every number the gate windows show, held to the walk file (hubsTruth.mjs) or, for the abridged count and the graph's gene note, to the page's own drawing and annotation; what remains is the states the render does not reach, the abridged haplotypes themselves, and the reds on plant windows outside the gate.
metadata:
  repo: gfa-to-tabix
---

# jb2hubs' strings: what the truth checks do not reach yet

The forms route renders the page's own components for every read
(`hubsPage.mjs`), lists each string in `templates.tsv`, and holds every number
of the rows, the rows that count the rest, the headline and the reading
sentence to the walk file's departures (`hubsTruth.mjs`, sharing no code with
the page). A sweep fails on a page template seen with a number that nothing
holds, and where a check its template names gave no verdict on the string.

Left to do:

- Red on jb2hubs main f4d3698 (todo/jb2hubs-rows-split-below-written-size.md,
  todo/jb2hubs-reading-sentence-ignores-rare-changes.md); jb2hubs
  truth-fixes-now passes the gate.
- The abridged fold's count is held only to the haplotypes it lists
  (consistency:pageAbridged), and the graph's "{gene} · N of {bp}" to the
  annotation's length and the drawn window (consistency:pageGenes). Holding
  each listed haplotype as abridged needs a walk-file read of the cut with
  `unabridged: 'none'`, the read the page itself makes, so it would not be
  independent of it.
- Red on plant windows outside the gate against truth-fixes-now, untriaged:
  chr7:73.08 Mb read at 100 kb and at 50 kb shifted left ("28 kb insertion"
  32 and 37 where 35–40 and 40 hold it alone), chr2:242.0 Mb (rows below
  their holders: "13–14 bp replaced by 1.27–2.03 kb" 24 where 25 hold it,
  "332–333 bp replaced by 1.59–1.93 kb" 20 where 22–23 do, shifted left
  "3.59–3.92 kb replaced by 35–352 bp" 11 where 19 do and "2.29–3.92 kb
  replaced by 443 bp–2.58 kb" 16 where 18–41 do, shifted right "2.3 kb
  replaced by 434 bp" 56 where 57 do; "1 bp replaced by 1.01–1.02 kb" names
  HG01109#2, whose 2.69 kb replaced by 6.39 kb the row does not mark), and
  chr22:50.78 Mb at half width ("84 bp replaced by 456 bp, other change" 11
  with "2 versions" where 34–39 hold its changes and 3 are surely apart).
- States the render does not reach: a clicked row, the loading lines, the
  box's error line, a drawing's timeout, the callset sidecar's answer where
  the walk forms are past their budget. The gate's windows hold no known
  allele, so `carriersHere` and the allele box are not listed yet.
- The list was built from the gate's and the plants' windows; the scheduled
  full sweep will find more templates to add.

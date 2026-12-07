---
name: claims-sweep-jb2hubs-strings-listed
description: jb2hubs' page strings are now rendered and listed (hubsPage.mjs, templates.tsv's holds column); what remains is truth checks for the templates held by nothing or by consistency alone, then failing the gate on those, and the page states the render does not reach.
metadata:
  repo: gfa-to-tabix
---

# jb2hubs' strings: truth checks for what is listed

The forms route renders the page's own components for every read
(`hubsPage.mjs`) and lists each string it shows or speaks in
`templates.tsv`, whose `holds` column says what holds each template's
numbers. A sweep prints the count of number-bearing templates by status.

Left to do:

- Truth checks for the templates marked `none`: each row's "N of M
  haplotypes" and the count and share columns (held to the walk file only by
  jb2hubs' `scripts/checkPangenomeGraphs.mjs`, by hand in a browser), "other
  combinations", "N with no call here" and its hover, `readingSentence`, the
  headline's left-out share, the abridged walks' "{hap}: N steps, X not
  loaded", "+N more" in row names.
- Then fail the gate on a number template that is `none` or
  `consistency-only` (`headlineShare`, `labelHovers`, `compareForms` for
  duplications, inversions and shifts, `foldScope`).
- States the render does not reach: a clicked row, the loading lines, the
  box's error line, a drawing's timeout, the callset sidecar's answer where
  the walk forms are past their budget. The gate's windows hold no known
  allele, so `carriersHere` and the allele box are not listed yet; the first
  sweep over an allele's window lists them.
- The list was built from the gate's and the plants' seven windows; the
  scheduled full sweep will find more templates (rarer row-title and
  reading-sentence forms) to add.

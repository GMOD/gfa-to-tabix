---
name: claims-sweep-loose-checks
description: A 9 December review of hubsTruth.mjs (branch hubs-truth) named checks that pass almost anything: row-versions held between 0 and 33, reading-apart passing whenever the page claims zero, reading-under blind to inversions, row-more a page-internal consistency listed as truth, sizes passing on any of three readings of one exemplar haplotype, and a loose reading switched on by the page's own disclaimers; plants sit on the easiest windows.
metadata:
  repo: gfa-to-tabix
---

# Checks that pass almost anything

- `row-versions`: "2 versions grouped here" held between 0 and 33 at
  chr1:146.95 Mb
- `reading-apart` passes whenever the page claims no rare structure
- `reading-under` ignores inversions
- `row-more` is agreement inside the page, listed as truth
- Sizes pass on any of three readings, against one exemplar haplotype
- The loose reading of a row follows the page's own words ("versions grouped
  here", a missing "exactly"), so adding a disclaimer loosens the check
- Plants sit on chr4 and half-width windows, not where bounds are loose: an
  `other` count off by one would pass at chr1
- `hubsTruth.mjs` has no tests of its own; only plants and agreement with the
  page show it right
- A stricter gate rule than "held by something": a claim's two bounds are
  equal, or its template is declared interval-valued with a reason
- Status word until raw VCF holds the sizes and the deletion and replacement
  words: decoder-consistent (see `claims-sweep-truth-independent.md`)

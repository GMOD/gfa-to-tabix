---
name: jb2hubs-page-wording-user-review
description: Wording and naming faults a first-time-reader review found on jb2hubs' pangenome page at chr1:146,949,995-146,999,994 on 9 December, outside the truth-fixes-now change: "4 not read whole here" is opaque, row names truncate the part that tells rows apart, "+2 more" hides a drawn deletion, the merged-row hover says little, and the reading sentence's "a structure here that fewer than 1% share" is a frequency held only loosely.
metadata:
  repo: jb2hubs
---

# Wording a first-time reader stumbled on

- "4 not read whole here": suggested "4 with a change cut off at the window's
  edge"
- Three rows start "5.63 kb" or "5.18 kb replaced by…" and truncate before the
  part that differs
- "114 bp replaced by 14.2 kb +2 more" draws a red deletion that neither the
  name nor the hover names
- "{n} versions grouped here, not identical in structure": suggested "{n}
  forms that read the same are counted together"
- "{n} has a structure here that fewer than 1% share" (reading sentence, no
  floor stated): held between 0 and 1 at chr5, seen on no real window
- The share in no row is 40% at this window after rows merge by name
- `pangenomeLinks.ts`: "Here the haplotypes share one structure, so the graph
  branches only for rarer changes." still says "rarer"; no gate window shows
  it

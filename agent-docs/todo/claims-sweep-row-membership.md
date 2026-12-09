---
name: claims-sweep-row-membership
description: The claims sweep holds a jb2hubs row's count between two bounds, which cannot see haplotypes swapped between rows; a 9 December review asks for an exact member check (the checker writes each haplotype's changes from the walk file and compares each row's member set) and rules on four changes a triage agent proposed to `holds` in hubsTruth.mjs, two of which loosen it.
metadata:
  repo: gfa-to-tabix
---

# Hold a row's members, not its count between bounds

- A dump of members per row (`rows.mjs` in the session scratchpad
  `row-holders-agent/`, about 40 lines) showed 16 haplotypes with a 5-8 kb
  insertion inside chr2:242.0 Mb's "not aligned" row, which count bounds pass
- Needs a member list per row from the page (hidden), the plants re-proved,
  and `expected-red.tsv` rows for what it turns up
- The proposed copy (`ada:~/work/row-holders/claims-sweep-x/hubsTruth.mjs`)
  does not land as a set: on the same page it took row-count claims held
  exactly from 23 to 11 of 67 and turned chr7's and chr2's known-false rows
  green
- Ruling per change to `holds`:
  - strict `at(span)` with `slackOf(c, false)`: a correction, take it (its
    `loose ?` arm is dead code)
  - "another change" not held to rarity: the strict half is a correction; the
    loose half tests every change, not those the named marks leave
    unaccounted, and lets any split pass
  - the 1 kb gate on the second accounting clause: account by shared
    departures instead
  - crossing runs out of the strict reading: hold both sides with
    `f.pastEdge`, as the reference row does
- chr7:73.08 Mb and chr2:242.0 Mb rows are false until graph-walks
  `rare-states` is released (`structural-forms-rare-states-release.md`)

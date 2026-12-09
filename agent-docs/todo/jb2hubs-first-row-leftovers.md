---
name: jb2hubs-first-row-leftovers
description: What a 9 December review of jb2hubs' first row "No change of 1 kb or more" left open, each agreed by page and checker: same-length stretches never join each other or a neighbouring deletion (600 bp replaced twice 10 bp apart sits in the first row), small and large pieces never join, the same run can read differently in two windows, the spoken headline's share counts haplotypes not read whole, and "read in full" has no referent on screen.
metadata:
  repo: jb2hubs
---

# After the first row's rename

- First row though 1.2 kb is gone or replaced: 600 bp replaced by 600 bp
  twice 10 bp apart; a 600 bp deletion 10 bp from 600 replaced by 600; a
  600 bp deletion beside under-50 bp deletions totalling 520 bp (the size
  classes never join; by reading the code)
- A haplotype unaligned over a stretch most others are also unaligned to is
  in the first row (`walkedByMost`)
- One run, two windows: 1.2 kb replaced by 1.1 kb with 700 bp replaced by
  100 bp 30 bp on reads "1.2 kb replaced by 1.1 kb" where the window holds
  both and "1.9 kb replaced by 1.2 kb, starting before this window" where it
  touches only the second
- The spoken headline divides by placed haplotypes including those not read
  whole (79% where up to 84% is true, on a hand-built input)
- "Every haplotype read in full here has a change of 50 bp or more": the rows
  say "not read whole", and "read" suggests sequencing reads
- Summed runs that may be misread: a 950 bp inversion with a 60 bp insertion
  10 bp on reads "~950 bp replaced by 1 kb"; chr22:50.79 Mb has 143 newly
  listed runs such as 65 bp replaced by 53 bp in two pieces
- Checker: `first-row` restates the page's rule in separate code; haplotypes
  in "in no row above" are held only by `row-members`

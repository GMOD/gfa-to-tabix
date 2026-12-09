---
name: jb2hubs-reference-row-name-is-a-criterion
description: jb2hubs' first row reads "Each change gains or loses under 1 kb" and counts only haplotypes with an empty change list, though haplotypes in other rows satisfy the same words (a 40.4 kb stretch replaced by 39.6 kb nets 800 bp; chr1:146.95 Mb's "2.6 kb replaced by 2.6 kb"), so the row and the headline undercount what they name; found by a 9 December review with synthetic input, on main and on rows-as-written alike.
metadata:
  repo: jb2hubs
---

# The reference row's name holds for haplotypes outside it

- Synthetic: one haplotype replacing 40,400 bp by 39,600 gets a row of its
  own; the headline says 83% where 89% satisfy "each change gains or loses
  under 1 kb"
- Under "haplotypes with exactly these", "GRCh38's structure" includes a
  999 bp stretch replaced by 960 bp, listed nowhere (`UNMARKED_SIDE_BP`)
- One candidate: list a joined run where it has a side at the floor, and name
  the first row "no change of {floor} or more", so the name is exactly the
  empty list; measure how many rows that adds before choosing

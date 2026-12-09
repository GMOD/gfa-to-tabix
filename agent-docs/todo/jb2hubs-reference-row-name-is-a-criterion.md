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
- 9 December, measured on 27 windows and prototyped on jb2hubs branch
  `first-row-name` (de3fffe, worktree `.claude/worktrees/first-row`): a run
  whose pieces are each under the floor but whose joined side reaches it is
  listed whole, a stretch replaced by one of the same length is listed, and
  the first row is "No change of 1 kb or more" (50 bp at that floor), which
  is exactly the empty list. Rows change in 3 windows, 10 haplotypes leave a
  first row, none join. Listing by net only would move 153 haplotypes into
  first rows, GSTM1's row of 82 among them; no plain exact wording exists for
  today's rule
- The heading becomes "haplotypes" everywhere ("with exactly these"
  overclaimed at a 50 bp floor)
- To land: rebase over the edge-read change; the checker needs a first-row
  check in both directions (its `haplotypeMarks` check is net-based), the new
  templates and plants (net-only listing red at chr2:242.03 Mb; pieces
  dropped red on GSTM1)

---
name: structural-forms-rare-states-release
description: graph-walks branch rare-states (725ab8b, worktree .claude/worktrees/rare-states) pools rarer states that agree closely into one state, enforced by formContradictions' `unstood` kind; unreleased. A release needs every consumer green on the exact version, and at chr2:242.0 Mb and chr1:146.95 Mb it changes which haplotypes jb2hubs draws under "another change".
metadata:
  repo: graph-walks
---

# Release the rare-state pooling

- chr1:146,949,995-146,999,994: six haplotypes replacing 5,629 bp by
  15.0-15.1 kb leave `~` for one state; chr2:242,008,877-242,108,877: 17 leave
  `~` in three states; seven other windows unchanged
- Promotion uses `agreesClosely` (a tenth, or the key's last figure), not the
  floor; promoted haplotypes leave `rareCarriers`
- jb2hubs no longer states a frequency for the mark, so its page stays true
  either way; the plugin's form rows gain the pooled states
- Related: `structural-forms-kind-flip-rarer.md`,
  `structural-forms-read-alike-twins.md`
- 1859196: two marks are at one place where they overlap and their starts and
  ends lie under `joinBp` apart, in mark sharing, place-making, folding and
  the checker; chr7:73.08 Mb's three with a 52 bp insertion nine bases on
  join the "28 kb insertion" state (35 haplotypes)
- 725ab8b: a run past a window edge makes the R under it no call only where
  it has a side at the floor or its walks are read less than `joinBp` past
  its far end; chr2:242.0 Mb: 24 haplotypes leave no call (220 to 196)
- Before a release, review: greedy promotion regroups when the left-over
  pool changes (chr2's `r+8600` of 5 became `r+8100` of 8 and two went back
  to `~`), so rows may shift between zoom reads; point insertions a few bp
  apart stay separate places; at a 50 bp floor the 500 bp edge runs still
  make no call. The claims gate has not been run on these two commits

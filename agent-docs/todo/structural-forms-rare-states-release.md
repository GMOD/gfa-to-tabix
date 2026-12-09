---
name: structural-forms-rare-states-release
description: graph-walks branch rare-states (5fb9185, worktree .claude/worktrees/rare-states) pools rarer states that agree closely into one state, enforced by formContradictions' `unstood` kind; unreleased. A release needs every consumer green on the exact version, and at chr2:242.0 Mb and chr1:146.95 Mb it changes which haplotypes jb2hubs draws under "another change".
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

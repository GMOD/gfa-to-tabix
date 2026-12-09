---
name: 2026-12-07-page-truth
description: jb2hubs' walk pages draw exact rows (a row is the haplotypes whose own changes read the same, two-figure sizes) and read a change that crosses the window's edge whole (jb2hubs 73256d1, release 20261209T205301Z) and the claims sweep on gfa-to-tabix main holds every drawn row's members to the walk file over 17 gate windows; what is out is two prototypes waiting to land (the first row's name, a mark for same-size replacements) and the follow-ups filed in todo/.
---

# Exact rows are live: what is still out

- Results pages (published from the `~/.claude2` config):
  https://claude.ai/artifact/BJU5YBhv9Dc2k3Y1aBzqWa (every locus, before and
  live), https://claude.ai/artifact/15oLjwEy6gXiLRnK7DQHHF (the proposal),
  https://claude.ai/artifact/9Tju4WfWsAejgkNeXoXCNr (the morning's fixes)
- Outside references for the owner's concern that the rows are ad hoc
  variant calling: the raw-VCF comparison over the featured loci (56 of 74
  rows by named members, none contradicted;
  `todo/claims-sweep-truth-independent.md`,
  `todo/jb2hubs-haplotypes-left-out-of-rows.md`) and
  `reference/jb2hubs-allele-frequencies-vs-callsets.md`; assembly-based
  calls on shared samples (HGSVC) are the next source
- Waiting to land, in this order, each rebased over the last: jb2hubs
  `first-row-name` (de3fffe; needs the checker's first-row check, then one
  review; `todo/jb2hubs-reference-row-name-is-a-criterion.md`); jb2hubs
  `equal-pairs` (2e7ea3c; a new mark, shown to the owner on
  https://claude.ai/artifact/Pbymk97WwBXsXDvv8cXAQx, held if they object;
  `todo/jb2hubs-equal-size-pairs.md`)
- Then: `todo/jb2hubs-edge-read-leftovers.md`,
  `todo/jb2hubs-haplotypes-left-out-of-rows.md`
- What two expert seats would want beyond truth:
  `ideas/waiting-on-a-call/jb2hubs-expert-seats-review.md`
- graph-walks `rare-states` (four commits, unreleased):
  `todo/structural-forms-rare-states-release.md`; the page no longer reads
  gfa-tabix's states, only who is placed, the floor and `haplotypeMarks`
- Worktrees to remove (all landed or superseded; look before deleting):
  gfa-to-tabix `.claude/worktrees/hubs-truth`, `rows-members`, `edge-read-check`; jb2hubs
  `truth-fixes-now`, `rows-as-written`, `edge-read`, `row-holders` (rejected),
  `truth-fixes` (superseded)

---
name: 2026-12-07-page-truth
description: jb2hubs' walk pages draw exact rows (a row is the haplotypes whose own changes read the same, two-figure sizes) and read a change that crosses the window's edge whole (jb2hubs 3fd15a6, release 20261209T222507Z); the first row is "No change of 1 kb or more" and the claims sweep on gfa-to-tabix main holds every drawn row's members to the walk file over 18 gate windows; what is out is the same-size replacement mark being made landable, the gfa-tabix 13.4.0 release waiting on its consumers' bandage-core, and the follow-ups filed in todo/.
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
- Being made landable: jb2hubs `equal-pairs` (a grey outline for a stretch
  replaced by about as much sequence; shown to the owner on
  https://claude.ai/artifact/Pbymk97WwBXsXDvv8cXAQx, who said to land what I
  am happy with); it needs the checker's own pairing, then one review
  (`todo/jb2hubs-equal-size-pairs.md`)
- gfa-tabix 13.4.0 (graph-walks `rare-states`, reviewed, consumers green):
  waits only on the plugin and panbandage moving to bandage-core 27.2.2 or
  later so `scripts/claims-gate.sh` is green
  (`todo/structural-forms-rare-states-release.md`)
- Then: `todo/jb2hubs-edge-read-leftovers.md`, `todo/jb2hubs-first-row-leftovers.md`,
  `todo/jb2hubs-haplotypes-left-out-of-rows.md`
- What two expert seats would want beyond truth:
  `ideas/waiting-on-a-call/jb2hubs-expert-seats-review.md`
- graph-walks `rare-states` (four commits, unreleased):
  `todo/structural-forms-rare-states-release.md`; the page no longer reads
  gfa-tabix's states, only who is placed, the floor and `haplotypeMarks`
- Worktrees to remove (all landed or superseded; look before deleting):
  gfa-to-tabix `.claude/worktrees/hubs-truth`, `rows-members`, `edge-read-check`, `first-row-check`; jb2hubs
  `truth-fixes-now`, `rows-as-written`, `edge-read`, `first-row`, `row-holders` (rejected),
  `truth-fixes` (superseded)

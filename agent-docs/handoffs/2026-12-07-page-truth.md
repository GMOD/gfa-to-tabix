---
name: 2026-12-07-page-truth
description: jb2hubs' walk pages draw exact rows held by member to the walk file, on bandage-core 28.0.1 and @gmod/gfa-tabix 13.4.0 (jb2hubs 66837d0, release 20261210T020255Z); every consumer of the walks stack is on the latest packages; what is out is the follow-ups filed in todo/ and one held dependency in ggbandage.
---

# The page-truth thread: what is still out

- Live on jb2hubs (six releases, 9-10 December): text fixes, exact rows, a
  second read for changes crossing the window's edge, the first row "No
  change of 1 kb or more", a grey outline for a stretch of about the same
  length, and the move to bandage-core 28.0.1 and gfa-tabix 13.4.0. The
  deploy gate sweeps 22 windows from gfa-to-tabix main
- Results pages (published from the `~/.claude2` config):
  https://claude.ai/artifact/WFLjCAn986fPaDVsKMQuJR (drawings on core 28),
  https://claude.ai/artifact/Pbymk97WwBXsXDvv8cXAQx (the outline mark),
  https://claude.ai/artifact/BJU5YBhv9Dc2k3Y1aBzqWa (exact rows, every
  locus), https://claude.ai/artifact/9Tju4WfWsAejgkNeXoXCNr (the first fixes)
- @gmod/gfa-tabix 13.4.0 is released; the plugin, BandageJS (demo
  redeployed), bandage-core main and ggbandage are on it and on bandage-core
  28.0.1; gfa-to-tabix's gate stack too
- Held: ggbandage keeps @jbrowse/graph-fmmm-layout at 1.0.2 by an override
  from 29 November; 1.1.0 moves nodes in some R figures and nobody has seen
  them. tubemap-core 6.0 to 6.3 changed how the tube map draws in the plugin
  and the demo, with no before and after pictures taken
- The owner's concern that the rows are ad hoc variant calling: outside
  references are the raw-VCF comparison (56 of 74 rows by named members,
  none contradicted; `todo/claims-sweep-truth-independent.md`,
  `todo/jb2hubs-haplotypes-left-out-of-rows.md`) and
  `reference/jb2hubs-allele-frequencies-vs-callsets.md`; assembly-based
  calls on shared samples (HGSVC) are the next source
- Follow-ups, one per file in todo/: `jb2hubs-edge-read-leftovers.md`,
  `jb2hubs-first-row-leftovers.md`, `jb2hubs-outline-mark-leftovers.md`,
  `jb2hubs-haplotypes-left-out-of-rows.md`,
  `bandage-core-deletion-key-on-skip-arches.md`,
  `structural-forms-after-13-4.md`, `claims-sweep-loose-checks.md`,
  `claims-sweep-unseen-page-states.md`,
  `jb2hubs-callset-rows-unprovable-claims.md`
- What two expert seats would want beyond truth:
  `ideas/waiting-on-a-call/jb2hubs-expert-seats-review.md`
- Worktrees to remove (all landed or superseded; look before deleting):
  gfa-to-tabix `.claude/worktrees/hubs-truth`, `rows-members`,
  `edge-read-check`, `first-row-check`, `equal-pairs-check`, `core-28-check`;
  jb2hubs `truth-fixes-now`, `rows-as-written`, `edge-read`, `first-row`,
  `equal-pairs`, `core-28`, `row-holders` (rejected), `truth-fixes`
  (superseded); graph-walks `rare-states`

---
name: 2026-12-07-page-truth
description: jb2hubs' walk pages draw exact rows held by member to the walk file, on bandage-core 28.0.2 and @gmod/gfa-tabix 13.4.0 (jb2hubs ca3f13d0, release 20261210T032140Z); every consumer of the walks stack is on the latest packages; what is out is the follow-ups filed in todo/.
---

# The page-truth thread: what is still out

- Live on jb2hubs (six releases, 9-10 December): text fixes, exact rows, a
  second read for changes crossing the window's edge, the first row "No
  change of 1 kb or more", a grey outline for a stretch of about the same
  length, the move to bandage-core 28.0.1 and gfa-tabix 13.4.0, then 28.0.2
  with the site's packages at their latest. The deploy gate sweeps 22
  windows from gfa-to-tabix main
- Results pages (published from the `~/.claude2` config):
  https://claude.ai/artifact/RKXCj6ogRxLvkytYU4H5AF (reshoot on the latest
  packages, the RHD linear-layout fix),
  https://claude.ai/artifact/WFLjCAn986fPaDVsKMQuJR (drawings on core 28),
  https://claude.ai/artifact/Pbymk97WwBXsXDvv8cXAQx (the outline mark),
  https://claude.ai/artifact/BJU5YBhv9Dc2k3Y1aBzqWa (exact rows, every
  locus), https://claude.ai/artifact/9Tju4WfWsAejgkNeXoXCNr (the first fixes)
- Released 9-10 December: graph-fmmm-layout 1.1.1 (natural sort in the
  linear layout, RHD left to right again), bandage-core 28.0.2 and plugin
  11.5.0 (JBrowse hosts at 5.0.0-beta.25, tubemap-core 6.3.0), rehosted at
  jbrowse.org. BandageJS (demo redeployed), ggbandage, ggtubemap, haplotubemap
  (Pages redeployed), graph-walks, graph-fold, graph-stress-layout and
  gfa-to-tabix's crates and gate stack are on their latest. Every figure was
  reshot against the previous release; only the tube map's back-to-front
  walks and RHD's linear layout draw differently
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

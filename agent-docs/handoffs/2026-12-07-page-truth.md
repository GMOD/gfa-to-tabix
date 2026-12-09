---
name: 2026-12-07-page-truth
description: jb2hubs' walk pages now draw exact rows (a row is the haplotypes whose own changes read the same, two-figure sizes; jb2hubs 57e8bd7, release 20261209T185213Z) and the claims sweep on gfa-to-tabix main holds every drawn row's members to the walk file over 15 gate windows; what is out is a raw-VCF comparison over the featured loci and the follow-ups filed in todo/.
---

# Exact rows are live: what is still out

- Results pages (published from the `~/.claude2` config):
  https://claude.ai/artifact/BJU5YBhv9Dc2k3Y1aBzqWa (every locus, before and
  live), https://claude.ai/artifact/15oLjwEy6gXiLRnK7DQHHF (the proposal),
  https://claude.ai/artifact/9Tju4WfWsAejgkNeXoXCNr (the morning's fixes)
- Running when this was written: a raw-VCF comparison of the rows and allele
  cards over the 12 featured loci, chr7:73.08 Mb and chr2:242.0 Mb (scripts
  `~/src/walks8-evidence/vcf-truth-20261209/`, `ada:~/work/vcf-truth/`);
  file its result under `todo/claims-sweep-truth-independent.md`
- The owner's concern that the rows are ad hoc variant calling: outside
  references so far are that VCF check and
  `reference/jb2hubs-allele-frequencies-vs-callsets.md`; assembly-based calls
  on shared samples (HGSVC) are the next source if the VCF cannot settle a
  row
- Next builds, in order (owner left the order to me): read wider where a
  change crosses the window's edge
  (`todo/jb2hubs-read-wider-for-edge-changes.md`); one change for a deletion
  with a like-sized insertion beside it, which needs a new mark shown to the
  owner first (`todo/jb2hubs-equal-size-pairs.md`); the allele card's
  hand-written panel count (`todo/jb2hubs-allele-card-in-panel-text.md`);
  the first row's name (`todo/jb2hubs-reference-row-name-is-a-criterion.md`)
- What two expert seats would want beyond truth:
  `ideas/waiting-on-a-call/jb2hubs-expert-seats-review.md`
- graph-walks `rare-states` (four commits, unreleased):
  `todo/structural-forms-rare-states-release.md`; the page no longer reads
  gfa-tabix's states, only who is placed, the floor and `haplotypeMarks`
- Worktrees to remove (all landed or superseded; look before deleting):
  gfa-to-tabix `.claude/worktrees/hubs-truth`, `rows-members`; jb2hubs
  `truth-fixes-now`, `rows-as-written`, `row-holders` (rejected),
  `truth-fixes` (superseded)

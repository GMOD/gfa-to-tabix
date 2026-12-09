---
name: 2026-12-07-page-truth
description: The page-truth fixes are live (jb2hubs 0df6dc8, release 20261209T152245Z) and the claims sweep that holds every number on the gate windows is on gfa-to-tabix main; rows still undercount on windows outside the gate, and the fix being prototyped is a simpler row: the haplotypes whose changes read identically (jb2hubs branch rows-as-written), shown to the owner before anything lands.
---

# Every printed number held to the walk file: what is still out

- Live: rows with the same written name are one row, "another change" states
  no frequency, the reading sentence names the haplotype and change it sets
  apart; results page https://claude.ai/artifact/9Tju4WfWsAejgkNeXoXCNr
  (published from the `~/.claude2` config)
- Row undercounts on chr22:50.78 Mb, chr7:73.08 Mb and chr2:242.0 Mb are
  triaged: page faults, checker faults and two gfa-tabix faults (fixed on
  graph-walks `rare-states`, unreleased). The page fix on jb2hubs
  `row-holders` (2ace20d, 90023ab) was rejected by a Fable review: its join
  is not true by construction
- The review's end state is prototyped and measured on jb2hubs branch
  `rows-as-written` (ee50af4, 41ae4e1; switch `ROWS_WRITTEN_FIGURES`, 0 is
  today's grouping): a row is the haplotypes whose own changes read
  identically, sizes to two figures, no ranges, no "another change", no
  "N versions". Members matched an independent regrouping on 26 windows.
  Shown to the owner on https://claude.ai/artifact/15oLjwEy6gXiLRnK7DQHHF
  with a recommendation; waits on the owner's call on the direction
- If taken: an allele's name decides its row and a repeated name gains its
  place (GSTT1 and FCGR draw two rows of one name); a treatment for windows
  where most haplotypes fit no row (chr22:50.78 Mb half width, 89%); the
  checker compares member sets (`todo/claims-sweep-row-membership.md`); one
  fresh review and pictures of every featured locus before a deploy
- Raw-VCF check of chr1's rows is in: `todo/claims-sweep-truth-independent.md`
- Worktrees to remove once those two are in: gfa-to-tabix
  `.claude/worktrees/hubs-truth` (landed), jb2hubs `truth-fixes-now` (landed),
  `row-holders` (rejected) and `truth-fixes` (superseded, look before deleting)
- A new mark needs the owner's eyes before it ships:
  `todo/jb2hubs-same-length-replacement-mark.md`

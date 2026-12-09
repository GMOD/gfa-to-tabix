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
- The review's end state, being prototyped and measured on jb2hubs branch
  `rows-as-written` (nothing lands before the owner sees pictures): a row is
  the haplotypes whose own changes read identically as the page writes them,
  no ranges, no "another change", no "N versions"; the checker compares
  member sets (`todo/claims-sweep-row-membership.md`)
- Raw-VCF check of chr1's rows is in: `todo/claims-sweep-truth-independent.md`
- Worktrees to remove once those two are in: gfa-to-tabix
  `.claude/worktrees/hubs-truth` (landed), jb2hubs `truth-fixes-now` (landed),
  `row-holders` (rejected) and `truth-fixes` (superseded, look before deleting)
- A new mark needs the owner's eyes before it ships:
  `todo/jb2hubs-same-length-replacement-mark.md`

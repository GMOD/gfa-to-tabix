---
name: 2026-12-07-page-truth
description: The page-truth fixes are live (jb2hubs 0df6dc8, release 20261209T152245Z) and the claims sweep that holds every number on the gate windows is on gfa-to-tabix main; two agents' work is still out, the triage of rows that undercount on windows outside the gate (jb2hubs branch row-holders) and a raw-VCF check of the chr1 row counts.
---

# Every printed number held to the walk file: what is still out

- Live: rows with the same written name are one row, "another change" states
  no frequency, the reading sentence names the haplotype and change it sets
  apart; results page https://claude.ai/artifact/9Tju4WfWsAejgkNeXoXCNr
  (published from the `~/.claude2` config)
- Row undercounts on chr22:50.78 Mb, chr7:73.08 Mb and chr2:242.0 Mb
  (`todo/claims-sweep-jb2hubs-strings-listed.md`): an agent classifies each
  as page or checker fault and fixes the page on jb2hubs branch `row-holders`
  (worktree `~/src/jb2hubs/.claude/worktrees/row-holders`, from
  truth-fixes-now); checker changes it recommends are not yet made
- Raw-VCF check of chr1:146,949,995-146,999,994's rows: script in the session
  scratchpad `vcf-truth-agent/` and `ada:~/work/vcf-truth/`; file its result
  under `todo/claims-sweep-truth-independent.md`
- Worktrees to remove once those two are in: gfa-to-tabix
  `.claude/worktrees/hubs-truth` (landed), jb2hubs `truth-fixes-now` (landed)
  and `truth-fixes` (superseded, look before deleting)
- A new mark needs the owner's eyes before it ships:
  `todo/jb2hubs-same-length-replacement-mark.md`

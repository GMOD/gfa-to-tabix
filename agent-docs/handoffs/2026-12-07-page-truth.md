---
name: 2026-12-07-page-truth
description: Truth checks for every number jb2hubs' pangenome page prints (gfa-to-tabix branch hubs-truth) found two false claims on the live page; jb2hubs branch truth-fixes fixes them with before/after shots for the owner, then the page deploys and hubs-truth lands with the gate green, no expected-red rows.
---

# Every printed number held to the walk file

- gfa-to-tabix branch `hubs-truth` (worktree `.claude/worktrees/hubs-truth`):
  `hubsTruth.mjs` holds the page's numbers to each haplotype's departures;
  44 of 50 number templates on the gate windows truth-checked; the gate fails
  on a number template no check holds. Being tightened (one-sided checks,
  looseness tally, plants for the two real bugs) by a subagent
- Red on jb2hubs main f4d3698, confirmed in code and by an Opus vibe check:
  - chr5:117,449,724-117,499,723: "In the graph's 462 haplotypes here, each
    change gains or loses under 1 kb" while HG04115#2 deletes 2,877 bp;
    `compared` in `readingSentence` counts rare-state carriers
  - chr1:146,949,995-146,999,994: a row says 42 where 57 make its written
    changes; forms split by net size to two figures; "other combinations"
    hover says "no row above has"
  - unheld: gene lengths (annotation), abridged-walk chip numbers
- jb2hubs branch `truth-fixes` (worktree `~/src/jb2hubs/.claude/worktrees/truth-fixes`):
  a subagent fixes both and the chips, with before/after shots in the session
  scratchpad `truth-fixes/` and a manifest

## State, evening of 7 December

- hubs-truth 6b7615d: tightened (two-sided checks, looseness tally, 47
  plants); "other combinations" and "N versions" stay near-vacuous; chr22
  50.78 Mb reading-sentence counts untriaged (page 200 vs truth 202-208)
- truth-fixes (69d9a2f, 415eddc) fixed chr5 and chr1 but merging chr1's rows
  exposed six haplotypes (≥1%) under a "rarer change" hover; root cause is
  gfa-tabix keying states by net size to two figures
- Split: `truth-fixes-now` (chr5 sentence, hover, chips) to ship after the
  owner sees shots; graph-walks branch `rare-states` plans the root fix, then
  the page's row grouping follows

## Next

- Before/after artifact page to the owner (visible changes); land and deploy
  jb2hubs as the 7 December rollouts did (lint.yml on ada, ff main,
  `pnpm run deploy` on ada, live bundle check, check-pangenome-graphs)
- Then land `hubs-truth` with `gate-ada.sh --hubs` green on the new main;
  no expected-red rows (a claim false on screen gets none)
- Gene lengths: hold to the annotation or drop, owner's call if not clear
- Leftovers in todo/: `claims-sweep-jb2hubs-strings-listed.md`,
  `claims-sweep-truth-independent.md` (VCF truth), `claims-gate-windows-and-plants.md`,
  `jb2hubs-carrier-slack.md`

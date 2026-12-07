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

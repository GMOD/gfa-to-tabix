---
name: 2026-12-07-headline-count
description: jb2hubs' spoken headline stated false shares ("5 bp replaced by 87 bp, in 100%" where 45 of 462 carry it); the lead sentence is removed on jb2hubs branch no-lead-sentence, under Opus review in place of Fable, then land and deploy; the true count and the sentence's return come after.
---

# The headline's false count

- Finding and numbers: `agent-docs/todo/jb2hubs-headline-names-one-size-counts-all.md`
- The sentence is in the aria-live region only (`spoken` in
  `pangenomeProse.ts`, `SPOKEN_ONLY` in `PangenomeRegionBox.tsx`): screen
  readers hear it, the screen does not show it
- jb2hubs branch `no-lead-sentence` (worktree
  `~/src/jb2hubs/.claude/worktrees/no-lead-sentence`, not pushed) drops the
  "Largest common change" sentence; touched tests pass (46)
- An Opus review (the owner's interim for Fable) passed it: the inflated
  counts reach no other visible or spoken text (row hovers use `row.shares`,
  "carriers here" the rows' members, `PangenomeMap.tsx:325` only change keys);
  its doc fixes are on the branch (0eea4a27)
- A background agent lands and deploys it (same steps as the 7 December
  rollout); its report says the release id
- The claims sweep's `row:headline-carriers` (gfa-to-tabix e25d26c) is red on
  jb2hubs main 7eb787fd at chr8:40.89 Mb and chr17:26.85 Mb and passes with
  the branch's prose (`~/work/headline-share/{main,branch}.jsonl` on ada)

## Next

- Land: jb2hubs lint/tests as lint.yml runs them on ada, fast-forward main,
  deploy from ada (`gate.sh --hubs` runs in presync); check the live bundle
  has no "Largest common change"
- Then the todo above: a true carrier count (no 50 bp floor) and, if the
  sentence returns, a plant for `row:headline-carriers` in `gate.sh`
- `jb2hubs-carriers-vary-with-sites.md` says the count prints only in this
  sentence: with it gone, that todo closes or rewrites
- `jb2hubs-headline-share-vs-row-share.md` waits on the true count

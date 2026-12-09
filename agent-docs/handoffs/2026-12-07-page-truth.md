---
name: 2026-12-07-page-truth
description: Truth checks for every number jb2hubs' pangenome page prints (gfa-to-tabix branch hubs-truth) found false claims on the live page; after two Fable reviews on 9 December the page fix (jb2hubs branch truth-fixes-now) regroups rows that read alike and stops claiming a frequency for the "rarer" mark, so chr1 no longer waits on a library release; the gfa-tabix pooling fix (graph-walks branch rare-states) continues on its own merits.
---

# Every printed number held to the walk file

- gfa-to-tabix branch `hubs-truth` (worktree `.claude/worktrees/hubs-truth`):
  `hubsTruth.mjs` holds the page's numbers to each haplotype's departures; the
  gate fails on a number template no check holds
- Red on jb2hubs main f4d3698:
  - chr5:117,449,724-117,499,723: "each change gains or loses under 1 kb" of
    462 while HG04115#2 deletes 2,877 bp
  - chr1:146,949,995-146,999,994: a row says 42 where 57 make its written
    changes (rows split by a net size the name never shows)
  - unheld: gene lengths, abridged-walk chip numbers
- jb2hubs' deploy runs the claims gate from gfa-to-tabix main
  (`scripts/claimsGate.sh`), which fails on unlisted strings: the page and the
  sweep that lists its strings land together

## Decided 9 December, after a design review and a user-view review (Fable)

- chr1 is fixed on the page, not by waiting on gfa-tabix: rows with the same
  written name are one row; the "rarer change" mark becomes "other change"
  with no frequency claim (the library's rule is over the haplotypes left
  `~`, the hover's "fewer than 1% carry" was over everyone and stays
  unprovable); "other combinations" becomes "in no row above"; "also carry
  something rarer" and gene lengths in hovers go; the abridged fold gets its
  count back in plain words
- Dropping a number only to stop the gate asking is not a fix: a claim is
  held, or removed with its element
- The checker ties `holds` to verdicts a check produced, so a regex that
  stops matching is red
- graph-walks `rare-states` (07b1e98 and after): rare states that agree pool
  into one state; reviewer's changes taken (rule enforced in
  `formContradictions`, promotion on the relative term only, total tie order,
  promoted haplotypes leave `rareCarriers`). A release waits on the consumer
  gates and is not needed for the page's truth

## Next

- Gate green on the new page with no expected-red rows, then: before/after
  page to the owner, land `hubs-truth` and `truth-fixes-now` together,
  `pnpm run deploy` on ada, live bundle check
- Untriaged reds on plant windows (chr22:50.78 Mb, chr2:242.0 Mb,
  chr7:73.08 Mb) against the new page
- Leftovers in todo/: `claims-sweep-loose-checks.md`,
  `claims-sweep-unseen-page-states.md`, `claims-sweep-jb2hubs-strings-listed.md`,
  `claims-sweep-truth-independent.md` (VCF truth),
  `claims-gate-windows-and-plants.md`, `jb2hubs-carrier-slack.md`

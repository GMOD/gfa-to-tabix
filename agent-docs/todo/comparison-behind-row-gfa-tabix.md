---
name: comparison-behind-row-gfa-tabix
description: behind.tsv lets the comparison stay measured at @gmod/gfa-tabix 14.1.2 with 14.4.0 out, because 14.2.0 through 14.4.0 changed nothing the comparison times; re-measure at the next release that changes a cut, which needs the harness set up on ada again.
metadata:
  repo: gfa-to-tabix
---

# The comparison stays measured at @gmod/gfa-tabix 14.1.2

Taken 2026-12-16. `docs/comparison/results/behind.tsv` allows 14.1.2 behind
14.2.2 (14.2.0 until 2026-12-17, 14.2.1 until 2026-12-18), so the check in
`versions.yml`, run every Monday, passes `check-versions.py`.

- **No run is owed for 14.2.0.** The comparison times `getCutForRange`. Between
  the two tags the changes in `src/` are in the structural forms
  (`structuralForms.ts`, `formsCheck.ts`, `walkDepartures.ts` and, in
  `walkFile.ts`, the whole-forms read), which a cut doesn't call. No dependency
  changed, and eight 64 kb cuts of chr22, chrY and chr6 for four samples of
  the hosted HPRC file were the same from both versions
- **No run is owed for 14.2.1.** Its `src/` changes are in `walkDepartures.ts`
  and `runEvents` in `walkRuns.ts`, which only `getFormsForRange` and the
  forms checks call, not a cut
- **No run is owed for 14.2.2.** Its `src/` change is in `walkDepartures.ts`
  alone, which only the forms read calls, not a cut
- **No run is owed for 14.3.0.** It adds `getEvents` (`walkEvents.ts`) and
  lets `walkContainer.ts` read an `#events` directory and keep the raw
  `.idx` bytes; a cut reads the same units and its claims gate passed
- **No run is owed for 14.4.0.** Its `src/` changes are in `rgfaBed.ts`
  (`anchoredCut` drops alleles hanging outside the window and keeps moved
  stubs) and `gfaTabixFile.ts`'s rGFA cut, which writes `wb:i:1`; the
  comparison times only `WalkFile.getCutForRange`, which neither touches
- **No run is owed for 14.5.0.** It looks for an `nBp:i:` tag on each departure
  row and adds an `nBp` column to a cut's tables. Every cut, run, form and count
  of 81 random windows of the hosted HPRC file, 5 to 200 kb, was the same from
  14.4.2 and from it, and 69 cuts took 27.5 s and 27.2 s
- **At the next release, patch releases included,** the check fails again,
  since a row allows one exact pair. Read the diff the same
  way: if a cut doesn't change, update the row; if it does, re-measure and
  delete the row
- **A re-measurement starts from nothing.** `ada:~/work/gfaidx-compare` is gone,
  so `docs/comparison/scripts/setup.sh` has to fetch and build everything.
  `prepare.sh` keeps 50 GB free, and `times.sh` waits for a load under 3
- **gfa-to-tabix's row moved to 6.7.0 on 2026-12-24.** 6.7.0 adds `--walks
  --gaps`. Without it the file is the same bytes, which the tests hold
- **gfa-to-tabix's row moved to 6.3.0 on 2026-12-18.** 6.3.0 adds the
  `events` subcommand and moves FNV-1a into a shared function in `gfa.rs`;
  walk files and the index are the same bytes, which the tests hold, so
  nothing the comparison times changed

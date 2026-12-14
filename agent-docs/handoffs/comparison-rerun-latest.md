---
name: comparison-rerun-latest
description: Re-measuring docs/comparison with gfa-to-tabix 5.3.0 and @gmod/gfa-tabix 14.1.0. Scripts and interim results are on branch cmp-rerun; the whole run waits on ada for a quiet machine.
---

# Re-measuring the comparison with the latest versions

`docs/comparison/scripts/check-versions.py` runs in CI, and
`docs/comparison/results/behind.tsv` on main allows two lags until this
lands: gfa-to-tabix 5.0.0 behind 5.3.0 and the reader 9.1.0 behind 14.1.0.

State on 2026-12-13:

- Branch `cmp-rerun` (worktree `.claude/worktrees/cmp-rerun`) holds the
  scripts ported to @gmod/gfa-tabix 14.1.0, `prepare.sh`, which fetches the
  inputs from HPRC's bucket and jbrowse.org's whole-genome files, and
  interim results. Main keeps the 5.0.0 results until one quiet run is in
- The interim results on the branch were taken on ada under load; the
  collect step below replaces them
- The run moved to lambda on 2026-12-13: ada was busy with bursts of other
  work, lambda carries a steady load near 3 (another user's three
  single-threaded jobs) on 20 cores. `lambda:~/work/gfaidx-compare` holds
  ada's inputs and window results; `lambda.sh` (on `cmp-rerun`) built with
  a user Rust 1.98.0 in `~/.cargo`, checked its files have ada's sizes
  (they do), kept ada's window results and runs `times.sh` with
  `MAX_LOAD=6`. Its builds are in `results/build.tsv`, `other_cores` about 3
  on every step of a minute or more. ada's run was stopped; ada's
  `~/work/gfaidx-compare` (22 GB) can go once this lands
- Check: `ssh lambda 'cd ~/work/gfaidx-compare; ls *.done; tail -2 lambda.log results/*.times.log'`
- Collect once `times.done` exists:
  `ssh lambda 'tar c --exclude=*.region.gfa -C ~/work/gfaidx-compare results' | tar x -C docs/comparison`,
  then `python3 docs/comparison/scripts/tables.py`, delete `behind.tsv`,
  and check the prose of `docs/comparison.md` and
  `docs/comparison-details.md` against the new numbers. The branch
  already has the prose for the machine's background load and the gate of 6
- Prose to change with the results: the browser preset of 14.1.0 reads some
  abridged walks in full, so its bytes include those units; the
  whole-genome build time and memory stay d7ef618's, from ada, and the
  page marks them as from another machine; the hosted GRCh38 file is 265 bytes larger than the one measured
  at d7ef618

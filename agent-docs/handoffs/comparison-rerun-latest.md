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
- The interim `build.tsv` on the branch was taken at a load of 12 to 30, so
  its seconds are not for the page. Its sizes, bytes and ranges do not
  depend on load
- `ada:~/work/gfaidx-compare` runs `./build.sh && ./windows.sh &&
  ./times.sh` under nohup, logging to `quiet.log`. `build.sh` starts once
  the 1-minute load is under 3, and `window-time.mjs` waits the same way
  before each window
- Check: `ssh ada 'cd ~/work/gfaidx-compare; ls *.done; tail -2 quiet.log results/*.times.log'`
- Collect once `times.done` exists:
  `ssh ada 'tar c -C ~/work/gfaidx-compare results' | tar x -C docs/comparison`,
  then `python3 docs/comparison/scripts/tables.py`, delete `behind.tsv`,
  and check the prose of `docs/comparison.md` and
  `docs/comparison-details.md` against the new numbers
- Prose to change with the results: the browser preset of 14.1.0 reads some
  abridged walks in full, so its bytes include those units; the
  whole-genome build time and memory stay d7ef618's and need marking as
  such; the hosted GRCh38 file is 265 bytes larger than the one measured
  at d7ef618
- `ada:~/work/gfaidx-compare` holds 22 GB, the inputs in `in/` among them

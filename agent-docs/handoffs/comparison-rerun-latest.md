---
name: comparison-rerun-latest
description: Re-measuring docs/comparison with gfa-to-tabix 5.3.0 and @gmod/gfa-tabix 14.1.0, owed by results/behind.tsv. State on 2026-12-13 and what blocks the timing.
---

# Re-measuring the comparison with the latest versions

`docs/comparison/scripts/check-versions.py` runs in CI and
`docs/comparison/results/behind.tsv` allows two lags until this lands:
gfa-to-tabix 5.0.0 behind 5.3.0, and the reader 9.1.0 behind 14.1.0.
gfaidx 2.3.2 is still its latest release.

State on 2026-12-13:

- `ada:~/work/gfaidx-compare` is gone, and so are its inputs
  `~/work/arb-format-opus/in/{mc22,pggbY}.gfa`, the whole-genome GBZ in
  `~/hprc-gbz/` and `~/work/blocks/genome-5.0.0`, which `windows.sh` reads
  the whole-genome sizes and build logs from
- `window-time.mjs` and `windows.py` were written for
  @jbrowse/graph-walks 9.1.0 (`WalkReader`, `CUT_PRESETS`); the reader is
  now @gmod/gfa-tabix 14.1.0 in `~/src/graph-walks`, with `WalkFile`
- `times.sh` times a window only while the 1-minute load is low. ada ran a
  `bwa mem` pipeline at load 20 to 30 and lambda sat at load 20, so no
  timing could run
- `tables.py` writes the versions line as `@jbrowse/graph-walks`; it names
  @gmod/gfa-tabix once the results are measured with it

When it lands: fresh `results/`, `tables.py` rewritten tables, the prose
takeaways of `docs/comparison.md` checked against the new numbers, and
`behind.tsv` deleted.

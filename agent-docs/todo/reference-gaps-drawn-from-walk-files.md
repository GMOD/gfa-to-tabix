---
name: reference-gaps-drawn-from-walk-files
description:
  Up close a graph track draws a gap in the reference as deleted, since neither the walk file nor the viewer knows where the reference has N. Mouse chrX:31,430,723-31,480,726 says "deletion 50 kb", all of it N.
metadata:
  repo: gfa-to-tabix, bandage-core, jbrowse-plugin-graphgenomeviewer
---

# A gap in the reference drawn as deleted, from a walk file

A haplotype that goes straight from one side of a gap in the reference to the other is drawn
as lacking the gap. 6.8.4 stops it in the coarse tiers. In the walk files, counted 2026-12-25 with
bandage-core 40.1.3 over tiles of the whole genome, where at least half of what is skipped is N:

| page | 400 kb windows | deletions | "in place of" |
|---|---|---|---|
| mouse | 6,819 | 57 | 27 |
| fly | 349 | 4 | 14 |
| Arabidopsis | 301 | 2 | 0 |
| cattle | 6,237 | 1 | 0 |
| human | 611, all beside a known gap | 72 | 51 |

**A place that shows it:** mouse chrX:31,250,000-31,520,000, `deletion 50 kb, 2 of 4 spanning
haplotypes` at 31,430,723-31,480,726.

**Who could know:**

- **The writer has the runs already.** `--walks --gaps` reads a list that holds the reference's own
  for the Minigraph-Cactus graphs, though mouse's list lacks them. Saying them in the walk file is a
  change to its format, so the owner decides
- **The track could read them** from a small BED file its config names, or from the assembly's own
  sequence. Neither changes a format. The second reads the bases of each deletion it draws
- **`#hole` lines** already mean reference that no line covers, but they part the reference, and
  bandage-core refuses to fold a window whose reference is in pieces

`scripts/check-deletions.sh` counts these as `a gap in the reference`.

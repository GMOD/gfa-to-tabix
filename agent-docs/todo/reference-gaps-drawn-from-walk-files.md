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

**Proposal: the track asks the reference's own sequence, as haplotype lanes do**
(jbrowse-components, branch lanes-true, `readReferenceGaps`). No file format changes and there is no
list to keep.

- **Where from.** A `.2bit` lists each sequence's runs of N at the head of its record, and all eight
  pages' references are one. The lanes branch gives `TwoBitAdapter` a `getRunsOfN(refName)`. The
  plugin's worker, `GetSubgraph`, would call it on the assembly's sequence adapter beside
  `getRunsForRange`, whose skips it then holds to the list
- **What it costs.** The same at 400 kb and at 2 Mb, once for a chromosome: 8 bytes a run, so 1.3 kB
  for GRCh38's chr1, in three small reads. The file's index is 0.2 to 60 kB,
  and JBrowse reads that once. A FASTA lists nothing, so there the bases of what is skipped have to be
  read, about 0.3 bytes each: 120 kB for 400 kb. The lanes stop at 1 Mb of bases in all, shortest
  skips first. Past 1.4 Mb a track draws the coarse tier, which has no such skip
- **What the track does with it.** The rule of the coarse tiers: where at least half of what is
  skipped is N, no deletion and no "in place of" is said or drawn. Otherwise the known bases count
- **One list for all.** `@gmod/gfa-tabix` 14.6.0 takes the same runs as `referenceGaps`,
  `[start, end][]`, for its rows and tables, so the plugin can hand it the list it read
- **Where a config has no sequence,** or one that can't be read, as with chrom.sizes: whether the
  reference is N is unknown. The arc stays, since the haplotype does go that way, and it says "skips
  90 kb" and not "deletion 90 kb"
- **It needs** a JBrowse with `getRunsOfN`. Until then the plugin would read the bases, as for a FASTA

**A place to test it:** human chr10:47,780,368-47,870,368, 90 kb that is all N.

The check of the hosted pages, `scripts/check-deletions.sh`, counts these as `a gap in the reference`.

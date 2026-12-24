---
name: bandage-core-lit-skip-jog
description: A lit thread that skips a short stretch draws as a flat-topped step off the band, not the arch the key's "skips part of" glyph shows; at HP on the website (core 32) it reads as a lane offset. Filed 2026-12-18 when the website moved from core 31.2.1 to 32.
metadata:
  repo: bandage-core
---

# A lit skip draws as a step, not an arch

On the website's HP page under stress, the lit orange thread's skip over HP
drew under core 31.2.1 as a round arch like the key's "skips part of GRCh38
chr16" glyph. Under 32.0.0 (and the plugin since about 31.8) it is a
flat-topped step up off the band and back. The step is true: the thread
leaves the band there. But it reads more like a lane offset than a skip, and
it no longer matches its key row.

Any change of shape is a visible change: show it to the owner as
BEFORE/AFTER first.

## Beside it, when this is worked on

Lit skips are thin, 0.4 of the lane, since bandage-core 35.2.0. That left two
things not worth doing on their own:

- The `skips 70.3 kb` label again near the far end, or kept in view along the
  strand. It is at the near end on purpose (`openSkipSpots`)
- The anchored layout's arch leaves the strand just short of its rounded end,
  which shows as a knob at UGT2B17

Before a picture of a deletion says who lacks a gene, check the haplotype
against `jbrowse.org/pangenome/hprc-grch38/genes/<haplotype>.genes.bed.gz`: at
GSTM1, HG03041#2 has the gene, drawn as a skip with an insertion beside it.

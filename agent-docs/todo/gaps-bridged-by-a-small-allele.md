---
name: gaps-bridged-by-a-small-allele
description:
  --drop-n-skips leaves out links straight over an assembly gap, but not a small allele that spans one, so 37 places in HPRC's tier and 18 in mouse's still draw a gap as a deletion.
metadata:
  repo: gfa-to-tabix
---

# Assembly gaps drawn as deletions through a small allele

`drop_n_skips` (`src/edits.rs`) looks at links between two reference segments. A
segment off the reference that hangs across reference at least half N counts as a
large change by the reference it replaces (`content` in `src/fold.rs`), and so does a
route of several (`src/fold_routes.rs`).

Counted 12-21 on the hosted 6.4.0 tiers, as pieces off the reference shorter than
half of what they replace, where that is at least half N: HPRC 37, mouse 18, cattle
0, tomato 0. The base-level tiers are not counted. The largest in HPRC is
chr14:19,499,830-19,617,569, where s318750, 278 bp in HG00126, replaces 118 kb of
which 100 kb is N.

The marks a track draws from HPRC's confirmed events file have the same fault once:
chr21:5,625,206-5,688,275, in 2 haplotypes, near 1,000 bp per px. The file holds 43
marks over reference at least half N, and the viewer hides the rest, most of them where
the tier draws an allele already (`withWalkEvents` over every chromosome, 12-24). Next
time `confirmed.py` runs, it should leave out each row, whatever its own bp, whose
reference between its ends is at least half N, by `scripts/assembly-gaps/hg38.tsv`.

A fix would leave N out of the reference an allele or route is sized by, so a gap
adds nothing to its size. That needs `--drop-n-skips`, since only then are N counted.
Script: `ada:~/claude-scratch/tier-audit-1221/gaps.py`.

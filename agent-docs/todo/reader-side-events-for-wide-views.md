---
name: reader-side-events-for-wide-views
description: For 1–10 Mb views (not whole chromosomes), compute "where haplotypes leave and rejoin the reference by ≥ T" in the reader from route, walk and departure rows without expanding steps (Python prototype: median 1.7 s per 5 Mb), and mark reversed stretches from path order; no format change.
metadata:
  repo: gfa-tabix-js
---

# Reader-side events for wide views

The walk-file events level was not taken as a format change on 2026-12-18
(`../ideas/waiting-on-a-call/walk-file-overview-tier.md`). A reader can
compute the same events itself.

- Port `ada:~/work/spec-draft-1218/scripts/events_orig.py` (window mode,
  via `wintime.py`) to @gmod/gfa-tabix. Time it in Node over HTTP on the
  108 windows in `windows.tsv`, against the Python median of 1.7 s per 5 Mb.
- Keep exact events. Merging, inversion pairing, stubs and a minimum
  haplotype count are display settings. Pair switch events per path in
  walk order so the reversed stretch can be drawn as reversed.
- Before showing any picture: check against the raw VCF as the prototype
  did (0 of 5,865 alleles of 10 kb or more lost), and do the naive-reader
  and critic reviews with BEFORE/AFTER.
- Not for whole-chromosome views: computing them needs the whole
  sequence's tiles and departures (chr1: 15 s wall, 110 s CPU from local
  disk, before transfer). That case is reopened in the idea file.
- Worst windows (MHC 33 s, 8p23.1 24 s, chr22 centromere 29 MB of detail
  units) stay slow. Profile them before reopening the format question.

---
name: cut-reuses-unit-map
description: The walk reader rebuilds its map of every detail and blocks unit on each cut, which costs 0.7-1.2 s for a few-haplotype cut at 5,000 haplotypes; build it once per file. Decided 2026-11-21, not started.
metadata:
  repo: gfa-tabix-js
---

# Build the unit map once per file

`docs/placement/scale-past-464.md` timed a few-haplotype cut at 5,000
haplotypes at 0.7–1.2 s, most of it the reader rebuilding its map of every
detail and `blocks` unit on each cut. The owner asked for it to stop on
2026-11-21 (9c4e8da), when the reader was `@jbrowse/graph-walks`; it is now
`@gmod/gfa-tabix`.

- Build the map once per open file and reuse it across cuts.
- Cut tables must be identical before and after, on the fixtures and under
  the window oracle (`scripts/check-windows.sh`).

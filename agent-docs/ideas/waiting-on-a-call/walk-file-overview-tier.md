---
name: walk-file-overview-tier
description: Walk files have no zoomed-out version, so few-haplotype views at 1-10 Mb (26,000-440,000 nodes) are refused. A study, not a change - prototype a coarser unit kind on a branch, measure it on chr22 and write it up; queued for the ada session in 2026-11 and never started.
metadata:
  repo: gfa-to-tabix, gfa-tabix-js
---

# An overview tier for walk files

Few-haplotype views at 1–10 Mb reach 26,000–440,000 nodes
(`docs/node-cap-study.md`), so readers refuse them; the index has a coarse
tier, alleles and bubbles, and the walk file has none. Readers ignore unit
kinds they do not know, so a tier could be added later without breaking
format 8 files.

- Prototype one on a branch: what it holds (for example folded bubbles and
  per-haplotype runs at a coarser tile), its size, and how a reader would
  draw from it at 1, 3 and 10 Mb. Measure it on chr22.
- Write it up with a Fable read. Adding a unit kind to `walks-format.md` is
  a format change: ADR 0011 and three reviews.
- Waits on a call because the bubble layer
  (`complete-adjacency-for-a-bubble-layer.md`) and the browser node cap
  (`browser-node-cap.md`) bear on what an overview should show.
- `../waiting-on-someone-else/lanes-coarse-table.md` and
  `../waiting-on-a-number/walk-files-in-place-of-the-index.md` wait on it.

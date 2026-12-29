---
name: bubble-files-that-state-gapped-lengths
description: >-
  The hosted human, mouse, tomato and cattle bubble files count N as bases in an allele's length. 6.9.1 writes `.` there; the four have to be built again and hosted, and jb2hubs' hosted-file check won't say so.
metadata:
  repo: gfa-to-tabix, jb2hubs, jbrowse-plugin-graphgenomeviewer
---

# Four hosted bubble files state lengths across assembly gaps

Human chr1:535,351 reads 142,185 to 248,033 bp in `hprc-v2.1-mc-grch38.bubbles.bed.gz`, with a gap in a segment
between its ends (seen 2026-12-29).

- **Build the four with 6.9.1** from their rGFAs, host them under new names and point the configs at them. The
  rGFAs weren't found on the laptop
- **`pnpm check-hosted-files` is silent on these four,** since gfatools made them. Once 6.9.1 is on crates.io it fails on
  the `.inside.bubbles.bed.gz` of Arabidopsis, dog, fly and rice. Whoever releases it builds those again too, or moves
  their rows on where the bytes are the same
- **In the plugin:** `Math.max(end - start, longestAlleleLength) < foldBelowBp` in
  src/GraphGenomeView/pane/loadActions.ts is never true for a bubble of unknown length, so a folded cut keeps small ones.
  Read in the code, not seen on a page

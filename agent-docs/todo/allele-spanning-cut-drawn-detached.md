---
name: allele-spanning-cut-drawn-detached
description:
  An allele whose two ends meet the reference on both sides of a cut, past both
  edges, is drawn as a piece joined to nothing in view (fly chr3R:20-22 Mb on
  main's anchored tier and on hosted); it should draw as a skip spanning the
  window.
metadata:
  repo: graph-walks, bandage-core
---

# An allele spanning the whole cut is drawn detached

Found 12-21 by `scripts/check-tier.sh` (the "detached" rule) on fly's anchored
fold10000 built with main: chr3R:20-22 Mb, cut 17.83-24.12 Mb, one piece of
reference node 7316316 (chr3R:16,422,446-16,432,211), BOG1_A2's 4.2 kb allele
7317488, and reference node 8070846 (chr3R:24,523,848-24,751,017), entered
reversed. Both reference nodes lie past the cut, so nothing in view joins the
piece. Evidence: `ada:~/claude-scratch/tier-check-1221/check-v2/`.

The allele truly spans the window. The reader returns it (filed 16.42-24.75 Mb)
with its far ends; the drawing should show it as a change across the whole view,
for example the skip arch, not a floating piece. Tomato's anchored tier has 3
windows with a detached piece too (`tomato-detached-pieces.md`); pggb chrY's
detached repeat pieces are a separate cause
(`build-layout-by-reference-link-depth.md`).

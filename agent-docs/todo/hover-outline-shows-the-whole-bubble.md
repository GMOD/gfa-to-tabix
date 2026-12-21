---
name: hover-outline-shows-the-whole-bubble
description:
  Hovering an allele inside a large bubble outlines the bubble's whole span in the linear view and ends the leader line on the reference, not on the allele; seen at HPRC chr6:32.51-32.60 Mb on 13.15.0.
metadata:
  repo: jbrowse-plugin-graphgenomeviewer
---

# The hover outline covers the whole bubble, not the allele hovered

At HPRC chr6:32,510,000-32,600,000 (the plugin's `force_mhc` figure), with the
pointer on the 46.9 kb allele s346648, the readout says "in place of GRCh38
chr6:32,536,091-32,538,107". The dashed crimson outline (`GraphNodeHighlight`)
runs instead from left of the window to 32,575,500, the minigraph bubble that
holds the allele, and the leader line (`BubbleLeader`) ends on the reference
near HLA-DRB5, about 120 px from the allele. A reader sees two answers to
"where is this".

Live since plugin 57903420 (12-20). First move: for a hovered node that has a
reference span of its own (`nodeSpan`, which the readout prints), outline that
span and end the line on that node; keep the bubble's span for a hover on the
bubble's halo.

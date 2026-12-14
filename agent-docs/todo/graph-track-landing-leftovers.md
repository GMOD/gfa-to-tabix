---
name: graph-track-landing-leftovers
description: What is left of the 25 November Fable landing review of the graph track. A departure at HLA-II that leaves past the window with no sequence of its own draws no mark, so two threads just stop mid-window. In the default drawing, link and skip-arch arrowheads are the only reversal cue and the key does not name them.
metadata:
  repo: bandage-core
---

# What the graph-track landing review left open

Found by the Fable review of bandage-core 38be5f0 on 25 November; its probes are on ada in `~/work/walks8-gates/agents/landing-review/`. Rechecked on 14 December against bandage-core 31.0.1, graph-fold 4.1.0 and graph-walks 9.2.0, on the format 8 HPRC walk file (`ada:~/work/lr-recheck-1214`).

- **A departure past the window draws nothing.**
  - In the walk file, HG01109 and HG02055 leave GRCh38 at chr6:32,486,357 and rejoin at 32,572,405, past the cut, with 0 bp of their own: each has a departure row whose leave and rejoin positions are 86,048 bp apart.
  - The VCF site around it (from 32,486,309) spans 88,983 bp, and both haplotypes' allele is 2,363 bp; past 32,572,405 the two haplotypes mostly step the reference.
  - The fold reports it as a departure with `beyond` 32,572,405, but graph-fold makes a branch node only where own bp reaches the threshold, so there is no node, the event names no node, and there is no `continuesPastRead` tip. Both threads stop at the backbone node ending at 32,486,357.
  - A fix draws the line-end tip (key: "continues outside the region") in a new place, on a backbone node: a visible change, shown before and after first.
- **The default drawing's reversal cue has no key entry.** With no walk lifted, arrowheads on links and skip arches (drawn above `MIN_ARROW_SCALE`, or above scale 1 in a linear layout) are the only drawn sign of reversal, and the key does not name them. With a walk lifted, its lane heads are keyed: "walk runs backwards along the node", or "the way the walk runs" where heads also run along.

---
name: fold-turned-beside-drawn-change
description: A haplotype that turns a short stretch right beside a change the fold draws is still left out of that stretch's hover count, since its thread steps round the node. Found in review on 2026-12-16; no hosted window is known to show it.
metadata:
  repo: graph-fold, bandage-core
---

# A short inversion beside a drawn change is not counted

graph-fold 4.2.0 and bandage-core 31.3.0 count a haplotype on a node whose
short inversion the fold drops, where the haplotype's thread steps the node.
Where the turned stretch touches a change long enough to draw, the thread goes
round both, and the node's count leaves the haplotype out:

- folded at 1 kb, `>a>x<b>c` (x 3 kb, b 800 bp) against a reference `>a>b>c`:
  b says 3 haplotypes, and 4 walk it
- likewise `>a<b>c` against a reference `>a>b>d>c` with d 4 kb

bandage-core's `types.ts` states the limit ("whose threads step it"). The claims
gate is green over its 29 windows, so none of them shows it. `foldGap` in
graph-fold's `src/run-visits.ts` skips a drawn jump, and no step of the thread is
there to carry the count: a fix states it on the walk, not on a step.

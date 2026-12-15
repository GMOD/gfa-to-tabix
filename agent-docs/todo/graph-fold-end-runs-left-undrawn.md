---
name: graph-fold-end-runs-left-undrawn
description: Two graph-fold end cases still leave a walk's own sequence undrawn after the whole-end-join fix (66317e0): a gap that the shortest-first drops widen past the threshold, and a repeat trim that runs before the end rule. Filed 2026-12-14 from its Fable review.
metadata:
  repo: graph-fold
---

# End runs left undrawn after whole-end-join

Both predate 66317e0, which does not close them. Ends given, haplotype start
`nowhere`, threshold 2500:

- ref `a:100 b:200 p q`, hap `a x:1500 -b y:1500 p q`: outerBp 3300, nothing
  drawn. With `a:300` the same walk draws a 3,200 bp detour. The end rule is
  tested before the shortest-first drops widen the gap, so the outcome hinges
  on which short run is shorter.
- ref `a:100 p:5000`, hap `a x:3000 a`, both ends `nowhere`: outerBp 3100,
  as the repeat trim runs first.

Fix by re-testing the end rule after each drop, and hold both shapes in
test/read-ends.test.ts.

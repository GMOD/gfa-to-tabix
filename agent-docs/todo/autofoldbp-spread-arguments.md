---
name: autofoldbp-spread-arguments
description: bandage-core's autoFoldBp takes Math.max and Math.min over every reference node with spread arguments, which throws a RangeError on a graph with enough reference nodes.
metadata:
  repo: bandage-core
---

# autoFoldBp spreads an array of every reference node

`src/graphTransform.ts:31-33` computes the reference span with
`Math.max(...backbone.map(...))` and `Math.min(...backbone.map(...))`. The
array has one entry per reference node, so a large enough graph overflows the
call stack. It runs even when the spec gives a region, whose span is then used
instead.

- Fix: compute the span only without a region, with a reduce over the nodes.
- Found while reading the fold threshold for the zoom-invariance gate.

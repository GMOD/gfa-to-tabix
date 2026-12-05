---
name: fmmm-1.1-linear-layout-hairpin
description: graph-fmmm-layout 1.1.0 folds the reference into a hairpin at RHD under the linearLayout option; readers stay on 1.0.2, panbandage resolves 1.1.0 until it takes a core that pins 1.0.2
metadata:
  repo: graph-fmmm-layout, bandage-core, panbandage
---

# graph-fmmm-layout 1.1.0 folds a linear layout at an inversion

- 1.1.0 (released 23 November, b6842e4: "Linear layout starts a node after the nodes whose end joins its start") changes linear layouts of graphs with inverted links. Force layouts with the option off are unchanged: none of the plugin's 27 figures moves.
- **At RHD** (chr1:25,259,971–25,369,971, two inverted links), with the plugin's `linearLayout` option on, 1.0.2 runs the reference left to right in the gene track's order. 1.1.0 folds it into a hairpin, and every node moves, by up to 410 px in a 765 px drawing. At FLNA, also two inverted links, nothing moves.
- Frames: `walks8-evidence/sessions-20261130/loose-ends/final/fmmm/`.
- **Decided 29 November:** readers stay on 1.0.2, since a hairpin defeats the option. bandage-core depends on exactly 1.0.2 from its next release; its `^1.0.2` range admitted 1.1.0, which panbandage's lockfile has resolved since 23 November. The plugin holds 1.0.2 in its lockfile, ggbandage by a pnpm override that can go once the core pins it.
- bandage-core's branch `fmmm-1.1` (74a44c0, `~/src/bandage-core-fmmm-1.1`) is not taken.
- **To do in graph-fmmm-layout:** find what b6842e4 was fixing, keep that case, and make RHD lay out left to right again, with both as tests. Then release 1.1.1 and move every reader together.

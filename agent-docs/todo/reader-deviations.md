---
name: reader-deviations
description: Re-audit reference/reader-deviations.md (taken 2026-11-20 on bandage-core 14.1.0; 5 of 13 entries stale by 13 December) against today's heads, and move the deviations a user meets first into the shared libraries: node caps, switch names, the website's cut, tube-map tracks, read strand colours, the links setting, and jb2hubs' graph differences the audit never recorded.
metadata:
  repo: graph-walks, bandage-core, tubemap-core, jbrowse-plugin-graphgenomeviewer, BandageJS, ggbandage, jb2hubs
---

# Reader deviations

From [the audit](../reference/reader-deviations.md). Each move is one change
in a library and a re-pin of its readers.

## Re-audit

- Spot check of 13 December (core 30.2.0), stale entries: "no figure draws
  bubble halos" (`bandage-core/src/figure.ts` draws them; `figureData.ts`
  still emits `halo: []`); panbandage's DEFAULTS restating ENGINE_DEFAULTS
  (settings now come from `GRAPH_DEFAULTS`); "the website draws no genes";
  "the website lifts in one blue scheme" (four lit colours); the website's
  stress entry (FMMM is the default in every host)
- Still true then: the node caps; the website's own cut; switch names; links
  choices defined per reader; the plugin's own 'force'/'fmmm' literals;
  ggbandage's own block colours; the website's own wording for abridged
  walks; "(rank n)" in panbandage's hover
- Not recorded in the audit:
  - the website folds at a fixed 1,000 bp (`pangenomeGraphLayout.ts`); the
    plugin's fold is `'auto'`, growing with the span
  - the website sets grey nodes at half the path width, thread width linear
    in haplotype count, no length, loop or share labels and a compact key in
    the host (`pangenomeGraphLayout.worker.ts`), where the other readers take
    core's defaults
  - the website's mark titles ("No call here", "On another route through a
    larger variant") are its own words
- Re-audit every entry against today's heads; each difference moves into
  core or keeps its entry with its reason

## Moves, in the order a user meets them

- **Node caps:** one region is refused by the plugin (20,000), the website
  (30,000) or the tube map (50,000). Decided 2026-11-20 by a Fable read of
  each number's reason: 30,000 kept nodes, `BROWSER_NODE_LIMIT` in
  graph-walks' browser preset (branch `node-limit-preset` 2bf643c, for
  9.0.0); the figure preset keeps every node. The tube map's 50,000 backstop
  and 30,000-visit render cap stay, since a tube's cost is visits. The
  plugin's setting starts at the preset and passes it as the cut's
  `nodeLimit`; jb2hubs spreads the preset and shows `fitsBp`
- **Switch names:** panbandage and the plugin name the same drawing layers
  differently ('Deletion edges' and 'Bubbles' against 'Show links that skip
  reference' and 'Show bubble halos'). One table of layers with labels and
  defaults in bandage-core
- **The website's cut:** jb2hubs passes `contained: true` and restates the
  1000 bp context where the others spread a preset. It spreads the preset,
  or graph-walks names a preset for contained cuts
- **Tube-map tracks:** built three ways, and an abridged walk has no tube in
  sequenceTubeMap. `walkTracks` in graph-walks, with a placeholder step
- **Read strand colours:** decided 2026-11-20 (Fable): forward red, reverse
  blue, as JBrowse's alignments track beside the plugin's tube map and vg's
  tube map before its 2023 swap to UCSC's blue-forward. tubemap-core 2.1.0
  exports `readColor`, `FORWARD_READ_COLORS` and `REVERSE_READ_COLORS`;
  bandage-core imports them in place of its copies, sequenceTubeMap swaps
  `defaultReadColorPalette` and `EXAMPLE_READS`, ggtubemap takes them in
  place of its two hexes
- **The `links` setting's type and choice labels:** defined in each of the
  three readers, the labels capitalised differently. One definition in
  graph-walks beside `WalkCutOptions.links`

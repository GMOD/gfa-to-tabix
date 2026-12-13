---
name: reader-deviations-reaudit
description: reference/reader-deviations.md was audited on 2026-11-20 against bandage-core 14.1.0; on 13 December (core 30.2.0) 5 of 13 spot-checked entries were stale and several differences between jb2hubs' graph and the other readers are not in it.
metadata:
  repo: bandage-core, jbrowse-plugin-graphgenomeviewer, BandageJS, ggbandage, jb2hubs
---

# Re-audit the reader deviations

Spot check of 13 December, 13 entries of `../reference/reader-deviations.md`:

- Stale: "no figure draws bubble halos" (`bandage-core/src/figure.ts` draws
  them; `figureData.ts` still emits `halo: []`); panbandage's DEFAULTS
  restating ENGINE_DEFAULTS (settings now come from `GRAPH_DEFAULTS`); "the
  website draws no genes"; "the website lifts in one blue scheme" (four lit
  colours); the website's stress entry (FMMM is now a click away)
- Still true: the node caps (plugin 20,000, website 30,000); the website's
  own cut (`contained: true`, its own context); switch names ('Deletion
  edges' and 'Bubbles' in panbandage, 'Show links that skip reference' and
  'Show bubble halos' in the plugin); links choices defined per reader; the
  plugin's own 'force'/'fmmm' literals; ggbandage's own block colours; the
  website's own wording for abridged walks; "(rank n)" in panbandage's hover

Not recorded there:

- The website folds at a fixed 1,000 bp (`pangenomeGraphLayout.ts`); the
  plugin's fold is `'auto'`, growing with the span
- The website sets grey nodes at half the path width, thread width linear in
  haplotype count, no length, loop or share labels and a compact key in the
  host (`pangenomeGraphLayout.worker.ts`), where the other readers take
  core's defaults
- The website's mark titles ("No call here", "On another route through a
  larger variant") are its own words

To do: re-audit every entry against today's heads, then each difference moves
into core or keeps its entry with its reason.

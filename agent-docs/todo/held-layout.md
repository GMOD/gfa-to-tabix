---
name: held-layout
description: Hold a force-layout track's cut, twice the view, across pans and zooms, so the drawing stops re-forming at every re-cut; plugin only, first after train one
metadata:
  repo: jbrowse-plugin-graphgenomeviewer
---

# Hold the layout across pans

- Today every re-cut lays the graph out again. Over a pan of two view widths at chr7:102.45 Mb, the drawing re-forms three times, and a line becomes a knot, then a ring.
- **Build plan:** Fable, 29 November, at plugin `cb772328`. It is in `walks8-evidence/sessions-20261130/hold-build-plan/plan.md`, with pictures in `pics/<locus>.framing.png` and tables in `tables/`.
  - The plugin changes `host.ts` and `LinearGraphDisplay/model.ts` (about 150–190 lines). `cutFoldBp` and a new `cutRung` are persisted.
  - The fold is level-quantised and released at 2× either way.
  - Settings already re-fold inside the cut; `cutStale` stops releasing the hold.
  - The morph already exists (`morphFrom`); it gets a test.
  - Seven build steps, each with a test and a plant, plus a `pan-steady-gate.mjs` rewrite with seven clauses.
- **Framing:** keep `fit` on the whole held cut. Framing only the in-view part at one scale per hold gives the same scale at all five loci, and refitting every step brings the re-forming back (replay, 80%).
- **The cost the owner sees:** the in-view reference shrinks. Median px: chr7 751 → 354, chr15 794 → 233, chr18 1,009 → 199, LPA 948 → 471, KIR 1,013 → 878. `fixed` gives 1.5–2.2× more, with clipping. This goes on the approval page as `fit` against `fixed` pairs, shot in JBrowse.
- **Stop conditions:**
  - step 1 in the plugin doesn't give 0–1 new layouts at the five loci;
  - a reopened session draws differently (FMMM determinism is assumed, not checked);
  - the wide-cut fetch and layout feel slow.
- **Later, a new mark:** something to show which stretch of the drawing is the view, prototyped after the hold lands.

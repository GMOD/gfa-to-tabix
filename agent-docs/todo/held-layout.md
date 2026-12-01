---
name: held-layout
description: The held layout shipped in plugin 10.18.0 on 29 November; what is left is its follow-ups, size inside a hold, chr18, the band at LPA and in the Figure export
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
- **Built, 29 November:** plugin branch `hold`, 9d0ec4bf, in `~/src/jbpgv-hold`, on `claims` d84f6cea, which is main at 10.16.0.
  - Seven steps and seven `pan-steady-gate` clauses, each with a plant. Plants and `proofs.jsonl` are in `walks8-evidence/sessions-20261130/hold/plants/`. Three of the plan's plants didn't work and were replaced.
  - 1,285 tests pass, and both gates are green.
  - New layouts over a pan drop from 3 to 0–1 at five loci, and the √2 zoom from 6 to 3.
  - A restored session draws the same hash.
  - The worst fetch plus layout is 0.6 s, at KIR.
  - Pictures: `walks8-evidence/sessions-20261130/hold/<series>/`.
- **Gap found by looking:** under `fit` at chr7 the held drawing doesn't move while the view pans, and nothing marks the part in view, so a pan reads as broken. The same agent was sent to add an in-view mark and re-shoot:
  - a soft halo behind the in-view reference, never pale, since pale means "not every haplotype this long";
  - a one-line key entry.
- **Then, for the owner,** a new approval page with checkboxes:
  - the hold on by default (steady but smaller);
  - `fit` or `fixed`.

  Show single frames at readable size, not whole contact sheets. Release and deploy only after the ticks.
- **Decided 29 November** (the owner asked me to decide): ship the hold as the default with `fit`.
  - A fresh Fable review found no blocking code defect.
  - It corrected the size claim: the held cut is 3 snap levels, 3–4.2× the view. That is twice the old snapped cut, which was already about twice the view.
  - The plan's "twice" meant this, and the measured gains are at this width.
  - Small fixes went back to the builder before release:
    - the band distinct from bubble halos;
    - the key line only when the band is drawn;
    - an assembly check;
    - the dead `cutStale` guard.
- **Follow-ups after it ships:**
  - **Size, prototyped 1 December** on plugin `hold-frame`, waiting on the owner: one scale per hold cannot fix it (chr7 167 px becomes 183–228), a frame that follows the view does. See the after-train-one handoff.
  - **Size.** The in-view part is about a quarter of the drawing. At chr7 it is about 130 × 150 px in a mostly empty 1,800 px pane, because the 520 px height binds a curled drawing. One zoom-in notch magnifies nothing (only the band shrinks).
    - Direction: let zoom inside a hold rescale the held layout with no relayout, and frame the band's part when the drawing outgrows the pane.
    - Prototype it with numbers at chr7 and chr18, against `HOLD_TIMES` 1.5.
  - **chr18 is the weak case.** Half the pane is out-of-view tangle and the in-view ROCK1 stretch is minor (`walks8-evidence/sessions-20261130/hold-mark/frames/chr18-pan-AFTER-step4.png`). See also `reference-hard-to-see-in-tangles.md`.
  - **The band at LPA** breaks into about eight blobs over the tangle.
  - **The Figure export** (core `figureSvg`) has no band.
  - **Small:**
    - `foldHolds` compares an unrounded want with a rounded held fold, so folds of 1–3 bp release a level early;
    - each handover in dense regions pays for refused wide fetches;
    - a node-limit change re-centres.
- **Fresh review of `v10.16.0..v10.18.0`, 29 November (Fable, read-only): nothing needs a patch release.** The build matches the plan's seven steps; its deviations are sound. To fix in the next ordinary release:
  - **A false band for one layout's duration after a jump to another sequence.** `viewHalo` (`pane/fitViews.ts`) compares the view against `graphRegion`, which `resetCut` sets when the new cut lands, while the pieces still come from the old layout. From chr1:1.0–1.1 Mb to chr2:1.0–1.1 Mb, the old chr1 drawing carries the band and "shaded: in view" until the chr2 layout lands. Keep the region with the held layout and compare against that. The key-truth test flips `setMorphing` by hand, so it misses this interval.
  - **Pale against the band, not yet looked at.** Core's pale is the ink mixed 60% toward white; the band is about `#c5c5c5` on white. A pale dark-grey stretch inside the view may merge into the band. Shoot one and look.
  - **Several displayed regions.** `paneWindow` (`host.ts`) extends the widest block's bp across the pane, so pieces past that block's end could be shaded where the view shows another region.
  - **A zoom during a fetch** reads the previous graph in `walksStayWhole`, so it can hold a stale fold until the next move. The same shape existed before the hold.
  - **Checks that cannot fail:**
    - gate clause 6 passes when every zoom step re-folds, and runs zoom-in at chr7 only;
    - clause 2 passes when every settle re-fetches and lays out to the same positions (only the unit `layouts()` count catches it);
    - clause 5 cannot tell a restore from a fresh cut where one cut covers the series, as at KIR;
    - clauses 3 and 4 compare two undefined values as equal;
    - the band has no gate clause on real data, and its "grey of no hue" test passes at any opacity;
    - `pane-fit-gate` floors were reset to nine tenths of the new output, so it no longer judges the shrink.
- **Shipped 29 November in plugin 10.18.0** (tag at 507aebd1; jbrowse.org `latest/` serves it; jb2hubs loads `latest/` at runtime, so its pages have it with no redeploy).
  - `shoot-figures --compare` shows every force figure drawing the wider held cut.
  - The KIV-2 facet panels now cover about 141 kb rather than 72 kb, and wrap onto two rows.
  - In the GSTM1 walk figure, a lit group reads "3 haplotypes" where it read 6, because a wider window splits haplotypes into more distinct routes.
  - Strips: `ada:~/work/walks8-gates/agents/release-1/compare-hold/`.
  - What remains of this file is the follow-ups above.

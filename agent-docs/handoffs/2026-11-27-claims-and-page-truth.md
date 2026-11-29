---
name: claims-and-page-truth
description: Live thread. Train one (graph-fold 2.0.0, bandage-core 16.0.0, plugin) is in its last fixes; an Opus band implementer was mid-run when the 29 November session ended. Next is to check its work, re-shoot, review, build the owner approval page, then release and deploy.
---

## Newest, 29 November night: band pictures checked; plain band made the default; an Opus implementer is finishing train one

- **Pictures checked** (`sessions-20261129/band/`, crops compared side by side):
  - At chr7 and LPA, PLAIN's pale stretch reads correctly ("only some haplotypes get this long"). STEPPED's hairline bands look like full-length lines, as reported.
  - The lit threads (LIT, LIT2) now sit side by side, with neither hidden. They are the same under both bands.
  - The hover lists each length with its haplotype count, "in place of GRCh38 …".
  - At KIR, PLAIN and STEPPED have different layouts, because band widths feed FMMM, so KIR is no like-for-like pair. That is the layout instability the held layout addresses, not a band fault.
- **Decided:**
  - The plain band becomes the default when nothing is stated. It goes on the approval page as a default flip to tick; nothing is released before the tick.
  - A short `length: sequence off <reference>` key entry comes back wherever length labels are drawn, folded or not, which answers the flag above.
  - `pale: not every haplotype` becomes `pale: not every haplotype this long`.
- **Running:** an Opus implementer in `ada:~/work/walks8-gates/agents/band-final/` is doing four things:
  - the two changes above, each with a test and a plant;
  - full CI in all three repos, plus both gates and every band-impl plant;
  - `DEFAULT.png` beside STEPPED and PLAIN in `band/<locus>/`;
  - the eleven-page re-shoot as a contact sheet in `sessions-20261129/pages/`.

  It cannot be resumed from another session. If it is gone, read its folder and finish from this list.
- **Then:** the user-view review, the approval page, the release and the deploy, as "Then, in order" below.
- **Fable review of the approval decisions (read-only).** Recommendations, with the reviewer's confidence; I checked the hover code and the click pictures myself:
  - **Plain band as the default:** confirmed (90%). On the approval page, show enlarged crops: LPA's 5.5–111 kb loop and chr7's 12.5–99.6 kb loop. At full scale the two bands look alike.
  - **Hover:** reword "inserted after GRCh38 X:N" (`hoverText.ts:143`) as "between GRCh38 X:N and N+1", to match "in place of" (65%). It needs a picture of the hover; none exists yet.
  - **chr18:** draw it, don't decline it (70%). No trigger separates chr18 from loci the owner wants drawn: on crossing-site pairs, chr18 has 58–59, chr20 61–62, AMY1 33–37 and LPA 19. Keep chr18 off the example pages.
  - **Held layout:** hold twice the view (75%), lay out fresh at handover with a morph (85%), and re-fold on zoom at half (70%). Accept that one view can draw two ways (75%), on condition that a saved session restores the held cut. Choose the held layout over the stored global layout for now (80%).
  - **Click-to-open:** hold it, but its gate is its own fix, not the held layout (75%). At chr7 one click changes labels far from the site (5.5 kb disappears; 7.8 and 1.8 kb appear) and moves the scale from 0.98 to 1.13. I confirmed both in the pictures. Explain that first, then pin or morph.
  - **Order after train one:**
    - naming off-reference sequence, KIR first (70%), because only naming changes what a new user learns from one view, and it unblocks synteny gene models;
    - then the held layout;
    - the `vg snarls` study, as a side study;
    - synteny rows;
    - the sentence-free key.
  - **New questions:**
    - Under a hold, `fit` frames the whole held cut, so the requested region is a third of the drawing. Frame the in-view part, so that a pan is a translation (60%; needs a prototype).
    - One-ended spokes ending in empty space with no edge mark, at chr18 and chr15, read as sequence that stops. That is the closest thing to a false mark still shipping, and it shouldn't wait on the held layout.
  - `sessions-20261129/hold-plan/` has no plan document, only pictures, scripts and tables. The design lives in this file.
- **Owner approved both boxes, 29 November:** the release and the eleven-page deploy.
  - Their note on chr18 is filed as `todo/reference-hard-to-see-in-tangles.md` and doesn't block.
  - An Opus release agent is running in `ada:~/work/walks8-gates/agents/release-1/`. It handles pins, consumers green on exact versions, full CI, `shoot-figures --compare`, tags, the plugin `latest/` and the jb2hubs deploy. It stops on anything red.
  - Tell the owner when the hosted demo changes.
- **Train one is released and deployed, 29 November.** I checked npm and the hosted URLs myself.
  - **npm:** graph-fold 2.0.0 (8a6392b), bandage-core 16.0.0 (f0f7f6d) and plugin 10.16.0 (d84f6cea), all published by CI on tags.
  - **Hosted:**
    - jbrowse.org plugin `latest/` serves 10.16.0, and 10.15.0 is still hosted;
    - genomes.jbrowse.org runs release `20261129T191823Z`, deployed without pruning, so `20261125T201117Z` and `20261125T220823Z` remain;
    - BandageJS main pushed its own GitHub Pages site (gmod.org/BandageJS) onto core 16.
  - **Consumers green on the exact versions:** the plugin (e2e included), BandageJS, ggbandage (rebundled) and jb2hubs. Tube maps stay on graph-fold 1.x.
  - **launchOut:** JBrowse already scrolls a newly launched view into view, except under puppeteer or in an iframe, so the fix was the test (1bdb4967, with a new `launchOnScreen` e2e and plants), not the product.
  - Logs are in `ada:~/work/walks8-gates/agents/release-1/`.
  - **Left over:**
    - genomes.jbrowse.org `/taxonomy/3431267/` and `/749230/` now 404, and three taxonomy pages are new. That comes from jb2hubs main's data, not this release's code; untraced.
    - CYP2D6's graph page is still listed.
    - The plugin's npm description still says "gbz-base database".
    - ggbandage `pnpm lint` fails on `scripts/v8-host.mjs:150` (not in its CI).
    - ggtubemap's update-deps will fail on graph-fold 2.0.0's missing `branchLabel`.
    - `deploy.sh` has no opt-out for pruning; the run used an uncommitted `deploy-noprune.sh`.
- **The held layout is built on plugin `hold`** (9d0ec4bf, in `~/src/jbpgv-hold`, on `claims` d84f6cea).
  - Seven steps and seven gate clauses, each with a plant. Three of the plan's plants didn't work and were replaced (see `hold/plants/`).
  - 1,285 tests pass, and both gates are green.
  - New layouts over a pan drop from 3 to 0–1 at five loci. A restored session draws the same hash. No stop condition was hit.
  - Pictures: `walks8-evidence/sessions-20261130/hold/`.
  - **Gap I found by looking:** under `fit` at chr7 the held drawing doesn't move while the view pans, and nothing marks the part in view, so a pan reads as broken. The same agent is adding an in-view mark: a soft halo behind the in-view reference, never pale, since pale already means "not every haplotype this long". Then it re-shoots.
  - After that, a separate approval page goes to the owner: hold on or off, and `fit` or `fixed`.
- **The release agent's first stop: nothing tagged or pushed.**
  - **The e2e test `launchOut` fails:** the 520 px track opens the standalone view below a 900 px window, and the view draws only once it's on screen.
    - Decided: fix the product, so a launched view scrolls into view.
    - Deploy jb2hubs without pruning older release folders, so nothing hosted is deleted.
    - Leave the BandageJS demo.
  - **Local commits so far:**
    - graph-fold 8a6392b "2.0.0";
    - jb2hubs f6988c9b (re-wraps five markdown files that had kept its format check red since 27 November).
  - **Consumers are green on the packed candidates:** BandageJS, ggbandage, and jb2hubs after f6988c9b. `shoot-figures --compare` has no blank panel.
  - **Tube maps stay on graph-fold 1.x.** ggtubemap's daily `update-deps` will try 2.0.0 and fail at esbuild (`branchLabel`); that workflow already fails daily.
  - The agent has resumed with these decisions.
- **The approval page is up:** https://claude.ai/artifact/4KYaKJ5i8FrAMkSXGWfmeU
  - It has two boxes, the release and the eleven-page deploy, stored in the page's db collection `approvals`, docs `release` and `pages`.
  - Its pictures are RELEASED and new at five loci and all eleven pages.
  - Read the ticks with ArtifactData before releasing.
- **Train-one implementer is done.**
  - Heads: graph-fold 7c43875, bandage-core 17ca7db, plugin 95d87006.
  - Full CI is green (236, 2,137 and 1,278 tests), both gates are green, and all plants are red.
  - DEFAULT matches PLAIN pixel for pixel.
  - Pictures are `band/<locus>/RELEASED.png` and `DEFAULT.png`, plus `sessions-20261129/pages/` (RELEASED, LAST, AFTER and a contact sheet).
- **The wording fixes are done.**
  - Heads: bandage-core 70f55c6, plugin 0898575a.
  - The hover reads "between X:N and N+1", and the key reads "not drawn: sequence under N bp that a haplotype adds, skips or inverts before rejoining <ref>".
  - Full CI is green and the plants are red.
  - At release, ggbandage's bundled core (`inst/js/bandage.js`) still carries the old sentence; rebundle it.
- **Running:** the held-layout implementer, on plugin branch `hold` in `~/src/jbpgv-hold`, folder `ada:.../agents/hold-impl/`.
- **The held-layout build plan is done:** `todo/held-layout.md`. Build it on a new plugin branch once train one's plugin head settles.
  - The framing idea fails on replay: keep `fit` on the whole cut.
  - The cost is a smaller in-view drawing (chr18 1,009 → 199 px), so the approval page shows `fit` against `fixed`.
- **Fable truth review, done.** Scripts and logs are in `ada:~/work/walks8-gates/agents/fable-truth/`.
  - **Printed numbers:** no false one, once built against graph-fold `claims`. Over 480 sweep windows plus the six loci, held against the raw stretches and the vg GFA slices, 0 mismatches on:
    - node depths;
    - abutting and skip links;
    - 864 bands' per-length counts, range labels, "in place of" spans and "inserted after";
    - past-the-read nodes.
  - **The chr16 14,953,189 lead:** 460 is right. The old checker missed the 170 reversed walkers.
  - **False marks:**
    - the stepped default, fixed by the plain default;
    - `openVisit` at `fold.ts:841`, which always visits forward. A past-the-read node is then joined at both ends when some carriers are reversed: chr22:18,595,423 shows 81 + 1 links where there is one junction of 82. Seven nodes in 4 of 477 windows, all segdups. I confirmed it in the log.
  - **Sent to the implementer:**
    - the strand fix;
    - "42.95–42.95 kb" printed for equal rounded ends (`graphLabels.ts:815`);
    - "inverts" added to the key's "not drawn" sentence. A 386 bp inversion that 308 haplotypes carry at chr15 vanishes unsaid;
    - the band menu naming what is drawn under uniform width.
  - **Release step:** a stale graph-fold pin silently resolves 1.3.0 and prints wrong counts. Bump it, and put overrides in `pnpm-workspace.yaml`.
  - **Left open:**
    - painted pixels;
    - 127 of 4,026 thread "not drawn" amounts that the reviewer's model doesn't cover;
    - a check against the vg-deconstruct VCF.
- **Naming plan is done** (Fable; see `todo/name-off-reference-sequence.md`, last two bullets).
  - KIR is all segdup, so every label there would read "segmental duplication".
  - Order after train one is now: the held layout first, then naming led by plain insertions, then synteny rows for segdup and copy-number loci.
  - UCSC timed out ada's connections during the probe.

## Newest, 29 November late: the band implementer finished; nobody has checked its work yet

- **Heads (local, unpushed):** graph-fold `claims` 17c61b6, bandage-core `claims2` 53cdd5d, plugin `claims` 1788d1e2. Every plan item is built, including the four mid-run changes; each test fails on the old head and goes red under its plant (plants in `sessions-20261129/band/plants/`).
- **Runs:**
  - Full CI is green on graph-fold (235 tests) and bandage-core (2,133 tests).
  - The plugin's full run had 3 stale test expectations. They were fixed and those three files re-run green; the full plugin suite still needs one green run.
  - pane-fit-gate (now reading paint) and pan-steady-gate are green.
- **Pictures** in `sessions-20261129/band/<locus>/`, not yet checked by eye:
  - Under STEPPED, every hairline band reads as "all reach the longest length" (chr18 42.6–113 kb, LPA 5.5–111 kb, chr7 12.5–99.6 kb).
  - PLAIN's pale stretch corrects that where a band has several groups, though it is hard to see at KIR.
  - The fade diff no longer applies after the encoding change; if wanted, it is `lightness.scale`.
- **Flag for the owner:** removing `lengthLabelKey` also drops "a length beside a line" from unfolded graphs such as walk rows.
- **Known gaps:**
  - `figureSvg` exports and the standalone view's `writeGrammar` don't carry `encoding.site`, as with `sites`;
  - unchanged long "not drawn" key text.
- **Next:**
  - look at the `band/` pictures;
  - run the plugin's full suite once;
  - then continue from "Then, in order" below.

## Start here, 29 November evening: the session ended while the band implementer was still running

- **Running when the session ended, and not resumable from another session:** the Opus band implementer, in `ada:~/work/walks8-gates/agents/band-impl/`.
  - Its commits go on local `claims` (graph-fold), `claims2` (bandage-core, 340ff2d at last look) and `claims` (plugin), with nothing pushed. Its pictures go to `walks8-evidence/sessions-20261129/band/<locus>/`.
  - Its brief is `sessions-20261129/band-plan/plan.md`, plus four later changes sent mid-run:
    - length ticks are off by default, kept as an opt-in setting;
    - a `PLAIN-FADE` comparison picture, if cheap;
    - `PLAIN-TICKS` pictures at chr7 and LPA;
    - `band` and `ticks` reshaped into `encoding.site` (`sessions-20261129/grammar/plan.md`, "API (before 16.0.0)").
- **To pick up:**
  - Check the three branch heads against the plan's build order and its four changes.
  - Read the gate and plant logs in `band-impl/`.
  - Look at every picture in `band/`.
  - Hand whatever is missing to a fresh Opus implementer, briefed from the plan files. Every fix needs a test that fails on old code and a plant.
- **Then, in order:**
  - full CI in all three repos;
  - the eleven-page re-shoot as a contact sheet;
  - one user-view review;
  - the approval page;
  - release graph-fold 2.0.0, bandage-core 16.0.0 and the plugin (pins: bandage-core `package.json:59`, plugin `package.json:64`, the `minimumReleaseAgeExclude` lists; the uncommitted `file:` overrides on ada never land);
  - the deploy.
- **The approval page holds** BEFORE/AFTER pictures for each call:
  - plain band (baseline) against stepped, with the fade if shot;
  - ticks off, with the opt-in shown;
  - `fit` and 520 px (two default flips);
  - click-to-open held;
  - the four held-layout questions (`sessions-20261129/hold-plan/pics/`);
  - hover wording ("inserted after");
  - declining chr18;
  - the converged strategy's five calls (further down this file).
- **After train one:**
  - the held layout, built from `hold-plan/`;
  - naming off-reference sequence (`todo/name-off-reference-sequence.md`: KIR first, a failing base check, no paralog names in segdups);
  - site against bubble with `vg snarls`;
  - synteny blockers and grouped rows;
  - `todo/drawing-grammar-after-16.md`.

  Parked: `ideas/waiting-on-a-call/anchored-global-layout.md`.
- **Evidence from this session:**
  - `sessions-20261129/literature/review.md`;
  - the three direction reviews and two plan checks, as summarised below;
  - `click-open/`.
- **Owner rulings this session** (also in memory): length ticks off by default, opt-in only; drawing choices stated as a grammar of graphics.

## Read first, 29 November: pictures accepted; the technical review asks for fixes; ada unreachable

- **Pictures:** the owner and I looked at every `pane-fit-2/` pair and the pan series. Round two stands as built.
  - chr7 (both windows) and LPA are whole; chr15, chr18 and KIR are as before.
  - On a 3,000 px wide window the drawing fills about a third of the width, because the 520 px height sets the scale.
  - Older, not from this change: some one-ended spokes end in empty space without an edge mark (chr7:102,451,348's 75.1 and 83.2 kb).
- **ada:** on 29 November its port 22 timed out while ping answered, which looks like a fail2ban ban; the key also needs `ssh-add`. Nothing ran there this session.
- **Technical review (Fable, read-only, by reading only; nothing run). Verdict: ship after the fixes below.**
  - **Blocks release:** the thread key hover ("N haplotypes: X of smaller differences not drawn, in each", `bandage-core threadFold.ts:124-130,561`) sums graph-fold's `foldedAwayBp`. On a collapsed band, `fold.ts:1126-1128` counts the longest allele's length minus a walk's own as `skippedBp`, so lengths the band draws are called "not drawn". I confirmed it by reading. To settle by running: in the plugin's `threadFoldCut.test.ts` `INSERTIONS` fixture (600, 700, 1,600 bp, threshold 500), print `foldedCut(graph, 500).graph.paths.map(p => p.variation)`.
  - **Release step:** pins `bandage-core package.json:59` (`^1.3.0`) and `plugin package.json:64` (`^15.1.0`), plus the `minimumReleaseAgeExclude` lists.
  - **Should fix before release; each draws something the key contradicts:**
    - a collapsed site off a lit thread draws as a flat bar without ticks (`GeometryBuilder.ts:2686,2816`);
    - two lit threads through one band draw centred over each other, so a narrower thread hides under a wider one (`GeometryBuilder.ts:2760-2785`);
    - after a click opens a site, the key still says every off-reference node holds every length (`usePaneGestures.ts:557-573`, `threadFold.ts:653`, `threadKey.ts:41-44`);
    - under uniform node width (`size: 6`) the band is flat, while the key and the Sites menu (`sitesDrawn.ts:10`) promise thickness by haplotypes (`nodeWidths.ts:234-241`).
  - **Can follow:**
    - `pane-fit-gate.mjs:104-141,184`: its no-edge-mark check recomputes the model's own formula, so it cannot fail;
    - the plugin's "cut taller than the track" test no longer exercises a one-ended node;
    - clicking a band no longer opens node details;
    - check by hand that dragging the track's height under `fit` keeps `fit`;
    - leftovers: graph-fold `docs/migrating-to-0.1.0.md` (`clusterTolerance`, `branchLabel`), `test/sites.test.ts:24` `arms`, bandage-core's unused exports `threadsThrough`, `eventsAtNode` and `openBranchSpan`, and no docs for `sites`, `openSites`, the Sites menu or click-to-open.
- **Three direction reviews (Fable, 29 November): all say right direction, with corrections, and ship train one after its fixes.**
  - The three angles: a general pass, a field comparison (Bandage, sequenceTubeMap, odgi, PangyPlot, VRPG, waragraph, the amylase and PGR-TK figures), and an adversarial clean-slate pass.
  - What holds:
    - exact breakpoints, haplotype counts, and silence at read boundaries;
    - folding small variation before layout;
    - one mark per site where sites don't cross;
    - the reference as anchor;
    - the example pages (GSTM1 is the best picture in the set);
    - the synteny direction for copy-number loci.
  - Ahead of the field: a serverless range-queried graph with every walk, counts on every node and link, and the rainbow bridge to a linear browser.
- **Decided from the three (memories simplicity-first, arbitrate-dont-hand-back):**
  - **Train one ships after the blocker, the four should-fix items and the gate.**
    - A read-only Fable planner first sets how a lit thread crosses a band (overlapping lanes, flat bar).
    - `pane-fit-gate.mjs`'s no-edge-mark check must read what is painted and be proven with a plant.
    - The eleven-page re-shoot is looked at as a contact sheet.
  - **The plain band is the baseline; the stepped band must beat it on the approval page.** All three reviews ask for this.
    - The plain band: thickness is the site's haplotype count, its label is the length range, exact lengths are on hover, and ticks appear only where lengths differ by more than the fold threshold, which keeps LPA's 5.5 kb ladder.
    - The stepped band suggests shorter alleles are prefixes of longer ones, and the second key paragraph (`threadKey.ts:43`) only disclaims that.
    - Steps don't show at 1 px, and at chr18 the ticks are the loudest texture.
    - The implementer builds the plain band as an option, so both can be shot.
  - **Stop new sizing modes and edge-mark work.**
    - Three sizing modes, edge marks and two gates were built on a layout that re-forms on every cut. At chr7 a pan shows scales 1.27, 0.79, 2.04 and 1.52, and a line becomes a knot, then a ring.
    - One-ended stubs wait behind a held layout.
  - **After train one, in this order:**
    - **Held layout across pans** (`ideas/waiting-on-a-call/layout-plans.md`). Its owner calls go on the approval page as checkboxes, with the chr7 pan series as the picture.
    - **Naming off-reference sequence** (`todo/name-off-reference-sequence.md`), ahead of train two. The field comparison ranks it the largest gap: every tool people reach for names it. First step: a hover line naming the overlapping genes and repeat class from the HPRC release 2 Liftoff and rmsk bigBeds for one named carrier, at chr7 and KIR. Showing HPRC's own annotation with its source is not a claim by the viewer.
    - **Site against bubble, before any region code** (`ideas/waiting-on-a-call/complete-adjacency-for-a-bubble-layer.md`). At LPA and chr18, tabulate crossing-site groups beside the bubbles and chains of the same cut (gfatools or BubbleGun on `walks8-evidence/fab8f323/truth-slice/`), with acceptance criteria written first. If they agree, keep sites; if not, don't build the region tier.
    - **Synteny blockers.** Grouped rows, one per distinct structure with counts and gene models, become the way into copy-number loci (LPA, AMY1). The chips go first.
    - **A key with no sentences,** with a check that fails on a long entry, proven with a plant.
  - **Present as less wrong, not solved:** train one does not make chr18 or LPA informative.
  - **Not adopted:** "no step turns the layout to the pane"; `layout/orientToReference.ts` already does.
- **New owner calls for the approval page:**
  - the hover's "inserted after GRCh38 chr7:…" against graph-not-linearized, which the 0 bp rule in no-deletion-calls allows;
  - declining to draw pericentromeric tangles like chr18 with a plain statement, against pggb-support-priority's "refusing is the last resort";
  - the held-layout calls above.
- **Process lesson (adversarial review):**
  - In four days the handoff logged about fifteen reviews and planners and a dozen reversals.
  - The user-visible gains: false hovers gone, chr7 whole, chr18 from 260 nodes to 98, and cleaner pages.
  - The user-visible losses: AMY1, LPA, KIR, HLA, FLNA and MNS are off the example list.
  - Review less and build the next user-visible step.
- **Running now (29 November, after ada came back):**
  - **Band plan is done:** `walks8-evidence/sessions-20261129/band-plan/plan.md`. The unlabelled band gets the pale tail.
  - **Owner ruling: length ticks off by default**, kept only as an opt-in "Length ticks" setting, since they confuse viewers. The implementer was told mid-build. Exact lengths go in the hover, and LPA's ladder goes to synteny rows.
  - **Click-to-open is held.** One click at chr7 moves all 52 other nodes, median about 50 px (`sessions-20261129/click-open/`).
  - **Opus implementer is building it** in `ada:~/work/walks8-gates/agents/band-impl/`, with commits on `claims` and `claims2`. Pictures go to `sessions-20261129/band/<locus>/` (BEFORE, STEPPED, PLAIN, LIT*).
  - **Drawing grammar (Fable plan, `sessions-20261129/grammar/plan.md`):** before 16.0.0, `band` and `ticks` become one `encoding.site` statement (`siteEncoding.ts` beside `walkEncoding.ts`; the plugin's existing `encoding` slot). The drawing doesn't change. The implementer was told to do it after its current items. The rest is in `todo/drawing-grammar-after-16.md`.
  - **The held-layout plan is done** (Fable). Probes and replays are in `ada:~/work/walks8-gates/agents/hold-plan/`; pictures, scripts and tables in `sessions-20261129/hold-plan/`.
    - **Design:** a force-layout track cuts twice as wide (three snap levels), keeps that cut while the view is inside it and the fold hasn't drifted 2×, and at handover lays the new cut out fresh, with no seed or turn, morphed in.
      - Click-to-open and the `sites`/`links` settings re-fold inside the held cut.
      - Plugin only, roughly 150–250 lines (`host.ts`, `LinearGraphDisplay/model.ts`). Core needs nothing, and no sizing machinery goes away.
    - **Measured:** over a pan of two view widths, new layouts drop from 3 to 0–1 (chr7 1; chr15, LPA and KIR 0). Each handover is rarer, not gentler: 173 px at chr7.
    - **Cost:** at chr7 the part of the drawing in view shrinks from 721 to 353 px under `fit`; KIR's grows.
    - **Seeding, turning to match and best-of-8 seeds all failed on numbers.** They carry the curl forward and turn the reference 86–159°.
    - **Owner questions for the approval page,** each with the planner's recommendation and picture in `hold-plan/pics/`:
      - how wide to hold: today, twice or four times (twice; `chr7.pan.png`, `chr7.width.png`, `KIR.*`);
      - at handover, as fresh or turned up to 30° to match (as fresh; `chr7.pan-poses.png`);
      - on zoom, re-fold once the zoom has halved or quartered (halved; `chr7.zoom.png`);
      - accept that one view can draw two ways depending on the held cut (yes; `chr7.path.png`).
    - **The literature backs this design** (`sessions-20261129/literature/review.md`):
      - full stability or none beats medium stability (Purchase & Samra 2008). That argues for "as fresh" at handover rather than a 30° turn to match.
      - animate the handover rather than cut to it (Archambault & Purchase 2016).
      - The rainbow already holds reference nodes' identity, so what the hold fixes is grey sequence and overall shape.
      - The stronger option, anchoring every window to one stored layout as PangyPlot does, is a format change: `ideas/waiting-on-a-call/anchored-global-layout.md`.
    - **Not settled:**
      - the design has only been replayed, not run in the plugin;
      - restoring a session may cut again (`cutFoldBp` is volatile);
      - chr18 and the node limit are untested;
      - `pan-steady-gate.mjs` needs the new clauses the plan lists.
  - If this session ends before either finishes, read those folders; neither agent can be resumed from another session.
- **Plan checked by two more Fable reviews (user value; soundness and risk): both say execute with named changes. Adopted:**
  - **Held layout needs a new plan; the 18 November one doesn't hold today's fault.**
    - Its hold is released once the sizing cut leaves the held cut. The chr7 pan at constant zoom moves cuts 102,400,000 → 102,465,536 → 102,531,072 (`pan/pan.json`), and none is inside the one before. Every step would still re-lay out. I checked both files.
    - It also scoped out folded tracks, which is today's default, and it reads `referenceScale` and `fixed`.
    - A read-only planner against today's heads must cover pan at constant zoom, the fold held or re-folded (a held fold leaves up to about 80 px undrawn after an 8× zoom), and click-to-open inside a hold. The approval checkboxes come from that plan.
  - **Three plain-band rules must be fixed before the implementer starts:**
    - Ticks are exactly the groups `openSites` would draw, computed in graph-fold, so a click opens as many nodes as there were ticks. The "adjacent gap" rule is the removed `arms`; I checked that `cluster.ts` groups by distance to the most-carried leader.
    - A rule for a band whose range label didn't fit; otherwise it reads as "N haplotypes carry the longest length".
    - One rule for a lit thread through a band, covering both bands, so the approval comparison is like for like.
    - Ticks follow zoom (`10 × snapLevel / pane px`, `model.ts:263-274`) but stay steady on pan. LPA's ladder survives up to about a 740 kb window at 1,400 px.
  - **Train one: build the plain band and trim the key's band paragraphs in the same train.** The flat-bar repair off a lit thread only matters if the stepped band wins; hold it until the owner chooses.
  - **Click-to-open re-folds and re-lays out the whole cut,** because `openSites` is in the cut key (`settingActions.ts:172-174`, `loadActions.ts:454`). Shoot a before and after click at chr7. If the picture re-forms, ship the `sites` setting and hold click-to-open.
  - **Naming starts in parallel with the layout wait, at KIR plus one plain insertion, not chr7.** chr7's paralogs (POLR2J, RASA4, UPK3BL, SPDYE) are where lifted annotation misnames copies. Rules:
    - write the trust rule and its failing check first: the GenArk 2bit bases at `[hapStart, hapStart+ownBp)` must equal the carrier's node sequence, proven with a shifted `hapStart`;
    - the label names its one carrier and the source's own ID, and never stands for the band's other haplotypes;
    - it ends in a visible mark, not only a hover.

    It needs a `sample#haplotype` → GCA table on the plugin side, a join by member and site (graph-fold's types drop `hapStart`; bandage-core `gfa/departures.ts:18` keeps it), and `missingBp` left unnamed.
  - **Site against bubble:** use `vg snarls`, not gfatools or BubbleGun (the slices carry no rGFA tags, and BubbleGun isn't installed). Cut a chr18 slice first; `truth-slice/` has only `kiv2` and `c4`. "Agree" means each crossing-site group's reference hull equals one top-level snarl or chain interval. A study, not a build slot.
  - **Synteny for copy-number loci:** ribbons between adjacent rows plus gene models per row, which is the owner's minimum. Gene models need the same GenArk join, so naming comes first. Cap the rows with a remainder row, as on the GSTM1 page.
  - **Each dropped locus gets a line saying what restores it:**
    - KIR: naming;
    - LPA and AMY1: grouped synteny with a row cap;
    - HLA, FLNA and MNS: no step yet; each needs an item or a stated decline.
  - **Declining chr18 needs a trigger rule,** and its statement is a claim. no-walk-lanes asks for a graph or synteny answer first.
  - **`pan-steady-gate.mjs:133-140`** asserts path independence; a held layout must rewrite it.
- **Next, once ada answers:**
  - **one read-only Fable planner:** the three plain-band rules (ticks from `openSites` groups, unlabelled band, lit thread through either band), plus the chr7 click-to-open check;
  - **an Opus implementer on `claims` and `claims2`:**
    - the blocker;
    - the should-fix items, except the stepped-only flat bar;
    - the paint-reading gate;
    - the plain band as an option;
    - the trimmed key paragraphs;

    each with a test that fails on the old code;
  - **then** the eleven-page re-shoot as a contact sheet, the user-view review, the approval page (plain against stepped, hover wording, chr18 decline, `sites` with or without click), the release and the deploy.
- **Read-only, needs no ada, can start any time:** the held-layout planner against today's heads, and the naming trust-rule design.

## Earlier, 28 November late: pane-fit round two is built and green

- **Heads (local, unpushed):** bandage-core `claims2` 6d69d18, plugin `claims` d05c661c.
  - Built: the `fit` default, a 520 px track, `oneEnded`/`countedNodes` left out of `shownBounds`, `grow` resize leaving for `fit`, and the stress layout reading `scaleRoom`.
  - A spoke whose label anchor fell off the pane now gets label spots on its visible stretch.
- **Gates** `pane-fit-gate.mjs` and `pan-steady-gate.mjs`: red on old code, green on new, red on all four plants (diffs in `ada:~/work/walks8-gates/agents/pane-fit/`). Full CI is green in both repos: core 2118, plugin 1275.
- **Pictures** in `walks8-evidence/sessions-20261128/pane-fit-2/`, as the implementer reports them; not checked by eye yet:
  - LPA is whole, nothing clipped.
  - chr7 is whole but at scale 1.27 against 3.51.
  - chr15 is about the same as today; three of its five clipped spokes are unlabelled (no room, or crowding).
  - chr18 is the same as today.
  - KIR is unchanged.
  - Pan series in `pan/`: at chr7 pan 2 the re-cut scale drops to 0.79 and the reference curls into a hard-to-read knot. That is the per-cut layout thread, out of scope here.
- **The plugin build uses an uncommitted `file:` override** to `pane-fit/pack/`; swap it before anything lands.
- **Next:** look at every pair, then continue with the steps below.

## Earlier: the pane-fit round two implementer (finished, see above)

- **When this session ended,** an Opus implementer was building the revised decision below, on bandage-core `claims2` (on top of bae6357) and plugin `claims` (on top of d18fd944). It cannot be resumed from another session.
- **To pick it up:** check the branch heads, then `ada:~/work/walks8-gates/agents/pane-fit/` (gate logs and plant diffs) and `walks8-evidence/sessions-20261128/pane-fit-2/`. Commits are local only. A plugin build uses an uncommitted `file:` override in `pnpm-workspace.yaml` to a tarball under `pane-fit/pack/`; swap it before anything lands.
- **Done means:**
  - both gates (`pane-fit-gate.mjs` and `pan-steady-gate.mjs`) are red on 00386519 + 4c70e93, green on the new heads, and red on each plant;
  - full CI is green in both repos;
  - six BEFORE/AFTER pairs (chr7 ×2, chr15, LPA, chr18, KIR) plus a chr7 pan series are shot;
  - the spoke-label question is answered.

  Anything missing gets finished by a fresh Opus agent, briefed from this section.
- **Then the next steps continue as listed below:**
  - look at every pair yourself;
  - re-shoot the eleven jb2hubs pages on the final stack;
  - one technical and one user-view review;
  - the approval page, with this section's two default flips added to the five calls;
  - the release and the deploy.

## Pane fit, 28 November evening: a Fable plan, and an Opus implementer building it

- **Cause (Fable, probes in `ada:~/work/walks8-gates/agents/pane-fit-plan/`, checked at bandage-core `pipeline.ts:779-798` and plugin `model.ts:189-193`):**
  - The default `trackFit` `fixed` limits the zoom by the reference's height alone (`referenceScale`), so anything off the reference clips by design. No track height or layout fixes it at the window's zoom: chr7's cut is 3650 × 1646 px for a 2691 × 200 px pane.
  - `grow` has the same rule against `growMaxHeight` and then clips at the cap, which makes it worse than `fixed`.
  - The site band is not the cause. Open sites clip as much.
  - The menu text "Graph at the view's zoom" is false, because reference nodes are not drawn at the ruler's px/bp.
- **Decision:**
  - `grow` becomes the default and scales the whole cut into `growMaxHeight` through `cutScale`, using one shared `trackScale` in core.
  - `fixed` stays as an option.
  - The labels are reworded.
  - `scripts/pane-fit-gate.mjs` in the plugin fails on any top or bottom edge mark at the five loci.
- **Visible to the owner, so it goes on the approval page:**
  - the track opens up to 800 px tall, and its height changes with each cut;
  - at chr7 the reference no longer spans the pane;
  - chr15's long one-ended bands set the scale;
  - LPA is still cut at the key column, with no side mark.
- **Implementer:** Opus, in `ada:~/work/walks8-gates/agents/pane-fit/`, commits on `claims2` and `claims`. Pictures go to `walks8-evidence/sessions-20261128/pane-fit/`.
- **Round one, built and set aside:** bandage-core bae6357 and plugin d18fd944 made `grow` the default and are green. In the pictures (`pane-fit/`):
  - chr7 is good.
  - chr15 is worse: its one-ended spokes set the scale and shrink the structure to a knot.
  - LPA is cut at the left edge and at the key column.
  - `grow`'s height follows each cut (800 → 325 px at chr18).
- **Revised decision (the same Fable planner, pan probes in `pane-fit-plan/panout/`):**
  - The default becomes `fit`, in a steady track of 520 px.
  - Nodes off the reference with links at one end only (`oneEnded`) don't count toward `shownBounds`. They clip with ▼ marks, as before.
  - `grow` and `fixed` stay as options.
  - New gate: `scripts/pan-steady-gate.mjs`.
  - Re-cuts still rescale under every sizing (up to 2.6×, `fixed` 3.7×). That needs layouts that persist across cuts, which is its own thread.
  - The Opus implementer is building it on top of round one. Pictures go to `pane-fit-2/`.
- **Owner sees:** two default flips (`fixed` → `fit`, and 300 → 520 px), chr7 and LPA whole but smaller, and spokes clipped again.

## Latest, end of 28 November: train one is built; the pane fit is the one thing left before review

- **Heads (all committed, nothing pushed):**
  - graph-fold `claims` 5eb5840: exact breakpoints; `beyond` is not counted as read; `foldProblems` checks a departure's own bp and links nobody walks; `arms` and `clusterBy` are removed; `openSites` takes a list or `'all'`.
  - bandage-core `claims2` 4c70e93: `passedBy` deleted; the cut-route split, with a chr16 segdup fixture; `sites: 'open' | 'collapsed'`, collapsed by default; the stepped band (thickness is the haplotypes at least that long, with a tick at each exact length); the key line follows `sites`.
  - plugin `claims` 00386519: a `sites` slot, a "Sites" menu entry, and a click that opens or closes a site.
  - sweep `claims-sweep` 92bab95.
  - Tarballs: `ada:~/work/walks8-gates/agents/fold-200/pack/` (`gf-5eb5840.tgz`, `bc-4c70e935c.tgz`, `manifest.tsv`). The plugin is not packed.
- **Checks, all on ada:**
  - Full CI is green: graph-fold 233 tests, bandage-core 2,110, plugin 1,273.
  - The sweep passes all six lists, and its four plants each go red.
  - Code plants each go red: the ternary, `beyond`, `passedBy`, the split, constant width, a tick moved 1 bp, and a threshold-dependent step.
  - Truth checks: 0 zero-depth, 0 "0 haplotypes", and 0 false "inserted after".
  - 2-11 wrong link counts per list remain, all in the reviewer's old baseline and unexplained (for example chr16 14,953,189: 460 printed, 291 crossing).
- **Pictures** in `walks8-evidence/sessions-20261128/site-band/<locus>/`, with `AFTER-200.png` re-shoots in `fold-release/<item>/`:
  - chr18 works: 260 nodes become 98, with readable bands.
  - KIR and chr15 read, but their bands are thin.
  - **chr7's two big sites and LPA fail:** the long bands run off the pane, even at 1,300 px. The pane fit in the plugin does not contain long nodes. It is unsolved, and it is the next fix.
- **Next, in order:**
  - Fix the pane fit for long bands. It is in the plugin's fit, not in the band.
  - Re-shoot chr7 (both sites), LPA, KIR, chr15 and chr18.
  - Re-shoot the eleven jb2hubs pages on the final stack. jb2hubs gets collapsed sites by default through `foldThreads`.
  - One technical and one user-view review.
  - The approval page, with the five owner calls listed under "Converged strategy".
  - Release graph-fold 2.0.0, bandage-core 16.0.0 (`package.json:59` set to `^2.0.0`) and the plugin (`package.json:64` and `pnpm-workspace.yaml:10`). BandageJS and ggbandage need nothing. Then deploy.
- **Also not done:** a per-step hover on the band, and a bandage-core docs page for `sites`.

## Read this first: where it stands, 28 November (session ended low on tokens)

- **Nothing pushed to package repos, released or deployed.** Heads, all local worktrees:
  - graph-fold `claims` a1a1698 (`~/src/graph-fold-claims`): fold release fixes, plus the site-collapse data and guards
  - bandage-core `claims2` dfb8e51 (`~/src/bandage-core-claims2`): hover and key fixes, with the page builder's `keyCounts` commit picked in. `claims` d64ccc8 (`~/src/bandage-core-claims`) is the page builder's own branch (`keyCounts`, `loopLengths`). Merge `loopLengths` (3a5ac79) into `claims2` before release.
  - plugin `claims` 859dd753 (`~/src/jbpgv-claims`)
  - plugin `synteny-neighbours` (`~/src/jbpgv-synteny`): synteny step 1, possibly unfinished
  - jb2hubs `page-truth` 9e7943d8b9fd (`~/src/jb2hubs-page-truth`): twelve graph pages done. The pnpm override is uncommitted, on ada only.
  - sweep: gfa-to-tabix `claims-sweep` 96cd135 (`~/src/gfa-to-tabix-claims-sweep`)
- **Two agents were running when the session ended.** They cannot be resumed; read their folders.
  - Fable plan for the fold release's three open problems: links nobody walks ("0 haplotypes" in the key), drawing a collapsed site as bundled arms, and what one branch node claims when same-length members walk different nodes. The plan also covers the unclassified sweep reds (chr16 segdup cut joins, VNTR chr1:598,700, chr15 website length). Probes in `ada:~/work/walks8-gates/agents/fold-hard-plan/`. If it left no verdict, rerun it. Its brief is the three problems, as stated in the "Fold release round 3" bullet at the end of this file.
  - **Synteny step 1 finished** (plugin `synteny-neighbours` b45a94b0 in `~/src/jbpgv-synteny`, from 10.15.0):
    - **Commits:** cc519fcf is our own lane-pair aligner, with no gbz-base in the walk adapter: a primary chain plus secondary chains of 100 bp or more, records carry `pairing`, and `droppedBases` reports what goes undrawn. b45a94b0 makes `'neighbours'` the default.
    - **Runs and tests:** full suite, typecheck and lint all 0 on ada. `pairCoverage.test.ts` runs on an AMY1 cut; it fails 16 of 50 tests on old code, and three planted breaks each turn it red.
    - **AMY1 coverage:** each adjacent pair goes from 26–40% to 100%, with reversed ribbons drawn as blue crossings. LPA, KIR and chr7 are unchanged pixel for pixel.
    - **Pictures:** `walks8-evidence/sessions-20261128/synteny-step1/`. I looked at AMY1's AFTER; it reads as a real multiway figure.
    - **Left open:**
      - lane chips ("94 kb deletion …") come from jbrowse-components `MultiWaySyntenyDisplay/laneHeader.ts` `laneHeaderRows`, a one-line change there;
      - faint secondary ribbons cross the AMY1 window as noise; make them paler via `ribbons.encoding.opacity` keyed on `pairing`, or raise the secondary floor;
      - jb2hubs `LANE_HEIGHT_PX` 40 → about 110.
- **Fable fold plan done** (probes and patched stacks in `ada:~/work/walks8-gates/agents/fold-hard-plan/`):
  - **These block 2.0.0:**
    - `fold.ts:374` routes a drawn insertion back to where it left when its carriers skip less than the threshold. That tolerance moves geometry and causes every link nobody walks, plus 88/708 false `site` and `refEnd` values. Fix: always `right`, and delete `passedBy`.
    - `wholeEnd` counts `beyond` as read, which causes the chr16 against/along flip and the chr15 website length. Fix: only `nowhere`, and `elsewhere` with 0 missing bp, make an end read.
    - The cut-route split in bandage-core `threadFoldInput` at the chr16 segdup.
    - A branch node's claim restated in the docs and a key line: grouped by breakpoints and length, sequence inside not compared.
    - Arms made a disjoint partition.
  - **Can follow 2.0.0:** the site band, drawn as one layout node with each arm as an offset lane at its own drawn length, or as nested arcs. The default stays open until the owner decides.
  - **Implementer:** an Opus implementer is on all of it, in ada `agents/fold-200/`. Pictures go to `sessions-20261128/site-band/`, plus VNTR before/after pairs at chr14:20,008,235, chr5:1,295,392 and chr16:88,732,067.
- **Second direction review (Fable), keep with changes:**
  - **Fold:** the truth fixes converge (graph-fold 3742beb, bandage-core d9600b5 committed since). Ship 2.0.0 truth-only, sites open.
    - The arm partition depends on a pixel threshold, so it varies with zoom. A third site-mark variant was added to the implementer's brief: one node with every carrier's length as a tick.
    - Every `fold-release` picture is stale; re-shoots are in the brief.
  - **Tangle loci (chr18, LPA):** need one region node per overlap group with a synteny on-ramp, triggered by the data and not by a size. Not built.
  - **Pages:**
    - Hold CYP2D6 until gfa-tabix's join fault is fixed. Its row "13.7 kb insertion" contradicts its own graph; the truth is 12.2 kb plus 1.56 kb.
    - RHD and GSTT1 inversion rows light nothing visible, so apply the FLNA rule.
    - Rows naming "inversion" or "duplication" need an owner tick.
    - C4, FCGR and PGA rows are true but read as two events.
    - Long-term, page grouping moves onto graph-fold sites.
  - **Synteny:** meets the minimum at KIR, LPA and chr7. Before users see it:
    - chips off or neighbour-relative (jbrowse-components `laneHeaderRows`);
    - a key line saying a ribbon joins sequence on the same graph node;
    - one row scale or a stated rule (rows are "squeezed 1.5×-3×");
    - paler secondary ribbons;
    - one representative row per haplotype group.

    Then AMY1, LPA, KIR and FLNA come back as synteny pages. Look at HLA first. MNS stays off.
  - **Approval page last, from fresh pictures only:**
    - chr7:102,489,801 now, with lanes, arcs and ticks;
    - chr18 and LPA now;
    - the twelve pages, with CYP2D6, RHD and GSTT1 flagged;
    - synteny BEFORE/AFTER, plus the question of lanes display or stacked view.
- **Converged strategy (Fable decider, 28 November; probes in `ada:~/work/walks8-gates/agents/converge/`). This supersedes the earlier corrections where they differ.**
  - **The unit is the site,** defined only by where walks leave and rejoin the reference. Lengths are never partitioned.
    - Sites whose replaced intervals partly overlap without nesting "cross". A connected group of three or more crossing sites is a region, collapsed by default and openable. A single crossing pair stays open.
    - Measured: chr7, CYP2D6, C4, chr15, CFHR and GSTM1 have 0 crossing pairs; RHD 2 sites; KIR 6; LPA 19; AMY1 33-37; chr18 58-59; chr20 61-62. No locus changes class with the threshold.
  - **The site mark** is one band at the longest carrier's length, its thickness stepping down so that at each point it is the number of haplotypes at least that long, with a tick at each distinct length.
    - Lanes, arcs, arms, `clusterBy: 'length'` and the threshold partition are dropped.
    - Length stands in for sequence at the drawing threshold: 0 of 12,252 pairs at chr7:102,489,801 differ by a run of threshold size or more.
  - **A collapsed region** shows each haplotype's own length between the region's outer ends. LPA gives a clean 5.5 kb ladder from 31 to 175 kb; AMY1 has modes at 20, 115, 205, 300 and 395 kb.
  - **Synteny** is a separate view, reached from a collapsed region, and sits below the graph on copy-number pages. It is never a page by itself. Its blockers, in order:
    - chips off;
    - a key line for what a ribbon means;
    - one bp scale across rows;
    - one representative row per fold route, most-carried first, with its count;
    - paler secondary ribbons.
  - **Pages:**
    - Eleven ship in train one on their present grouping, after a re-shoot on the final stack. They are rebuilt on sites in train two.
    - CYP2D6 is held until rows-on-sites reads it as two insertions.
    - RHD and GSTT1 inversion rows stay but are not clickable. The real fix is that a lit row's links draw in its colour.
    - "Inversion" only where the walk steps the same reference nodes reversed with 0 bp net. "Duplication" goes.
    - C4, FCGR and PGA rows stay as two sites.
  - **Train one:**
    - graph-fold 2.0.0 and bandage-core 16.0.0 wait for the stepped band, and sites are collapsed by default. The truth-only release with sites open is reversed.
    - Then re-shoots, one technical and one user-view review, the approval page, the release and the deploy.
  - **Train two:** crossing groups in graph-fold (with the read widened to a region's ends), the region band and the synteny on-ramp, the synteny blockers, rows on sites, and the AMY1, LPA, KIR and CYP2D6 pages back.
  - **Owner calls, at most five:**
    - the stepped band as default (chr7 ×2, chr15);
    - collapsed regions and the three-site line (LPA, AMY1, chr18, KIR);
    - the eleven pages;
    - synteny as what a region opens (AMY1, LPA, KIR);
    - row wording ("inversion" under the 0 bp rule, no "duplication").
  - **Underbuilt, still open:**
    - a count of walks not read across a region;
    - the window dependence of open sites and of `chain.ts:109-125`;
    - pane fit;
    - the gfa-tabix join fault;
    - tube maps.
  - **Implementer redirected:** stepped band only, `arms` and `clusterBy: 'length'` removed, collapsed by default, BEFORE/AFTER in `site-band/`.
- **Owner rulings, 28 November:**
  - No walk lanes or walk rows shown to users.
  - Individual walks are shown only as a true multiway synteny rendering: ribbons between adjacent rows and gene models per row ("the only way this really works for me").
  - The lanes button and the walk-rows pages are dropped.
- **Decided by reviews:**
  - one release train, with site-collapse in graph-fold 2.0.0;
  - a collapsed site draws as its arms bundled at their own thickness;
  - no route-haplotype floor;
  - pages carry no counts or loop lengths in the graph, and the row is the only number.
- **Next, in order:**
  - read or rerun the Fable fold plan, and have Opus build it;
  - check synteny step 1 and finish it;
  - look at CYP2D6's "13.7 kb insertion", two insertions 1 bp apart that gfa-tabix joins into one, before CYP2D6 goes on the approval page;
  - build one approval artifact for the owner, with BEFORE/AFTER pictures:
    - the fold release: chr7 lost and restored, the hard sites chr7:102,489,801, LPA 160,643,075 and chr18 20,851,485-20,921,479, and the default for site collapse;
    - the twelve example pages (`sessions-20261128/jb2hubs-pages/`);
    - synteny: the neighbour ribbons, plus the owner's two questions. Is the lanes display what they mean, or the stacked linear synteny view? Do the six unlisted loci come back as pages that open it?
  - release graph-fold 2.0.0, bandage-core 16.0.0 and the plugin (pins: bandage-core `package.json:59`, plugin `package.json:64` and `pnpm-workspace.yaml:10`), move the hosts, and deploy genomes.jbrowse.org.
- **Trap:** a shared-scratchpad `bc.bundle` may have been overwritten between agents. Bundle from the worktrees, not from the scratchpad.

# Claims fixes and the pangenome page: handoff, 27 November

## State

- **Released and done this session:** bandage-core 15.1.0, plugin 10.15.0 (`latest/` rehosted), BandageJS demo, ggbandage, jb2hubs pin. See `2026-11-24-landing.md`, last section.
- **Not deployed:** genomes.jbrowse.org. It waits on the owner's approval page.
- **Two implementers were running when the session ended.** They cannot be resumed from another session; read their branches and evidence folders instead. Heads when this was written (both may have moved since, all clean):
  - graph-fold `claims`, `~/src/graph-fold-claims`, c633b5f
  - bandage-core `claims`, `~/src/bandage-core-claims`, 589be8e
  - plugin `claims`, `~/src/jbpgv-claims`, 98a74891 (branched from `unstated-axis`, now main)
  - jb2hubs `page-truth`, `~/src/jb2hubs-page-truth`, 4bdeaa53
  - ada folders: `~/work/walks8-gates/agents/claims-fixes/`, `agents/jb2hubs-page-truth/`
  - a consumer may hold an uncommitted or last-commit `file:` pin to a packed tarball; swap it before anything lands

## What each was asked to do

- **Claims fixes** (`todo/claims-inventory.md` has the plan, the classification and the clustering ruling):
  - graph-fold: clustering joins only sites with identical breakpoints, inserted length within the threshold, in two variants (A threshold only, B also within 5%); context bp out of "folded away"; event sentences removed, `ThreadEvent` kept as data
  - bandage-core: depth and width keys count haplotypes, exact depth (walks at least 1 bp), edge nodes print no length and an open range, "folded away" keeps its amount
  - plugin: hover event lines removed
  - proof owed: a test per fix that fails on old code, the seven-walk fixture (`stack.mjs`, reproduced on the cap), per-haplotype invariant checks with planted breaks, the sweep before and after, BEFORE/AFTER pairs in `~/src/walks8-evidence/sessions-20261127/claims-fixes/`
- **jb2hubs page truth** (`todo/jb2hubs-rows-and-lit-lanes-disagree.md`, `lane-label-names-a-haplotype-twice.md`, `hosted-views-that-draw-nothing.md`, `jb2hubs-sweep-and-deploy-core15.md`):
  - a row and its lit lane agree or the lane carries no count; GSTM1's rows true; one denominator; no repeated names; `compactKey: true`
  - proof owed: `check-pangenome-graphs` red on production and green on the branch, a VCF check of the 12 pages the audit skipped, BEFORE/AFTER pairs in `sessions-20261127/jb2hubs-page-truth/`
  - the website folds with clustering on (`pangenomeGraphLayout.worker.ts:15`), so it needs the new graph-fold too

## Next

- Check each branch against its brief yourself: run the fixture, read the diffs, look at every BEFORE/AFTER.
- One technical and one user-view Fable review of each batch. A planned second Fable read of the pangenome page's design (can rows named as deletions and lanes counted from folded walks be reconciled, or should one go) was not started.
- Pick clustering variant A or B from the pictures.
- One approval page for the owner, BEFORE/AFTER pairs: hover event lines gone, clustering at chr18:20,853,563, chr20:30,005,257, chr7:102,451,348 and chr15:23,213,108, depth and width keys, edge nodes, "folded away", and the genomes.jbrowse.org pages that change.
- After approval: graph-fold major, bandage-core, plugin, hosts, with the release gates; then jb2hubs sweep and deploy from ada.

## Evidence, all under `~/src/walks8-evidence/sessions-20261127/`

- `hosted-audit/` (brief, findings.jsonl, shots), `claims-classify/`, `claims-plan/`
- ada: `agents/fold-steer/` (clustering probes), `agents/claims-classify/`, `agents/hosted-audit-2/`

## Traps met today

- ada's `~/.cache/puppeteer` vanished; `node node_modules/puppeteer/install.mjs` in the plugin checkout restores Chrome.
- ada's shell is zsh; `lib.sh` helpers need `bash -c`.
- `~/.claude2` hit its monthly spend limit on 27 November (weekly reset 2 December); this session ran on `~/.claude`.
- Leftover merged worktrees to remove once the `claims` branches no longer need them: `~/src/BandageJS-unstated-axis`, `~/src/jb2plugins/jbrowse-plugin-graphgenomeviewer-unstated-axis`.

## jb2hubs `page-truth` reported (head 17859a5c, unpushed, unreviewed, its claims not yet checked by anyone)

The session hit its usage limit as this arrived. What the implementer says:

- A row is lit only where exactly one thread holds its haplotypes and no others (`litThreads`, `pangenomeWalkCut.ts:72`); the cut holds only placed haplotypes; graph shares are off (`nodeShares: false`); `compactKey: true`.
- GSTM1's cause was not the VCF states: `@gmod/gfa-tabix` joins departures under 50 bp apart and marks a join only by net length (`esm/structuralForms.js:68`, `:110-111`), so 82 haplotypes with the deletion and the insertion 20 bp on read as GRCh38's structure. Now a "realigned" row (15% / 66% / 18%, lanes 70, 305, 82).
- `check-pangenome-graphs`, extended: 18 of 18 ok on the branch, 18 of 18 fail on production. Suite 905 of 905, typecheck and lint 0.
- **Worse, to decide before it lands:**
  - 23 of 73 drawn rows light nothing when clicked, and the page does not say why;
  - LPA opens on its whole 130 kb window as an unlit 50-node tangle, undoing "LPA per row" without a decision;
  - shares on loops and deletion arcs are gone, including the arc share approved on 25 November; one denominator needs bandage-core to leave GRCh38's own walk out of its shares;
  - RHD's reference row is lit by default and not when clicked;
  - AMY1 still opens with no graph (145 nodes against a 60-node limit).
- **VCF check of the 12 pages:** many agree; the page undercounts at FCGR, MNS, PGA, KIR (missing haplotypes sit in "other forms" or are unplaced, so "N of M aligned here" undercounts); KIR 28.3 kb and 48.3 kb insertions, LPA's KIV-2 changes and AMY1's duplications disagree both ways. Not fixed.
- For bandage-core, not done: `threadLayers` skipping a pick it holds, `threadLabel` dropping repeats, `pickLabel` keeping `#1`.
- BEFORE, AFTER and MAIN (`origin/main` on a dev server) for all 18 pages: `~/src/walks8-evidence/sessions-20261127/jb2hubs-page-truth/<page>/`, with `pairs.jsonl` and `findings.jsonl`.

## Claims fixes reported (unpushed; ada refused connections before the last runs)

- **Heads:** graph-fold `claims` 263b0c5, bandage-core `claims` 9c7895f, plugin `claims` 98a74891. No `file:` pin is committed; the pins are uncommitted on ada.
- **Clustering:** only sites with identical breakpoints join, inserted lengths under the threshold apart (variant A, the default); `clusterTolerance` given adds a share bound (variant B). The seven-walk fixture draws `a c d f` on the branch (rerun here).
- **Implementer's cluster check** over the 480 sweep windows, each walk against its own plain fold: released 5,148 branches and 67 red windows, cap 5,792 and 57, A 5,500 and 0, B 6,417 and 0, unclustered 11,987. Before any fix 1,656 clustered alleles in 36 of 477 windows were moved by the threshold or more, the worst 3,233 bp.
- **Also built:** `outerBp` out of "folded away"; event sentences and `ThreadEvent.text` gone; depth counts haplotypes that walk at least 1 bp (0 of 3,469 interior nodes disagree); link passes count a haplotype once; width keys say haplotypes; edge nodes print "GRCh38 chr4, to 100,323,689".
- **Run on ada:** graph-fold lint, format, typecheck, 296 tests, build and pack all 0. bandage-core lint, typecheck and suite 0 at 589be8e; format failed on one test file, fixed in 9c7895f, not rerun.
- **Not run:** the plugin's full suite, typecheck and lint (related tests 243 of 244, the one failure fixed and not rerun); the sweep with the five new templates and the open-range matcher; the three planted breaks on the new stack; the chr15 and "folded away" picture retakes.
- **Pictures:** `~/src/walks8-evidence/sessions-20261127/claims-fixes/` (BEFORE, AFTER, AFTER-B). Looked at chr18 and chr7: depth 92 becomes 88 at chr18, keys read haplotypes, and both are somewhat busier (chr18 284 to 347 nodes, chr7 45 to 60; the "206-216 kb" box becomes four). A and B draw alike at chr7 and chr20.
- **Left red by design or not in the batch:** edge name, edge depth and "Edge:" link ends against a wider read; website shares; "nodes folded into it" in a deeper read of the cut route.
- **ada:** the ssh master died and one reconnect on 27 November was refused. No further ssh until the owner says it is up.

## Fable review of jb2hubs `page-truth`: do not land as it stands

Read-only review as a technical reader and a first-time visitor; it had no ada, so it checked against the hosted walk file (GSTM1, RHD, KIR), ran no tests, and did not view every BEFORE and MAIN picture. Three citations checked here (`litThreads`, `PLACED_SLACK`, the "drawn, not lit" note).

- **Keep:** the cut restricted to placed haplotypes, `compactKey`, GSTM1's three rows (70, 305 and 82 are true of the walks), graph shares off for now.
- **Redo the lighting.** Lighting only an exact row-thread match leaves 33 of 83 row clicks with no lit lane and gets worse under identical-breakpoint clustering (PGA's 172 lane splits to 122 and 50). Ruling to build: split each folded thread by row membership in page code, one path per (thread, row) with the intersection as its members and count. Every drawable row then lights its own carriers on each route they take, and lane counts sum to the row (HBA 29 + 1, KIR's deletion 28 + 6). Unprototyped: lane stacking where a row fans over many threads, and whether `figureSvg` takes split paths.
- **Required with it:**
  - HLA, KIR and LPA per row by an explicit rule, not by `FOLDED_NODE_LIMIT`;
  - "realigned" replaced by what the walk does ("18.4 kb deletion, 18.4 kb insertion", both marks drawn); the rule tests length only (`pangenomeWalkForms.ts:96-107`, `:183-199`), and a joined departure with net change over 10% and under the floor still reads as GRCh38's structure;
  - land with or after the graph-fold change, and re-sweep;
  - alt text "lit: none" on unlit graphs (`PangenomeGraph.tsx:87`);
  - `check-pangenome-graphs` fails on a drawable row that lights nothing, an opening view with no lit row, and lit members that differ from the row's carriers; each proven by a planted break.
- **False on production today, untouched by the branch:** KIR's "29.6 kb deletion, 7%" holds 6 haplotypes that skip 31.3 kb, since `PLACED_SLACK` (`pangenomePanels.ts:402`) merges changes within 10% and names the row by the lead's size. Likely the same at PGA, LPA, AMY1 and HLA, not verified. Name merged rows by a size range or do not merge across breakpoints.
- **Can follow:** `pageKind` calls a replacement with one side under 50 bp a deletion or insertion (`pangenomeWalkForms.ts:51-69`), against the 0 bp wording rule; the netted-join fix belongs in gfa-tabix, after which `joinedDepartures` goes; shares back on one denominator once core counts haplotypes; "depth 2 to 462" given a unit or dropped; AMY1 needs its own view; the VCF matcher fails RHD, where the page is right.
- **Pages that should not ship as on the branch:** HBA, HP, FCGR, KIR, MNS, LPA; AMY1 unchanged and still broken.
- Blocked: the rework needs ada for tests and renders.

## Reviews of the claims batch and a direction check, 27 November

- **Claims fixes finished on ada:** graph-fold 263b0c5, bandage-core 9c7895f, plugin a44f7e40, all CI 0; tarballs and manifest in `ada:~/work/walks8-gates/agents/claims-fixes/pack/` (a consumer needs a pnpm override for graph-fold, whose version is still 1.3.0). The sweep's `clamp` plant is no longer caught, since no host prints the length it corrupts.
- **User-view Fable review: ship with two changes** (both confirmed in `claims-fixes/hover-event-lines/AFTER.json`):
  - "0 haplotypes" in the thickness key, from exact depth on something drawn;
  - a box labelled "74.5-75.2 kb" has a hover headed "74,532 bp" over two haplotypes.
  - Also: "GRCh38 chr4, to 100,323,689" reads as a typo; at chr7 one thick "206-216 kb" arc becomes four thin ones and the common alternative no longer reads; "268 kb" twice at chr15; hover jargon to cut ("(rank 0)", "depth 88.0", node ids as the title, "reference nodes folded into it", "and 58 more threads").
- **Technical Fable review of the three branches:** running when this was written.
- **Direction check (Fable, high effort): change course in part.**
  - Sound and to keep: the plugin's graph at 8 haplotypes, walk rows, identical-breakpoint clustering (variant A), exact depth, sentences gone.
  - The cause of the false labels is structural: 67 templates, 49 resting on data the reader did not read; several tolerances that state two things as one (`cluster.ts`, `PLACED_SLACK`, `SHIFT_TOLERANCE` twice, `STRUCTURAL_BP` twice); a page number with four sources. Cure: one grouping function for every lane, row, width and count; no tolerance moves geometry; no denominators; no event names from our own derivations; a hover of length, stated span and haplotype count.
  - The fold is right for a named handful of haplotypes and wrong for the whole cohort at complex loci, where the unit is the site, collapsed and openable.
  - It says to stop the per-(thread, row) lighting rework and rebuild the example pages on one derivation, rows being the graph's own routes. The earlier page review rejected rows derived from threads (they change with window and threshold, and must exist where no graph draws). The two reviews disagree; this is the owner's call.
  - Proposed order: one release train (variant A, event lines out, haplotype depth, edge nodes, hover cut to facts) on one approval page; a removal-only page deploy; the lanes button; a site-collapse prototype at chr18, chr7, chr15, LPA and KIR; stale handoffs deleted and the hover-nicety, pggb, lanes and swatch todos parked.
- **Asked of the owner:** page rebuild or lighting rework; interim removal-only deploy; AMY1, LPA, KIR and HLA leading with walk rows; one openable mark per site as a new mark; one approval page per release train; the forms track hidden until its audit.

## Technical review of the claims branches: accept with named changes

Heads reviewed: graph-fold 263b0c5, bandage-core 9c7895f, plugin a44f7e40. Its scripts and inputs: `/tmp/claude-1001/-home-cdiesh-src-gfa-to-tabix/7ea69ed4-ab31-44d5-846c-1901d01123ad/scratchpad/techreview/` (scratch, may be cleared). All of the below was sent to the implementer, with the user-view fixes and the hover cut to facts.

- **Sound:** clustering cannot move a walk's reference route (0 failures on 15,000 fuzz inputs under a stricter comparison than the repo's; five cluster mutants go red); `outerBp` is counted once; depth never counts a haplotype with no step on the node.
- **To change:**
  - four bandage-core mutants pass all 2,083 tests (a hidden skip inside a walked node, link passes per thread, `clippedBp` on reference nodes, the key's zero entry);
  - `foldProblems` does not guard `outerBp`;
  - `leave` calls `hold`, so a node's members grow with the read's context;
  - a sub-threshold `beyond` end still makes "folded away" depend on context;
  - a short run at the read's end is drawn in a narrow read and dropped in a wide one (`chain.ts:109-125`); ruling: it says nothing, dropped like an inner one;
  - an edge node's name and its "Edge:" link ends say nothing on the read's side;
  - one count per node: hover names, link counts and `labelledNodeShares` use the haplotypes that walk it;
  - setting descriptions still speak of passes;
  - `clusterTolerance` and variant B removed (A is chosen); the `clamp` plant retargeted at the insertion node's length;
  - the sweep as run is not committed, and `printed.mjs` rebuilds the plugin hover instead of calling it.
- **At release:** graph-fold 2.0.0, bandage-core 16.0.0 on `^2.0.0`, plugin on `^16.0.0` rebased on 10.15.0. jb2hubs takes the new core only with `nodeShares: false` or after shares use depth. Tube maps: `todo/tube-maps-read-removed-graph-fold-api.md`.

## Rulings after the owner said to arbitrate, 27 November

- Variant A; the hover cut to facts; one approval page per release; AMY1 leads with walk rows; the forms track stays visible, with the netted-join fault first in graph-walks' queue and its audit after; a site-collapse mark is prototyped at chr18, chr7, chr15, LPA and KIR; hover-nicety, pggb, lanes and swatch todos parked, the lanes button built.
- The example pages' design (reworked lighting against rows rebuilt as the graph's routes) goes to a fresh Fable decider once the lighting rework's pictures exist; that also settles LPA, KIR and HLA and what an interim deploy carries.
- To the owner only as one artifact with examples: the fold release (chr7 loses its thick arc), the pages once decided, the site-collapse mark.


## Where the session stopped (out of tokens), 27 November: read this first

- **Nothing from today's branches is pushed, released or deployed.** Worktrees when this was written:
  - `~/src/graph-fold-claims` d7672df fix!, 0 uncommitted files
  - `~/src/bandage-core-claims` 1a356e4 A fo, 0 uncommitted files
  - `~/src/jbpgv-claims` 1e80f684 wip, 0 uncommitted files
  - `~/src/jb2hubs-page-truth` 5f81c6cb23e3, 0 uncommitted files
- **Two agents were still running and may have died mid-task:**
  - the claims implementer, on the combined list (user-view fixes, hover cut to facts, technical-review changes). bandage-core and the plugin may hold wip commits and uncommitted edits; read the diffs before trusting them, and rerun full suites on ada.
  - a Fable decider on the example-page design. If it left no verdict, rerun it: its brief is to choose between production, the reworked lighting, and rows rebuilt as the graph's own routes with walk rows leading at copy-number loci, per page, from the pictures.
- **jb2hubs `page-truth` rework (5f81c6cb), implementer's account, pictures looked at for HBA, LPA, KIR:**
  - each folded thread is split by row (`splitByRows`, `pangenomeWalkCut.ts`), so a row lights its own haplotypes on every route (HBA 29 + 1, KIR 28 + 6); no "realigned" (GSTM1 "18.4 kb deletion, 18.4 kb insertion"); merged rows named by range; HLA, KIR and LPA per row by a `graphPerRow` flag; AMY1 opens with a graph
  - suite 905 of 905, typecheck and lint 0; `check-pangenome-graphs` 18 of 18 on the branch, fails on production, three planted breaks red; built on the tarballs in `ada:~/work/walks8-gates/agents/claims-fixes/pack/` by an uncommitted override
  - still bad: LPA is a tangle with 18 lane counts in the key and row names like "6.05-20.7 kb → 88.4-104 kb +2 more"; AMY1's row of 179 lights lanes of 179 and 131 (a haplotype on two routes counts on both); carriers undercounted against the VCF at FCGR, MNS, PGA and KIR, since some sit in "other forms"; shares gone; bandage-core cannot leave a lifted lane out of the key
  - evidence: `~/src/walks8-evidence/sessions-20261127/jb2hubs-page-truth/` (`AFTER*` is the rework, `AFTER-exact*` the superseded rule)
- **Next, in order:** finish and verify the claims branches; one technical and one user-view re-review of the changed parts; one approval artifact for the owner with BEFORE/AFTER examples (fold release with chr7's lost thick arc, the pages as decided, a site-collapse prototype); then graph-fold 2.0.0, bandage-core 16.0.0, the plugin, the hosts, and the genomes.jbrowse.org deploy.
- The owner has said to arbitrate design calls by independent review and bring only what truly needs them, as an artifact with examples.

## The example-page design is decided (Fable decider, 27 November); not yet built or shown to the owner

- **Ruling:** a mixture on the reworked lighting. Rows stay groups of haplotypes read from the walks; the split lighting stays; every haplotype count leaves the graph, so the row is the only key and the only number. Rows are not rebuilt as fold routes (the fold splits rows on differences nobody can see: PGA 92 and 19 over a 1 bp breakpoint, HP 242 and 3, HBA 29 and 1). Per-row graphs go everywhere.
- **Rule for a graph page, all three:** its whole window draws as one folded graph; "other forms" holds 10% or less; at least one non-reference row lights something the reference row does not. Otherwise a walk-rows page.
  - Graph pages: CFHR, UGT2B17, PRSS, GSTM1, CYP2D6, C4, HBA, FCGR, RHD, HP, PGA, GSTT1.
  - Walk rows of a fixed named panel, no event rows, shares or folded graph: AMY1, LPA, KIR, HLA, FLNA. KIR's and MNS's whole-window fold was not tested.
  - MNS withdrawn.
- **Before it ships, in order:**
  - lane-count lines out of the key (a bandage-core option, or the page's own key); "depth" and "links" lines out; shares stay off;
  - a row prints its haplotype count beside its share;
  - `pageKind` deleted: "deletion" and "insertion" only where every member's other side is 0 bp, no merging across that line (GSTT1's "37.2 kb deletion" is 37,159 bp for 6 bp);
  - KIR's deletion stated as its two skips;
  - HP's 3 explained, and the check fails where the reference row lights off the reference route;
  - rows that cannot draw are not clickable;
  - "other forms" becomes "other combinations", the count column "haplotypes with exactly these";
  - the cited-allele box counts from the same members (GSTM1's says 390 beside rows of 305 and 82);
  - the walk-rows pages; then `graphPerRow` and the per-row cut go.
- **Interim deploy:** nothing before the new fold is released. Then the twelve graph pages with the first four changes; KIR, HLA and FLNA map-only; AMY1, LPA and MNS off the example list until their pages exist. The owner sees the pairs first.
- **Its confidence:** 85% that LPA and AMY1 must not be folded-graph pages, 75% on the row as the only count, 60% on KIR, HLA, FLNA and MNS, with no picture of those as they would ship. Row counts checked against the hosted walk file for eight pages (`jb2hubs-page-truth/groups.out`).

## Claims branches finished after the reviews (implementer's account, not yet re-reviewed or checked by anyone)

This replaces the "may have died mid-task" note above for the claims implementer. Nothing pushed, no `file:` pin committed.

- **Heads, one commit each, full CI 0 on ada:** graph-fold 16bd317 (270 tests), bandage-core 72f47c2 (2,085), plugin bf918fba rebased on 10.15.0 (1,272); sweep committed on `claims-sweep` 0c8a9d9. Tarballs `gf-16bd317.tgz` and `bc-72f47c224.tgz` with `manifest.tsv` in `ada:~/work/walks8-gates/agents/claims-fixes/pack/`; jb2hubs `page-truth` was shot on the older pair and needs a re-sweep.
- **Done:** variant A only; members and "folded away" no longer depend on context; `foldProblems` guards `outerBp`; hover strings from core (`foldedNodeTitle`, `foldedNodeLines`, `nodeLengthText`): range or length and span, "88 haplotypes", names by sample#haplotype, "and N more haplotypes"; one count per node; link ends on a fold are places on the reference; no key entry reads 0 (that was a stale bundle in the first shot); edge node "ends at 100,323,689; continues past the left edge".
- **Refused, with reason:** dropping a short run at the read's end erases a real inversion with short flanks, and the reviewer's own input still disagrees between reads with it. Reverted. The window dependence at `chain.ts:109-125` stays open.
- **Left as is:** the key footnote "2 skips under 916 bp not drawn" is bandage-core's zoom-level fold of simple sites, a real second threshold. "about 1.9 kb of smaller differences not drawn, in each" is a haplotype's total over its whole route in the read, not at the hovered node, and the wording does not say so.
- **Not rerun on the final heads:** the sweep's planted breaks (run once on the previous build: cut, length, range and new-string all caught). Sweep still red: edge depth on the cut route 162, edge link ends 346, website shares; unexpected: edge titles 10 and 81, 9 edge depths.
- **chr7 and chr15, from data:** chr7's old "206-216 kb" branch of 139 haplotypes shares both breakpoints (102,503,825-102,520,471); variant A splits it by inserted length alone, and 215,001 and 215,057 land in different boxes 56 bp apart. So one band per site labelled with its true range would be exact there. chr15's two "268 kb" arms differ by 7 bp in the left breakpoint.
- **Release versions:** graph-fold 2.0.0; bandage-core 16.0.0 on `^2.0.0` (`walkKeyEntry` loses its fourth parameter, `nodeEndLabel` gains a side); plugin on `^16.0.0`; ggbandage needs a bundle rebuild.
- Pictures: `claims-fixes/<item>/` with `AFTER` new and `AFTER-1` the first round.

## 28 November: re-reviews done, one implementer on the fold release, one on the pages

- **User-view Fable re-review of the final pictures: not fit to ship as is.** Must change: the hover's "N haplotypes: X of smaller differences not drawn, in each" lines (a thread's whole-read total, larger than the node at chr18, and lines that do not add up to the header); the key's two thresholds ("shorter than 439 bp" beside "2 skips under 916 bp"). chr7 is correct but uninformative (four hairlines for 139 haplotypes); chr15 still repeats "268 kb".
- **Technical Fable re-review** (`ada:~/work/walks8-gates/agents/claims-rereview/`): must change "opposite to" not cut to `walkedBy` (`foldedHover.ts`, 11 nodes), "inserted after" where carriers skip reference (631 of 1,993 heads, from `flankingSpan`), the sweep never run on the final heads and red outside `expected-red.tsv`. The short-run refusal is right; it gives a narrower rule (a run is short only when both its ends were read; an edge run never dropped, its inversion marked open). Also link counts, `labelledNodeShares`, three surviving mutants, graph-fold tests skipping without the git-ignored `data/`.
- **Site-collapse planned (Fable, probes in `ada:~/work/walks8-gates/agents/site-collapse-plan/`):** arms with identical leave and rejoin bases join at any inserted length; one band, union thickness, true range label, openable; 0 of 2,598 walks moved. chr7 back to one band of 138; chr15 repeats gone, 7 bp pair kept; chr18 243 to 112 nodes, still busy (a `minRouteHaplotypes` floor is a later separate item). Optional fields, `sites: 'collapsed'` default subject to the owner's page.
- **Running:** an Opus implementer on all of the above plus site-collapse (graph-fold and plugin `claims`, bandage-core `claims2` in `~/src/bandage-core-claims2`, ada `agents/fold-release/`, pictures to `walks8-evidence/sessions-20261128/fold-release/`); an Opus implementer on the decided page changes (jb2hubs `page-truth`, ada `agents/jb2hubs-pages/`, pictures to `sessions-20261128/jb2hubs-pages/`), which may add a key option commit on bandage-core `claims`.
- **Next:** check both, one owner approval artifact (fold release with chr7 lost and restored, the pages, site-collapse default), then the releases and deploy.
- **Direction review (Fable, probes in `ada:~/work/walks8-gates/agents/direction-review/`):** keep the fold and site-collapse for ordinary loci; at chr18 and LPA the fold is the wrong unit (one overlap group, 106 of 194 arms open at chr18; LPA a tandem repeat anchored at different copies), and the answer is the lanes button plus the panel graph, not another collapse rule. Rulings sent to the implementers: site-collapse draws a site as its arms bundled at their own thickness (a range label alone misleads at chr7:102,489,801 "12.5-99.6 kb", LPA "5.5-111 kb"), union-count guard, collapsed by default, no `minRouteHaplotypes` floor; one release train with site-collapse in graph-fold 2.0.0; pages leave off-reference length labels off the page graph (or share one size function) and delete what tolerances they can; the hard sites go on the owner's page. Next after these: the lanes button (`todo/graph-track-lanes-button.md`), then a probe of whether same-length members walk the same nodes.
- **Owner ruling, 28 November:** no walk lanes or walk rows shown to users. Individual walks belong only in a true multiway synteny display, and the walk-lanes default is bad. The lanes button is dropped, along with its todo. The page builder stops the walk-rows pages: AMY1, LPA, KIR, HLA, FLNA and MNS come off the example list, and the `walkRows` path and the pages' links into the walk-lanes track are removed. Loci the fold can't carry (chr18, LPA, AMY1) have no answer yet. It must come from the graph side or a true multiway synteny design.
- **Synteny plan (Fable, pictures in `walks8-evidence/sessions-20261128/synteny-plan/`):** the owner wants individual walks only as a true multiway synteny rendering: alignment ribbons between adjacent rows and gene models per row. The walk-fed MultiWaySyntenyDisplay already does this at KIR, LPA and chr7, with `laneRibbons: 'neighbours'` and lanes about 120 px tall. Per-haplotype genes are each assembly's own CAT annotation. AMY1 is broken: the gbz-base `lanePairAligner` drops multi-pass nodes and reversed runs (4 pairs at 28-45% coverage). An Opus implementer is building step 1 on plugin `synteny-neighbours` (`~/src/jbpgv-synteny`, ada `agents/synteny-step1/`): our own aligner (primary chain plus secondary records, coverage invariant), `neighbours` as the default, lane chips against hg38 removed. jb2hubs `LANE_HEIGHT_PX` 40 to about 110 comes after the page builder finishes. Later: a "walk not loaded here" mark, ordering by neighbour likeness, one scale across rows, GENCODE on the reference lane, collapsing identical walks.
- **Fold release round 3 (Opus):**
  - **Heads:** graph-fold `claims` a1a1698; bandage-core `claims2` dfb8e51, which carries the page builder's `keyCounts` commit picked in; plugin `claims` 859dd753; sweep `claims-sweep` 96cd135.
  - **Done:** Parts A and B. The truth checks show 0 depth, opposite-list, line-sum and link-count faults. A branch node's span comes from `replaces`, set only when every carrier leaves and rejoins at the same bases. One key threshold. Short-run rule built, but a walk's only run is kept.
  - **Site-collapse:** data and guard are in graph-fold, but the bundled drawing is not built (it needs a layout-level bundle) and nothing in the readers is wired.
  - **Open:** 47 links per list that no haplotype walks, which show "0 haplotypes" in 14 of 160 windows; unclassified reds at the chr16 segdup cut joins, the VNTR at chr1:598,700 and one chr15 website length; same-length members at chr7 and LPA walk different nodes.
  - A Fable planner is on these, in ada `agents/fold-hard-plan/`. Pictures are in `walks8-evidence/sessions-20261128/fold-release/`.
- **Example pages done (Opus):**
  - **Heads:** jb2hubs `page-truth` 9e7943d8b9fd; bandage-core `claims` d64ccc8, with `keyCounts: false` and `loopLengths: false`. The pnpm override is uncommitted, on ada only.
  - **Twelve graph pages:** each passes `check-pangenome-graphs` on the branch and fails it on production; 13 planted breaks all go red. The six unlisted loci and the walk-lanes launches are removed. BEFORE and AFTER for all 18 pages are in `walks8-evidence/sessions-20261128/jb2hubs-pages/`.
  - **Open, for a planner later:**
    - CYP2D6's "13.7 kb insertion" and KIR's "29.6–31.3 kb deletion" are two changes that gfa-tabix joins into one (the netted-join fault).
    - Typed windows that fail the graph-page rule.
    - Vague but true merged rows that the check cannot catch.
    - "Exactly these" holds only at the 1 kb floor.
    - GSTM1's `unmarkedChanges` split belongs in gfa-tabix.
- **Synteny step 1:** running.

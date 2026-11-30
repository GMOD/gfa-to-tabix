---
name: after-train-one
description: Live thread. Train one shipped on 29 November (graph-fold 2.0.0, bandage-core 16.0.0, plugin 10.16.0, genomes.jbrowse.org redeployed). Next is the held layout's in-view mark and owner page, then naming led by plain insertions, then train two. Review what was done and carry on.
---

# After train one

## Where it stands, 29 November evening

- **Shipped, approved by the owner on the approval page** (https://claude.ai/artifact/4KYaKJ5i8FrAMkSXGWfmeU; ticks in its db collection `approvals`):
  - **npm:** graph-fold 2.0.0, bandage-core 16.0.0 and plugin 10.16.0, published by CI on tags.
  - **jbrowse.org:** plugin `latest/` serves 10.16.0.
  - **genomes.jbrowse.org:** release `20261129T191823Z`, deployed without pruning.
  - **BandageJS:** gmod.org/BandageJS also moved to core 16, because a push to its main deploys it.
  - The release log is in `ada:~/work/walks8-gates/agents/release-1/`, and the older history in `git show ecae0d5:agent-docs/handoffs/2026-11-27-claims-and-page-truth.md`.
- **What train one is:**
  - the plain band (thickness by haplotype count, pale where not every haplotype is that long) as the default site mark;
  - length ticks off, as an opt-in;
  - a 520 px `fit` track;
  - short key lines;
  - "between GRCh38 X:N and N+1" in the hover;
  - graph-fold walks an open end on its carrier's strand;
  - click-to-open held back.
- **The owner's note on approving:** at chr18 the new drawing is more spread out and the reference path is hard to see (`todo/reference-hard-to-see-in-tangles.md`).

## Held layout: shipped

- **Released 29 November as plugin 10.18.0,** after another session's 10.17.0 (`.idx` index suffixes). Hosted `latest/` serves it, and jb2hubs pages pick it up at runtime.
  - Its page (https://claude.ai/artifact/C1Eq4E6piRDcxv1LfjVbNH) is marked decided; the owner asked me to decide.
  - Follow-ups are in `todo/held-layout.md`.
  - The `hold` worktree (`~/src/jbpgv-hold`) is merged and can be removed.
- **Another session is committing on plugin main** (former adapter names, after 10.18.0). Pull before any plugin work.

## ada, 29 November

- ada refused ssh for about two hours from 19:00 EST after connection bursts, and answers again. Every agent checks `ssh -O check ada` before each command and stops, without retrying, if the master is not running.
- **Running, late 29 November:**
  - a last Fable review of the mark's final branches before release (bandage-core `loose-ends` edf4db0, plugin `loose-ends` 5180083e);
  - naming's display side in the plugin against a mocked source (`~/src/jbpgv-naming`, `~/src/bandage-core-naming2`);
  - a measurement of HPRC's bulk RepeatMasker rows on the eleven carriers (`walks8-evidence/sessions-20261130/hprc-rmsk/`, ada `agents/hprc-rmsk/`).
- **The mark's fix round is done and green** on both repos, e2e and both gates included: reference ends marked only where the contig's length is known, a paper halo under the break, the pane never shorter than its key, the break's key line in facets, graph-fmmm-layout pinned at exactly 1.0.2. Nine figures change against 10.19.0 (`loose-ends/final/compare/`).
- **Then, for the release:** ggbandage's branch `loose-ends` (`~/src/ggbandage-loose-ends`, b51477e) rebundled from the final core and its gallery compared again; both `core-next` branches moved to the final tips (push BandageJS with `--no-verify`); bandage-core's Push CI green; then the release by `reference/release-tooling.md`.

## State, 29 November late (a new session took over)

- **Loose-end mark and held-layout fixes: built, not landed.** The "//" break is the only mark, with no option, chosen after a Fable review of three variants (`walks8-evidence/sessions-20261130/loose-ends/`, final frames in `final/`).
  - bandage-core `loose-ends` 6a8d9a6 on main 9407cbf, pushed to GitHub for CI. It marks the end the fold's data names, and the reference's own ends unless the read reaches the contig's end.
  - Plugin `loose-ends` in `~/src/jbpgv-loose-ends`, five commits to dd3c7517 on main 575fcc43, unpushed: the mark's key line, the band compared against the held layout's region, `foldHolds`, `walksStayWhole`, and gate clauses that can fail.
  - **It is a breaking core release.** The break replaces the older runs-on tab and its key entry (`RUNS_ON_KEY`), which BandageJS and plugin main still read. Each consumer's side is on its `core-next` branch: the plugin's is the `loose-ends` branch (dd3c7517), BandageJS's is main plus the break swatch (d5475487, worktree `~/src/BandageJS-core-next`). bandage-core's Push CI on `loose-ends` is green with both, 29 November.
  - Pushing BandageJS's branch redeployed its demo through the local pre-push hook; the owner said that is fine (`reference/release-tooling.md`, Pushing).
  - ggbandage's side is not written: its R code draws the `runsOn` tab and tests the old key text (`R/geoms.R`, `tests/testthat/test-figure.R`).
  - **Owed before a release, all needing ada:** full plugin CI with e2e and both gates on dd3c7517 (it passed on d965a619, one type fix earlier); final frames re-shot on the final build; ada's own `proofs.jsonl` and gate records fetched.
  - Looked at: the pale stretch of chr7's 206–216 kb band stays readable inside the in-view band, so the band's tone stays.
  - Then one release: bandage-core, its consumers green on the exact version, plugin, plugin store.
- **graph-fmmm-layout 1.1.0** (a deliberate linear-layout fix of 23 November) moves nodes in linear layouts of graphs with inverted links; force layouts are unchanged. BandageJS already resolves it; the plugin and ggbandage are held at 1.0.2, ggbandage by a pnpm override. Branch `fmmm-1.1` (74a44c0, `~/src/bandage-core-fmmm-1.1`) holds the bump. Owed: a BEFORE/AFTER of the linear layout at an inversion in JBrowse, then every reader on 1.1.0 in the same release.
- **Naming:** the trust check and `ownRuns` are on graph-walks main (564a4fa, unreleased). bandage-core `naming` (81c8050, `~/src/bandage-core-naming`, unpushed) has the label function and site carriers; it builds only once a graph-walks release with `ownRuns` is pinned. The plan is `walks8-evidence/sessions-20261130/naming-build-plan/plan.md`; state is in `todo/name-off-reference-sequence.md`. Next: the generator and the plugin's fetch and chip, then pictures for the owner.
- **Train two's `vg snarls` study is done:** the region tier is not built as designed (`todo/train-two-regions-and-synteny.md`). Regions as top-level snarls supplied by the writer would be a format addition; it has not been put through ADR 0011's process.
- **The jbrowse-components session** that landed dependency bumps on every graph-family main and ported both tube maps to graph-fold 2 has ended. Plugin main is 575fcc43, bandage-core main 9407cbf, both green.

## The ada "walks" session is stalled and stale

- The screen session `walks` on ada has sat on a permission prompt since 22 November 17:28 PST. The prompt is a `git commit` of the gbz-base removal in `ada:~/work/handoff-1121/plugin-nogbz` (branch `drop-gbz-base`, on plugin 10.5.1, uncommitted).
- It was left untouched: answering the prompt would wake a week-old session that pushes and releases by itself, against a plugin now at 10.19.0.
- The owner can close it. The uncommitted removal is a starting point for redoing it on current main, not something to land.

## Next, in order

- **Review what the last session did.** It was checked, but not by a fresh eye:
  - the `hold` branch diff against the plan (`walks8-evidence/sessions-20261130/hold-build-plan/plan.md`);
  - the in-view mark, once built;
  - the truth review's open items.
- **Naming off-reference sequence** (`todo/name-off-reference-sequence.md`).
  - The plan is done and no format change is needed.
  - KIR is all segdup, so lead with plain insertions such as the chr2 SVA_F.
  - The first build step is the trust check in graph-walks. Then the runs read's contig position, site members in bandage-core, the label function, and the plugin chip behind a setting.
- **Train two** (`todo/train-two-regions-and-synteny.md`):
  - the `vg snarls` study first;
  - synteny step 1 rebased onto 10.16.0, and its blockers;
  - CYP2D6;
  - pages back.
- **Smaller items:**
  - `todo/click-to-open-moves-far-labels.md`;
  - `todo/truth-review-open-checks.md`;
  - `todo/drawing-grammar-after-16.md`;
  - one-ended spokes without edge marks (in the leftovers file).

## Decided this session (owner rules apply; see memory)

- **Plain band over stepped.** A Fable review confirmed it at 90%, because stepped hairlines read as "all reach the longest".
- **chr18 is drawn, not declined.** No trigger separates it from loci the owner wants drawn.
- **Held layout:**
  - twice the view, fresh layout plus morph at handover, re-fold at 2× zoom;
  - `fit` on the whole held cut. Framing only the in-view part failed on replay.
- **Order after train one:** held layout, then naming, then synteny rows for segdup and copy-number loci. Naming at KIR can only say "segmental duplication".

## Traps

- **Stale graph-fold resolution.** A stale bandage-core pin silently resolves registry graph-fold 1.3.0 and prints wrong counts. Prove which build `node_modules` resolves.
- **pnpm 11** reads overrides only from `pnpm-workspace.yaml`.
- **The plugin e2e** didn't run in earlier "full CI" runs. Run the whole CI job, e2e included.
- **JBrowse skips scrolling to a new view under puppeteer**, so e2e tests must scroll themselves.
- **`jb2hubs deploy.sh` prunes** older release folders on the origin. That deletes hosted files, so ask first, or run without the prune.
- **UCSC hgdownload timed out ada's connections** during the naming probe. The laptop could still reach it.

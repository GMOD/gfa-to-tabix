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

## Running, 29 November late (a new session took over)

- **The fresh review of the shipped hold:** nothing needs a patch release. Findings are in `todo/held-layout.md`.
- **Loose-end mark, decided:** the "//" break is the only mark, with no option, after a Fable review of three variants (`walks8-evidence/sessions-20261130/loose-ends/`). An Opus builder is finishing it on branches `loose-ends` (`~/src/bandage-core-loose-ends`, `~/src/jbpgv-loose-ends`):
  - the marked end chosen from the fold's data, with a test that knows which end;
  - the reference's own ends marked unless the read reaches the contig's end;
  - the mark in the figure export;
  - then the held-layout review fixes in the plugin, as separate commits.
  - Final frames go to `loose-ends/final/`, with a pale-inside-the-band crop to look at. Then one bandage-core and plugin release.
- **Naming:** the trust check is on graph-walks main (9b4ce87, unreleased). The build plan for the rest is `walks8-evidence/sessions-20261130/naming-build-plan/plan.md`, summarised in `todo/name-off-reference-sequence.md`. An Opus implementer has its first three steps (label function, `ownRuns`, site carriers and chip text) on branches `naming`; the generator and the plugin chip follow, then pictures for the owner.
- **Train two's `vg snarls` study is done:** the region tier is not built as designed (`todo/train-two-regions-and-synteny.md`). What it suggests instead, regions as top-level snarls supplied by the writer, is a format addition and has not been proposed to the owner's process yet.
- **Another session (jbrowse-components) is landing dependency bumps** on the mains of every graph-family repo, and ported both tube maps to graph-fold 2. It will say when bandage-core and plugin mains are settled; rebase the `loose-ends` branches then. It keeps a graph-fmmm-layout bump that moves nodes on a side branch `fmmm-1.1` for a BEFORE/AFTER look.
- Plugin main is at 10.19.0 or later.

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

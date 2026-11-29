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
- **The owner said a new jb2hubs deploy is fine.** The first reason to use it is the two taxonomy pages that now 404 (`todo/train-one-release-leftovers.md`).

## Running when this was written

- **The held-layout implementer** (Opus), adding an in-view mark to plugin branch `hold` and re-shooting.
  - Its folder is `ada:~/work/walks8-gates/agents/hold-impl/`; pictures go to `walks8-evidence/sessions-20261130/hold/`.
  - It can't be resumed from another session. If it is gone, check `hold`'s head and its folder, then finish the mark from `todo/held-layout.md`.

## Next, in order

- **Review what the last session did.** It was checked, but not by a fresh eye:
  - the `hold` branch diff against the plan (`walks8-evidence/sessions-20261130/hold-build-plan/plan.md`);
  - the in-view mark, once built;
  - the truth review's open items.
- **Held layout to the owner.** Build a new approval page with checkboxes (memory approval-checkbox-artifact), using single BEFORE/AFTER frames at readable size:
  - chr7 and LPA pans with the mark;
  - `fit` against `fixed`;
  - the in-view part drops to about a fifth of its size at chr18.

  After the ticks: release the plugin, rehost `latest/`, and run the jb2hubs deploy if pages change.
- **Taxonomy 404s.** Trace them and fix with a jb2hubs redeploy (`todo/train-one-release-leftovers.md`).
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

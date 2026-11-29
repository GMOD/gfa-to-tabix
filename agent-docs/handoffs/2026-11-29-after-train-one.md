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

## Held layout: decided, small fixes running, then release

- **Decided (the owner asked me to decide):** the hold ships as the default with `fit`. The Fable review passed it, and the size correction and follow-ups are in `todo/held-layout.md`. The builder (Opus, `ada:.../agents/hold-impl/`) is making four small fixes. Next: land `hold`, then release the plugin, rehost `latest/`, and redeploy if pages pick it up.
- **The four fixes are done.** `hold` is at 3de394eb, on plugin main 098f800e.
  - The band is now a soft neutral-grey region with its own key swatch, distinct from the bubble halos.
  - The key line shows only while the band is drawn.
  - The band checks the assembly as well as the sequence name.
  - The dead guard is removed.
  - Whole CI (e2e included) and both gates are green.
  - Pictures: `walks8-evidence/sessions-20261130/hold-mark/bubbles/`.
- **Another session released plugin 10.17.0** (`.idx` index suffixes) at 20:16Z. The release agent ships `hold` as 10.18.0 after that, and stops rather than race it if `latest/` or main moves.
- **Its page, now marked decided:** https://claude.ai/artifact/C1Eq4E6piRDcxv1LfjVbNH. Ticks go in its db collection `approvals`, docs `hold` and `fixed`; `fixed` unticked means keep `fit`.
  - **Built:** plugin `hold`, 87ae443f, in `~/src/jbpgv-hold`, on main d84f6cea (10.16.0). It adds the in-view band, "shaded: in view": a grey stroke behind the reference, cut to the view's bp and moved on every pan with no relayout (`viewHalo.ts`, `ViewHalo.tsx`).
  - **Checks:** 1,288 tests pass, and both gates and every plant behave as they should.
  - **Pictures:** `walks8-evidence/sessions-20261130/hold-mark/`, with frames in `frames/`.
  - **What I saw:** at chr7 the band travels from the green arm to the blue arm. At LPA it reads as a patch, and at chr18 it is faint.
  - **Not covered:** the graph view's own Figure export (core `figureSvg`) has no band.
  - **After the ticks:**
    - land `hold` on plugin main as a fast-forward;
    - release the plugin;
    - rehost `latest/`;
    - redeploy jb2hubs if its pages pick it up;
    - run the release gates as in `ada:~/work/walks8-gates/agents/release-1/`.

## Next, in order

- **Review what the last session did.** It was checked, but not by a fresh eye:
  - the `hold` branch diff against the plan (`walks8-evidence/sessions-20261130/hold-build-plan/plan.md`);
  - the in-view mark, once built;
  - the truth review's open items.
- **Held layout:** read the owner's ticks on its page (above) and act on them.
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

---
name: walks-release-path
description: Start here. The one ordered path to release across the walker-credit/coarse-cut thread and the graph-draws thread (open-ends, not-in-graph, change-gate), as both stood on the night of 2026-12-19; what blocks each step, the owner's open calls, and which handoff holds the detail.
metadata:
  repo: graph-fold, bandage-core, gfa-tabix, gfa-to-tabix, jbrowse-plugin-graphgenomeviewer, jb2hubs
---

# Release path for the walks stack (12-19 night)

Both threads stopped when usage ran out. Nothing is released or merged to any
main. Branch tips are pushed where marked, else local worktrees under
`<repo>/.claude/worktrees/<branch>` on the laptop.

Detail:

- **A**, walker-credit and coarse-cut: `overview-tier-plugin.md`, "12-19
  night"
- **B**, graph draws every change: `graph-draws-every-change.md`, "12-19
  evening"

Both carry older, superseded sections. Where an earlier section disagrees
with this file, this file and the latest dated section win.

Run everything on ada; a scratch path below is `ada:~/claude-scratch/…`.
Branches that exist only on the laptop reach ada as git bundles, as in
`beforeafter-1219/bundles`, or are pushed first. A jb2hubs bundle of the
whole history is 2.2 GB: send `<base>..<branch>` onto a clone ada has.
Pull ada's `~/src/gfa-to-tabix` before running the claims gate, or 26
own-cut claims go red from the check itself (4abab97).

## 12-19, second session: where each step stands

This section wins over the steps below where they differ.

- **Step 1.** e742e1b7 reworded (its headline stated the dropped zero-length
  rule): core `walker-credit` 2d818c8b, same tree as 5c601e3e. The rebased
  whole is green against graph-fold 746f89f packed (3,435 tests).
  - **Blocker fixed:** the hidden line counts sites whose reference is drawn
    in view, for both folds (193a6964). At chr1:1-30 Mb it says 89 where it
    said 103, matching a recount; panned to 30-50 Mb it says 14. A
    coarse-tier cut states no number (63a19bee, plugin `coarse-cut-2`
    1a034ea6): the tier folded under 10 kb at build and records none of it.
    Run in `view-count-1219/`.
  - **In flight there:** an inversion's two links counting as one site
    (87 at chr1:1-30 Mb); "Zoom in to draw them" only under the automatic
    fold; the plugin's key column held still as the line comes and goes.
  - **Parity** (`parity-1219/`): core's `foldParity.test.ts` passes 19 of 19
    against a `fold-stranded` build, with the pin set to 6.3.0 in scratch
    only. It fails "ends that loop back into the allele" against `main`, so
    the port is needed.
  - **A's owner page also asks** whether a true coarse-tier count is worth a
    tier format change. `todo/fold-parity-pin-stale.md` (pre-existing, not
    this release).
  - **Still owed:** the BEFORE/AFTER retake, naive reader, critic, Fable
    go/no-go, claims gate, owner page, releases.
- **Step 3.** Removals 2 and 4 are done on core `not-in-graph` 56f5df9b:
  - row text says "N off GRCh38's path, M of it left out of graph", and "of
    its own" only where the graph holds all of it;
  - `docs/drawing.md` says the haplotype's copy is what is missing.

  Its full suite is green on graph-fold 4.3.0.

  Removal 1 was planned by Fable (`plan-leftout-1219/`). Its points:
  - **Joined records:** solid held side (stepped + trimmed bp), then hollow
    of exactly `missingBp`, then solid held side, all `lengthOnly`. No join
    where held bp between two gaps reach the threshold, which drops two
    unconfirmed chr1:2.63 loops. Hover "X: N bp left out of graph" only.
    b9626f30's threshold rule goes. graph-fold `RunsStretches.lengthOnlyBefore`
    takes several nodes. Being built: core on `not-in-graph`, graph-fold
    branch `split-stretches` off 746f89f, in `leftout-join-1219/`.
  - **Open ends:** graph-fold 5.0.0 opens up to two nodes per `beyond` end,
    the held part (clustered) then the missing part (`lengthOnly`, clustered
    only with missing nodes), and core passes first-held + missing as
    `ownBp`. Build it after the replay onto v4.4.0. "Held first" is false at
    chr15:20.29 and chr10:46.80, where the gap starts at the edge, and chr1
    ends alternate held and missing.
  - **Page** (removal 3): jb2hubs `graph-whole` 9bae16369039, local. Off
    `change-gate` b1ec29dd484b. `leftOutWhy` judges runs over the window
    ± `CONTEXT_BP`, so a change in the drawn margin sets its haplotype apart
    as `past`. The website's 1,084 tests are green.
- **Step 5.** Fable re-check of `change-gate` (`review-change-gate-2/`): go
  with changes. Being built in `change-gate-4/`:
  - hold a walk drawn along the reference to a piece on the window;
  - excuse a thread end only by a change of 1 kb or more, a far end past
    the span, an unloaded departure or a contig end;
  - read the truth over the window, not the span;
  - judge or list the 1 kb margin (69 lines).

  The list judges the worker's drawing at 356 windows; the page shows it at
  70 today.

## Order

1. **A: walker-credit and coarse-cut, then their releases.** Local, unpushed:
   - graph-fold `walker-credit-2` 746f89f
   - core `coarse-cut-2` 8c2b8e89, with `walker-credit` e742e1b7 and
     5c601e3e rebased onto it. The releasable core tip is 5c601e3e, which
     contains coarse-cut-2. The rebased whole is not run yet. Reword
     e742e1b7.
   - reader (@gmod/gfa-tabix, laptop repo `~/src/graph-walks`) `coarse-cut-2`
     5aa3a6a
   - gfa-to-tabix `fold-stranded` f32303f
   - plugin `coarse-cut-2` bf147f00, which 13.6.0 releases. It owes raised
     floors, a lockfile and age-guard entries once the reader and core are on
     npm.

   **Blocker:** the fold's "N variants hidden" count covers the whole cut,
   not the view (chr1:1-30 Mb says 103 where 88 are in view). Limit both
   counts, the fold's and the walk-thread's, to the view, or reword them. Fix
   on top of core 5c601e3e, not on `coarse-cut-2`, or the rebase is redone.

   **Then:**
   - core suite plus parity;
   - BEFORE/AFTER retake (`beforeafter-1219`), confirming the rank-row fix at
     chr13:108 Mb, which only its unit test holds;
   - naive reader, critic, and one Fable go/no-go of all five branches, the
     unreviewed port included;
   - claims gate, then A's owner page;
   - then release, in order: graph-fold 4.4.0 → @gmod/gfa-tabix 14.4.0 →
     gfa-to-tabix port and core's parity pin → core 32.1.0 → plugin 13.6.0.
2. **B: graph-fold 5.0.0, which is open-ends replayed on the 4.4.0 tag.**
   - **Replay ada `oe-trial/graph-fold` branch `t2` (60a597c).** It already
     lacks 2a33105/a9c3f65, and carries the `docs/result.md` format fix and
     goldens regenerated per commit. Run
     `git rebase --onto v4.4.0 163f0f5 t2 -x ~/claude-scratch/oe-trial/bin/regolden.sh`.
     The pushed `open-ends` 12bcb9a and the laptop's `open-ends-trial` are
     older forms of the same commits.
   - **Proven on walker-credit-2's old tip 163f0f5.** Only goldens and
     `docs/result.md` conflicted. Two read-ends expectations change once
     2a33105 is gone (already in `t2`).
   - **Check each commit's golden count against its message** (97, 721,
     3,130, 231, 395, 52). These were measured on 163f0f5, and 746f89f
     changes 5,225 cases (`passedNodes` only). Where a count differs, confirm
     only `passedNodes` moved, then reword that message.
   - **Release rules:** mark breaking the two commits "feat: a departure past
     the window whose own bp the file lacks…" and "feat: an open departure
     whose own bp are under the threshold…". Keep
     `docs/upgrading-to-5.0.md`. Rerun the real windows, then 5.0.0.
   - **Watch out:** the trial also calls itself 4.3.0, and vitest's cache
     served it under that name. Move `node_modules/.vitest-cache` aside when
     switching.
3. **B: core `not-in-graph`, HELD** (pushed 3b992955, CI green on 4.3.0). An
   outside check against the HPRC assemblies found every bp right but 118 of
   407 places or natures false (`outside-notinfile`). After a Fable review
   and an Opus read, the call was:
   - **Build these removals:**
     - hollow marks only the left-out bp, with the held steps either side
       solid;
     - `departures.ts` row text stops calling left-out bp "its own";
     - the page hangs no hollow branch on a thread in a "No change of 1 kb or
       more" row;
     - the docs say the haplotype's copy is what is missing.
   - **Validate on fresh windows:** "an end whose walk is on GRCh38 for under
     90% of its last 200 bp states no departure". The thresholds are post hoc
     on 7 windows, and the rule fixes chr10:46.80 and chr15:20.29.
   - **Then:**
     - `^5.0.0`, the seven owed tests, and `index.test` rechecked on npm
       5.0.0;
     - rebase onto core's v32.1.0 tag (both fork from `cut-fixes` 3c50a738;
       24 commits to replay), and choose core's version by what changed.
   - **Before release:**
     - naive reader, critic, one Fable go/no-go, the claims gate;
     - then B's owner page: chr7:13.5, chr10:133.41, chr2:205.04,
       chr16:32.28, chr10:46.80, chr15:20.29, chr1:2.63, 17q21.31, HLA-II.
   - **The hold lifts** when the removals are built and the owner has
     answered the open-end call below.
4. **B: plugin.** `not-in-graph` 608270a6 (local, off main 62b75029) adds
   core's `notInFileText` to the folded node hover. It owes a HoverTooltip
   test. Rebase it onto plugin 13.6.0, and release it with core.
5. **B: jb2hubs.** The change-gate re-check can run now. `graph-whole` and
   the deploy wait on core (3) and the plugin (4) on npm.
   - `change-gate` b1ec29dd484b (pushed) wants the same reviewer's re-check
     (`review-change-gate-1`).
   - Then `graph-whole`:
     - adopt the releases;
     - delete `readWhole`'s past-edge filter;
     - a strand-aware route test;
     - draw the graph at heading-only windows;
     - the gate's list empty.
   - Add `left out of graph` to the claims sweep's `templates.tsv`.
   - The owner's BEFORE/AFTER, then one deploy. The AFTER-page harness is
     `after-page`.

## The owner's open calls

- A, on step 1's owner page: the hosted tier rebuild with gfa-to-tabix's
  port, which files four alleles on the GRCh38 coarse track (chr1:2.65,
  chr2:87.43, chr5:0.74, chr16:15.36 Mb).
- B, on step 3's owner page:
  - the 6 px node floor and split Node/Link thickness key rows (core
    5cd39d36);
  - where a walk is off GRCh38 at its drawn end, a hollow node or no node.
- B, a go-ahead only: delete the jb2hubs worktrees `quiet-window`,
  `quiet-graph` and `graph-refuse`.

## Waiting on this path

The video-tours session refilms on released packages. Tell it when
coarse-cut-2 lands, and when core and graph-fold 5 are on npm, with what the
branch draws for the pggb K12 cut chr:1,004,500-1,004,961.

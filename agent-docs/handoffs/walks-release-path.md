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
`beforeafter-1219/bundles`, or are pushed first. Pull ada's
`~/src/gfa-to-tabix` before running the claims gate, or 26 own-cut claims go
red from the check itself (4abab97).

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

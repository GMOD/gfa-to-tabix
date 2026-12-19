---
name: walks-release-path
description: Start here. The one ordered path to release across the walker-credit/coarse-cut thread and the graph-draws thread (open-ends, not-in-graph, change-gate), as both stood on the night of 2026-12-19; what blocks each step, the owner's open calls, and which handoff holds the detail.
metadata:
  repo: graph-fold, bandage-core, gfa-tabix, gfa-to-tabix, jbrowse-plugin-graphgenomeviewer, jb2hubs
---

# Release path for the walks stack (12-19 night)

Both threads stopped when usage ran out. Nothing is released or merged to any
main. Branch tips are pushed where marked, else local worktrees under
`<repo>/.claude/worktrees/<branch>` on the laptop. Detail:

- **A**, walker-credit and coarse-cut: `overview-tier-plugin.md`, "12-19
  night"
- **B**, graph draws every change: `graph-draws-every-change.md`, "12-19
  evening"

Run everything on ada. A scratch path below is `ada:~/claude-scratch/…`.

## Order

1. **A: walker-credit and coarse-cut, then their releases.** Local, unpushed:
   - graph-fold `walker-credit-2` 746f89f
   - core `coarse-cut-2` 8c2b8e89, with `walker-credit` e742e1b7 and
     5c601e3e rebased onto it (the rebased whole is not run yet; reword
     e742e1b7)
   - reader `coarse-cut-2` 5aa3a6a
   - gfa-to-tabix `fold-stranded` f32303f

   **Blocker:** the fold's "N variants hidden" count covers the whole cut,
   not the view (chr1:1-30 Mb says 103 where 88 are in view). Limit it or
   reword it.

   **Then:** core suite plus parity; BEFORE/AFTER retake
   (`beforeafter-1219`), confirming the rank-row fix at chr13:108 Mb, which
   only its unit test holds; naive reader, critic, one Fable go/no-go of all
   five branches, the unreviewed port included; claims gate; owner page; then graph-fold 4.4.0 → @gmod/gfa-tabix 14.4.0 →
   gfa-to-tabix port and core's parity pin → core 32.1.0 → plugin 13.6.0.
2. **B: graph-fold 5.0.0, which is open-ends replayed on the 4.4.0 tag.**
   - **Proven on walker-credit-2's old tip 163f0f5:** laptop branch
     `open-ends-trial`, and `oe-trial/graph-fold` branch `t2`. Only goldens
     and `docs/result.md` conflict. Two read-ends expectations change once
     2a33105 is gone.
   - **For the tag:** regenerate goldens per commit (`oe-trial/bin/regolden.sh`
     as `rebase -x`), and check each count equals its message (97, 721,
     3,130, 231, 395, 52).
   - **Release rules:** drop 2a33105/a9c3f65, mark 955fabb and f60993e
     breaking, keep `docs/upgrading-to-5.0.md`.
   - **Watch out:** the trial also calls itself 4.3.0, and vitest's cache
     served it under that name; move `node_modules/.vitest-cache` aside when
     switching.
3. **B: core `not-in-graph`, HELD** (pushed 3b992955, CI green on 4.3.0). An
   outside check against the HPRC assemblies found every bp right but 118 of
   407 places or natures false (`outside-notinfile`). After a Fable review
   and an Opus read, my call:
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
   - **Then:** `^5.0.0`, the seven owed tests, and `index.test` rechecked on
     npm 5.0.0. Rebase onto A's core release branch; choose core's version by
     what changed.
4. **B: jb2hubs.**
   - `change-gate` b1ec29dd484b (pushed) wants the same reviewer's re-check
     (`review-change-gate-1`).
   - Then `graph-whole`: delete `readWhole`'s past-edge filter, draw the graph
     at heading-only windows, and empty the list.
   - Add `left out of graph` to the claims sweep's `templates.tsv`.
   - One deploy. The AFTER-page harness is `after-page`.
5. **B: plugin.** `not-in-graph` 608270a6 (local) adds core's
   `notInFileText` to the folded node hover. It owes a HoverTooltip test, and
   goes with core's release.

## The owner's open calls

Put each on one BEFORE/AFTER page after the reviews:

- A: the hosted tier rebuild with gfa-to-tabix's port, which files four
  alleles on the GRCh38 coarse track (chr1:2.65, chr2:87.43, chr5:0.74,
  chr16:15.36 Mb).
- B: the 6 px node floor and split Node/Link thickness key rows (core
  5cd39d36).
- B: where a walk is off GRCh38 at its drawn end, a hollow node or no node.
- B: delete the jb2hubs worktrees `quiet-window`, `quiet-graph` and
  `graph-refuse`.

## Waiting on this path

The video-tours session refilms on released packages. Tell it when
coarse-cut-2 lands, and when core and graph-fold 5 are on npm.

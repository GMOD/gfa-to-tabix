---
name: after-train-one
description: Live thread. The cleanup release shipped 30 November (bandage-core 17.0.0, plugin 10.20.0); Repeat names shipped (core 17.1.0, plugin 10.21.0, setting off); next the length key line fix, the line-end mockups and train two.
---

# After train one

## Read this first: 30 November, morning

Start here; the sections below are older and superseded where they differ.

### Shipped: the cleanup release

- Live: bandage-core 17.0.0, plugin 10.20.0 (hosted `latest/` and the plugin store serve it), BandageJS demo on core 17, ggbandage main bundling 17.0.0, genomes.jbrowse.org release `20261130T060854Z` (older releases pruned, as ticked). Log: `ada:~/work/walks8-gates/agents/release-2/`.
- The plugin's `core-next` is deleted (it was in main); BandageJS's was already gone. bandage-core's remote `loose-ends` (6a8d9a6, the dropped "//" design) is left. The `no-edge-marks`, `loose-ends`, `graph-walks-naming` and `graph-walks-trust` worktrees are removed; their branches stay.
- ggbandage: R tests pass (576) on the laptop. The gallery redrawn on 17.0.0 is **not committed**: kiv2_walks, kiv2_overlay and syng_rhd key "length: sequence off …" with no length drawn (`todo/length-key-line-without-a-length.md`, a core bug since 16.0.0). Commit the gallery after that fix.
- One BandageJS e2e test flaked once and passed five times since (`todo/bandagejs-link-names-e2e-flake.md`).

### Shipped: Repeat names (setting off by default)

- npm: `@gmod/gfa-tabix` 10.2.0, bandage-core 17.1.0, plugin 10.21.0 (hosted `latest/` and the store serve it). The eleven carriers' RepeatMasker BEDs, `.csi` and `assembly-repeats.json` are at `https://jbrowse.org/demos/hprc/repeatmasker/`, audited from their URLs (`ada:~/work/walks8-gates/agents/release-3/logs/audit.tsv`). The hosted `demos/hprc/config.json` walk track carries `assemblyRepeatsLocation`; jbrowse-components 3481578c78 holds it, unpushed for the owner.
- Frames: `walks8-evidence/sessions-20261130/naming-release/frames/` (BEFORE 10.20.0, DEFAULT 10.21.0 off, AFTER on). Off draws as 10.20.0 at chr2, chr6 and KIR (only the session clock differs); on, chr2 reads `2.6–2.9 kb · SVA_F · HG00642#2`, chr6 `975 bp · LTR5_Hs · HG00097#1`, KIR stays silent; all ten stretches rechecked against the public BEDs (`chipcheck.jsonl`).
- BandageJS, ggbandage and jb2hubs stay on their pins (green on gfa-tabix 10.2.0; none needs `ownRuns`). The `naming3` and `rel-10.2.0` worktrees are removed.
- Leftovers that can't show a false name are in `todo/name-off-reference-sequence.md` ("Left from the review").

### 1 December: key cleanup candidate (read this before the section below)

- Tips, unpushed: bandage-core `key-lengths` 97c6ccd (`~/src/bandage-core-key-lengths`, holds the walk-head fix too), plugin `key-lengths` (`~/src/jbpgv-key-lengths`), BandageJS `key-lengths` (`~/src/BandageJS-key-lengths`), ggbandage `key-lengths` (`~/src/ggbandage-release`, off origin/main, holds `rhd-one-colour`; its bundle, lockfile and workspace override are scratch until the published core). Earlier tips below are superseded.
- A Fable review on 1 December held the candidate on two points, both fixed with planted breaks red (`ada:~/work/walks8-gates/agents/key-lengths/plant5.sh`): a head on a short node read backwards pointed forward, and the pale swatch was drawn at a fixed thickness and ink. Also from it: the swatchless "off …: sequence not compared" note is gone, the BandageJS key hover is gone (a `data-not-drawn` attribute holds the count for e2e tests), and `pan-steady-gate` no longer reads the fold off a key line.
- Core drops exported names (`THREAD_LANE_KEY`, `threadFoldKey`), so this is core 18.0.0, with exact pins in consumers.
- Full run: `ada:~/work/walks8-gates/agents/key-lengths/final5.sh`, output `logs/final5.out`, frames `frames5/`, figure compare `compare-final5/`.
- `final5` green for core and the plugin (e2e, both gates; the gate fails on the published 10.21.0 as it should); BandageJS green in `final6.sh` at ebe4cd2d; ggbandage's R tests pass and its gallery is drawn (uncommitted). Figure compare: 12 of 27 plugin figures change, none from the arrowhead commits. Frames copied to `walks8-evidence/sessions-20261130/key-lines-3/`.
- BEFORE/AFTER page: https://claude.ai/artifact/7S1HUaTxLbNsdHHHo1vS9V (from `~/.claude2`).
- **Release state, 1 December afternoon.** Owner: "it is ok for me to release if they greenlight it" (ggbandage-29, gfa-to-tabix-bb, jb2hubs-33; all said yes). Log: `ada:~/work/walks8-gates/agents/release-4/`.
  - Out on 18.0.0: bandage-core 18.0.0 (fffc3b0, npm equals the tested tarball), BandageJS main 2bbbf461 (demo deployed), ggbandage main 2c683e2 with its gallery. Plugin main 4c6f9708 pushed, Push green, **not tagged or published**.
  - Then the ggbandage-29 session published core **18.1.0** (it never received the request to hold: the message was held for approval in its terminal and expired) and put it on BandageJS (demo live), ggbandage (no PNG changed) and plugin main (533a7a91, 108567f4, both or neither). 18.1.0 carries 49181dd (force layouts turned where the backbone lies on more than one sequence) and a pass-colour change at nodes the reference passes twice; that session reported both to the owner, with no answer yet.
  - Left: plugin 10.22.0, its store entry (`pnpm dep` in jbrowse-plugin-list, from the laptop), the jb2hubs pin (its checks were green on the 18.0.0 tarball) and deploy, pushing this repo's main. All wait on the owner choosing 18.0.0 or 18.1.0.
  - The plugin's committed `img/` are from 10.12.0 and show the old key; refreshing them needs its own look (this repo's README embeds some).
  - The temporary `core-next` branches on BandageJS and the plugin are deleted.
- For that page: at chr7:102.4–102.6 Mb the fold leaves out sequence under 1,441 bp and nothing on screen says so; the one-colour RHD figure draws no arrowheads, which core draws only for pass colouring.

### Waiting on the owner's look: key lines

- Built and green, unpushed: bandage-core `key-lengths` de15dab (`~/src/bandage-core-key-lengths`), plugin `key-lengths` 12c6cdc9 (`~/src/jbpgv-key-lengths`); BandageJS unchanged. The key drops "length: sequence off …", "range: shortest to longest" and "a lane is …", and keys shares, the walks thickness scale, halos and the tube map's off chip from drawn marks (`todo/length-key-line-without-a-length.md`). Log `ada:~/work/walks8-gates/agents/key-lengths/logs/final2.out`; frames `walks8-evidence/sessions-20261130/key-lines/`.
- BEFORE/AFTER page: https://claude.ai/artifact/6VCRyewevj44MmRLv3prbd. Once the owner has seen it: core 17.2.0, plugin on it, ggbandage bundle and gallery commit (gallery drawn from `~/src/ggbandage-key-lengths` for the frames), BandageJS and jb2hubs pins, store.
- The superseded first build's frames are in `sessions-20261130/key-lengths/`.
- The owner approved that page ("looks good") and asked to go further: no grey note rows and no duplicate strip rainbow in the key (memory `key-without-grey-notes`). The same agent is extending `key-lengths`; frames to `sessions-20261130/key-lines-2/`, shown again before release.
- **ggbandage syng_rhd in one colour** (owner: the pass colours "of varying length... the yellow being very short, is quite distracting and confusing"): branch `rhd-one-colour` 75051b7 in `~/src/ggbandage-rhd-colour` colours HG01106#1 by walk in blue and rewrites the alt text and notes; the PNG is not committed and is redrawn with the rest of the gallery after the core release. c4_two_graphs still colours by pass, where passes are named C4 copies.
- **Walk head direction, built and green, unpushed:** bandage-core `walk-head-direction` 21efcdd (`~/src/bandage-core-walk-head`). A lane head on a sub-pixel node took that node's own direction (syng_rhd's HG01106#1 start pointed down); heads now point along the walk's drawn line over their own length. Ships in the same core release; run the plugin figure compare with both branches together. Frames `sessions-20261130/walk-head/`; logs `ada:~/work/walks8-gates/agents/walk-head/logs/`.

### Later, each shown to the owner as BEFORE/AFTER before it ships

- Line ends that continue past the loaded region: mock up an open chevron (›) past the tip, distinct from link arrowheads, beside a line run to the track's edge, at chr18 and chr7. The owner prefers an arrow to "//"; no hover-only facts.
- The runs-on tab ("graph runs on past what is drawn") is still on main and can draw on a walk-file cut; same kind of mark the owner rejected; remove as its own small change.
- The held layout framing the part in view (`todo/held-layout.md`, "Size"), which is the real fix for what the shade patched.
- Train two (`todo/train-two-regions-and-synteny.md`).

### Owner rules learned this session (in memory)

- `show-visual-changes-first`: every visible change shown before release; "decide for me" never covers adding an unseen mark.
- `no-edge-symbols`: no bookkeeping marks about edges or what's in view; no hover-only facts.
- Fable is still out (`fable-quota-nov20`); reviews this session were Opus.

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

## State at handoff, 29 November late (superseded above where they differ)

- **No Fable until the owner says the quota is back** (memory `fable-quota-nov20`). This session stopped starting agents and reviews on that word.
- ada refused ssh for about two hours on 29 November after connection bursts. Every agent checks `ssh -O check ada` before each command and stops, without retrying, if the master is not running.

### The "//" mark is dropped; edge marks come out (29 November, late)

- **The owner rejected the "//" break, the grey in-view shade and the pane-edge arrows:** "i honestly dont like //, and i dont like the arrow just to indicate that it goes outside viewport"; of the "//": "it just means data isnt loaded". Also no hover-only facts ("i do not like hover only stuff"). Memory `no-edge-symbols`.
- **Decided:** line ends stay as on main (they just stop); no replacement mark. The shade, the ▲▼ "drawing continues above or below the pane" arrows and the ◀▶ "graph's reference continues past the pane edge" arrows come out with their key lines.
- **In progress:** one Opus agent rebuilds on new `no-edge-marks` worktree branches from each repo's main: bandage-core keeps only the fmmm pin (47d30c1) from `loose-ends`; the plugin keeps the hold, pane, facet-wrap and gate commits and the shade removal (d4aef168, 4fe95c64) and drops the break commits; BandageJS and ggbandage drop the arrows. Its folder is `ada:~/work/walks8-gates/agents/no-edge-marks/`, frames go to `walks8-evidence/sessions-20261130/no-edge-marks/frames/`. Nothing pushed.
- **Built and green, unpushed:** bandage-core `no-edge-marks` 9918f82 (`~/src/bandage-core-no-edge-marks`), plugin 7745dbbe (`~/src/jbpgv-no-edge-marks`), ggbandage 3ec4eb2 (`~/src/ggbandage-no-edge-marks`); BandageJS needs no change. Core suite, lint, typecheck, format green; the plugin's whole CI job with e2e and both gates green on cdd09f17 (the tip adds one test line, its checks rerun); planted breaks red (`walks8-evidence/sessions-20261130/no-edge-marks/proofs.jsonl`, `gate-plants.jsonl`). Layout hashes equal at chr18, chr7 and KIR. ggbandage's R tests did not run (no R on ada; run them on the laptop) and its bundle still holds core main's code.
- The pane-fit-gate now counts node lines only, not links and deletion routes.
- The runs-on tab ("graph runs on past what is drawn") is still on main and can draw on a walk-file cut; it drew nowhere at the three loci. It is the same kind of mark the owner rejected; raised with the owner.
- **Ticked by the owner 30 November** (all four boxes: `release-clean`, `release-names`, `prune`, `close-walks`). A release agent is shipping bandage-core 17.0.0, the plugin, BandageJS, ggbandage, jb2hubs (prune allowed) and the plugin store; its folder is `ada:~/work/walks8-gates/agents/release-2/`. Naming's branches (`naming2`, plugin `naming`) sit on `loose-ends` and must be rebased onto `no-edge-marks` before their release.
- The rest of this section is the dropped plan, kept for its paths.

#### Was: the "//" mark and held-layout fixes

- **Tips:** bandage-core `loose-ends` 7950217 (`~/src/bandage-core-loose-ends`), plugin `loose-ends` c2b64557 (`~/src/jbpgv-loose-ends`). GitHub has older tips: bandage-core `loose-ends` at 6a8d9a6, plugin `core-next` at dd3c7517, BandageJS `core-next` at d5475487.
- **What it is:** a "//" break, with a paper halo, on a line end that continues beyond the loaded region, chosen from the data; on the reference's ends only where the contig's length is known; suppressed where a drawn link meets the end. It replaces the runs-on tab, so it is a breaking core release. Plus the held-layout review's fixes, the pane never shorter than its key, a wrapping facet key line, and graph-fmmm-layout pinned at exactly 1.0.2.
- **Checked:** bandage-core full suite at 9c9a0b9; the plugin's whole CI job with e2e and both gates at 979e9f16. The two tips after those change tests, docs and two style lines. 33 plants rerun at the tips (`walks8-evidence/sessions-20261130/loose-ends/proofs.jsonl`); one stays green and the test says why. Nine figures change against 10.19.0 (`loose-ends/final/compare/`).
- **Two Fable reviews** shaped it; the second's findings are all answered in the last fix round. No review has read that last round.
- **The plugin's whole CI job is green at the final tips** (c2b64557 on core 7950217, 29 November late): build, typechecks, lint, format, unit suite, host checks, e2e, spell check and both gates on all five loci (`ada:~/work/walks8-gates/agents/loose-ends/logs/pl-ci-final-tip.out`).
- **Waits on the owner's tick** `release-mark` on https://claude.ai/artifact/3HPt9arNZYf9P1TyBSz1Cq (db collection `approvals`), which shows chr18 and chr7 BEFORE/AFTER.
- **Left before release:**
  - ggbandage's branch `loose-ends` (`~/src/ggbandage-loose-ends`, b51477e) rebundled from the final core, its tests rerun and its gallery compared again on the laptop (reference ends are no longer marked without a contig length, so fewer figures should change);
  - push bandage-core `loose-ends` and both `core-next` branches at the final tips (BandageJS and the plugin with `--no-verify`, see `reference/release-tooling.md`), and bandage-core's Push CI green;
  - then the release by `reference/release-tooling.md`: bandage-core as a major version, BandageJS, the plugin, ggbandage's bundle from the published core, jb2hubs' pin, the plugin store; move or remove both `core-next` branches after;
  - tell the owner in a line with the frames (`loose-ends/final/`), since it is a visible change decided without a tick.
- One open risk the builder named: a link arch that bows beyond the nodes' extent could stay unbuilt when a pane grows.

### Naming off-reference sequence: source decided, plugin build in progress

- State and every decision are in `todo/name-off-reference-sequence.md`. In short: no format change (three reviews); the source is HPRC's bulk RepeatMasker rows as one indexed BED per haplotype on our host, read behind the walks adapter through a plugin RPC; UCSC is not read at view time.
- **Hosting, agreed with the owner 29 November:** the eleven measured carriers only for now, about 570 MB, once the feature is ready to show. The full set (about 24 GB) or a smaller form is open. Nothing is uploaded; the reduced files are in `ada:~/work/walks8-gates/agents/hprc-rmsk/red/`.
- **Built:** `ownRuns`, `departureBases` on graph-walks main (564a4fa, unreleased); bandage-core `naming2` (`~/src/bandage-core-naming2`) and plugin `naming` (`~/src/jbpgv-naming`), both on the loose-ends branches.
- **The feature is built end to end, unpushed and unreviewed:** bandage-core `naming2` 7b43df9 on `loose-ends` 7950217; plugin `naming` 94e6abef on `loose-ends` c2b64557. Both full unit suites, lint, format and typechecks pass on ada; the plugin's e2e and gates were not run on it.
  - The files are BED4 with the name as `family#class`, since five plain columns lose the class in the host's BED adapter. The slot is `assemblyRepeatsLocation`.
  - Through the real read path the 69 stretches give 69 of 69 labels, 20 named and 49 silent.
  - The generator made entries for the eleven carriers from HPRC's S3 alone, each passing the bases check against HPRC's own FASTA.
  - **Decided:** the four maternal haplotypes' mitochondria are `.2` in the walk file and `.1` in HPRC's assembly; such a contig is listed, not refused, and reads no rows.
  - bandage-core 1ccd26e lets a loop's length label carry the name; the SVA insertion is drawn as a loop.
  - 34 plants recorded (`naming-plugin/proofs.jsonl`).
- **Looked at, fixed and reviewed, 29 November late.** The chip had replaced chr2's `2.6–2.9 kb` with one carrier's `2.9 kb`; it now reads `2.6–2.9 kb · SVA_F · HG00642#2` (see the todo file). One Opus review (Fable was out) found no wrong-stretch path. Fixed from it: an aborted read now asks again while the drawing is unsettled (a new cut wanting the same stretch had left names unread and an SVG export waiting), the stop notice no longer says names vanish, and the hover's covered bp name the carrier. Tips: bandage-core `naming2` 4bd9563, plugin `naming` ed7830a2. Both full suites, lint, format and typechecks are green on ada, and the abort test fails with the old condition planted back. The plugin's e2e and gates have not run on `naming`.
- **Pictures:** `walks8-evidence/sessions-20261130/naming-plugin/frames-chipfix/` (chr2, chr6, KIR) and `frames-chipfix2/` (chr2 with the final hover); the old `frames/` show the false chip.
- **Ticked by the owner 30 November** (`release-names`: release with the setting off by default, and host the eleven files).
- **Rebased onto the cleanup, 30 November:** bandage-core `naming3` c4ab23f (in `~/src/bandage-core-naming2`) on `no-edge-marks` 9918f82, the one conflict being the break's `continuesPastRead` field, dropped; plugin `naming3` 46fbc05c (in `~/src/jbpgv-naming`) on `no-edge-marks` 7745dbbe, clean. Neither has been tested since the rebase.
- **Release order, after the cleanup release lands:** graph-walks (`@gmod/gfa-tabix`) with `ownRuns` and `departureBases` (main 564a4fa); bandage-core `naming3` as 17.1.0 on it; the plugin `naming3` with e2e and both gates; the eleven RepeatMasker files and their map uploaded to the jbrowse.org bucket and audited from their URLs; the hosted HPRC config's walk track given `assemblyRepeatsLocation`; then the plugin release and store update.
- Before any release the owner sees BEFORE/AFTER at chr2:25,999,420, a chr6 window and KIR.
- How genes reach the graph today, by a name pattern over session tracks, is `todo/session-tracks-picked-by-name-pattern.md`.

### Also open

- graph-fmmm-layout 1.1.0's hairpin: `todo/fmmm-1.1-linear-layout-hairpin.md`.
- Train two: the region tier is not built as designed (`todo/train-two-regions-and-synteny.md`); regions as top-level snarls would need something from the writer and have not been put through ADR 0011's process. Synteny step 1 still needs rebasing.
- For the owner: whether the next jb2hubs deploy may prune older website releases (`todo/train-one-release-leftovers.md`); tick `prune` on the approval page above.
- The jbrowse-components session that landed dependency bumps on every graph-family main has ended. Plugin main is 575fcc43, bandage-core main 9407cbf.
- Worktrees made this session, all safe to remove once their branches land: `~/src/graph-walks-trust`, `~/src/graph-walks-naming`, `~/src/bandage-core-loose-ends`, `~/src/bandage-core-naming`, `~/src/bandage-core-naming2`, `~/src/jbpgv-loose-ends`, `~/src/jbpgv-naming`, `~/src/ggbandage-loose-ends`, `~/src/BandageJS-core-next`.

## The ada "walks" session is closed

- Closed on 30 November with the owner's tick. Its uncommitted gbz-base removal (70 files) stays in `ada:~/work/handoff-1121/plugin-nogbz`, branch `drop-gbz-base`, as a starting point for redoing it on current main, not something to land.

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

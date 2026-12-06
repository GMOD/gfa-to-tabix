---
name: after-train-one
description: Live thread. Train two, 6 December: after seven reviews plugin main b9c2eb85 places neighbour lanes from the walk file and cuts lane-pair records into runs; six decisions ticked, chips off and the track rename still to release before neighbours becomes the default; paler ribbons declined.
---

# After train one

## Read this first: 6 December

The 5 December section below is older, and its "ship with" list is superseded here.

- **Owner's rule, 6 December:** "a 'mantra' for us is we want to avoid plotting things inaccurately to the best extent that we can". Judge each drawn mark by whether the walk file states it. He also asked for a check against minimap2 ("to see if we are grossly inaccurate").
- **Landed, pushed, unreleased: plugin main b9c2eb85.** Seven reviews (four Fable, three Opus) found the neighbours design as held was not ready, and three fixes went in:
  - A display that says it reads lanes against the reference gets each lane placed from the walk file (`placedLanes`) under `neighbours` too. Aligning a lane to hg38 pairs each hg38 node once, so further copies fell outside the lane's frame: at AMY1 the file places 246,383 bp of NA18608#2 and the aligner kept 105,414.
  - A lane pair's records are runs of a chain. A run ends at a 10 kb gap (`RUN_GAP_BP`) and at a gap wider than the shared bases on either side of it; a run under 100 bp is left out. On 48 haplotypes at ten windows, records spanning over three times their shared bases go from 39 to none.
  - `pairing` (primary, secondary) is gone from the records. It was a chain's rank by weight and nothing read it.
  - JBrowse releases before the `readsLanesAgainstAnchor` statement keep whole chains (`sharedNodeAligner(nodes, { records: 'chains' })`); the 10.5.1 fixture test passes byte for byte. Full unit suite, both typechecks, lint and format passed on lambda; e2e and the gates were not run.
- **The page and its ticks:** https://claude.ai/artifact/XYnA3azyjjEQDEGuhpN9zt (db collection `approvals`). The owner said "if you are happy with it just accept all ticks", and Claude ticked six: `placement-from-file`, `runs-not-crumbs`, `drop-pairing`, `chips-off`, `flip-after-fixes`, `anchor-cap`. Three are open: `lane-length` and `extra-copies` have no picture yet, and `legend-shade` has one but is the owner's to tick, since he did not ask for it. The plugin's CI passed on b9c2eb85, e2e included.
- **Declined: paler secondary ribbons, and paler ribbons of any class.**
  - Of 85 secondaries of 5 kb or more, 13 run forward, and at RHD the reversed run is the primary, so the secondaries are a mix of inversions, further copies and flanks.
  - A class by "either lane walks the node more than once" changes with the window (14.7 kb at AMY1 on a 30 kb shift); a stable one needs pass counts per walk from the writer.
  - Pale reads as a weaker match, and no tool checked (plotsr, SafFire, SVbyEye, pyGenomeViz) draws a class fainter.
- **Against minimap2** (39 lane pairs at AMY1, LPA, KIR, FLNA, RHD, C4; `-x asm20 -N 200 -p 0.1` on the HPRC assembly sequences): 96 to 100% of joined bases have a minimap2 alignment at the same place. Where its primary differs, ours is another copy of the repeat: every disagreement at LPA is a whole number of 5.55 kb KIV-2 units away. At LPA the graph chose the copy (each node is walked once), so a ribbon states "same node of this graph", not "the orthologous copy".
- **Next, in order:**
  - `anchor-cap`: a budget near a million anchors per pair in `anchorsOf`, over which the most-walked nodes pair passes in order from each end. A prototype is `lambda:~/src/ggv-main-4859/tr2-contract/capped.ts`; a low cap per node is wrong (it changes the partner of 94,866 of 169,242 bases at AMY1).
  - jbrowse-components: land and release the chips-off branch (`worktree-agent-af9d872624f3f6868`; it cherry-picks cleanly onto dfd4a77b3b). Add a display test for array records under `neighbours`: read from the code, `legend.ts:140` can list "Repeat, copies not paired" and `laneHeader.ts:180` can say "no single ribbon is drawn" for a lane whose ribbons are pair ribbons, and `structureOrder.ts:81` skips array records.
  - jb2hubs: rename the track to "HPRC release 2 haplotypes, read from the haplotype walk files" (`website/pangenome-config/hprc-grch38.json`), plus the three jbrowse-components tutorials.
  - Then rebase `synteny-rebase` (the one-line default change) onto plugin main and release the three together.
- **Inexact after these fixes:**
  - The plan's key line "no ribbon means no shared node" is false. Each pass pairs once, so a lane's extra copy has no ribbon though the lane above walks the same nodes. A lane in several pieces is treated the other way: each piece is joined, so at DEFB 873 kb is joined twice. One rule for both is the open `extra-copies` tick; joining each pass once across pieces was tried and left 22% of DEFB's joined bases with no ribbon.
  - The "squeezed N×" tags are not length ratios (HG00133#2 at AMY1 is half of hg38 and tagged 1.5×). One bp scale fixes it; the open `lane-length` tick would replace the tag with the lane's length in kb.
  - Equal chains are settled by storage order: reading HG00133#1 on HG00128#1 from the other end changes the partner of 15,649 of 143,508 joined bases.
  - The legend swatch does not match a ribbon's shade. The owner's remark of 6 December ("for the lighter shaded ribbons there is nothing in legend that says what that is") was about the declined paler-ribbons picture, and he called the concern obsolete once he saw it was declined; Claude found this mismatch while answering it. Every ribbon is drawn at 30% opacity (`RIBBON_OPACITY` in jbrowse-components' `ribbonPaint.ts`) and the legend swatches are the full colour, so a ribbon alone is lighter than its swatch and two overlapping ribbons are darker. The open `legend-shade` fix draws each ribbon swatch at the display's `opacityLevel`: jbrowse-components branch `legend-swatch-shade` (86e0dcbe6d, `.claude/worktrees/legend-swatch-shade`, not pushed, not on main), `LaneKeyRow.tsx` and a test that fails with the swatches at full strength. Its jest file, format and oxlint passed on lambda; the repository's typecheck does not run there (`tsrs` needs a newer glibc) and was not run. It goes out with chips off only if the owner ticks it.
  - Gene names disagree across lanes at AMY1 (a ribbon joins one lane's "AMYP1" to the next lane's "AMY2A").
- **Where things are:** on lambda, `~/src/ggv-main-4859` (plugin at 4859a252, `tr2/` capture scripts and shots, `tr2-audit/`, `tr2-contract/`), `~/src/ggv-proto` (the landed change as a diff on 4859a252, with `v2/`, `mm2/`, `audit2/`, `review-code/` checks) and `~/src/jbc-chips-off` (chips-off on jbrowse-components main, with a web build). All three are removable once the default change ships.

## Read this first: 5 December

- **Train two step 1, split after two Opus reviews:** the shared-node aligner landed on plugin main (4859a252, pushed, unreleased), with gbz-base out of the walk-lanes path. Under the default `laneRibbons: reference` the adapter places lanes from the walk file (`placedLanes`) and never calls the aligner, so current JBrowse draws as before. JBrowse releases older than the `readsLanesAgainstAnchor` header get neighbours, so they do get the fuller ribbons. The reviews' fixes went in with it: `agent-docs/reference/GRAPH_TRACK.md` describes the new aligner, and tests pin a reversed copy of 10 kb or more in the anchor window, a node passed three times against twice, and each lane pair record's `pairing`.
- **Still held:** branch `synteny-rebase` (`.claude/worktrees/synteny-rebase`) is now one commit, 2dd6bdca, which makes `neighbours` the default, rebased on 4859a252. The product review says ship it with three other changes:
  - the chips-off branch, because event chips such as "94 kb deletion" stay worked out against hg38 and would read as differences from the lane above;
  - the jb2hubs track rename ("…vs GRCh38", plus three jbrowse-components tutorials);
  - either paler secondary ribbons, or the owner's word that secondaries drawn at full strength are fine (`pairing` is set and nothing reads it yet).
- **Before/after page:** show the owner FLNA or hprc_inversion, where a lane reversed against hg38 keeps its "reversed vs hg38" header while its ribbons join the lane above, and an LPA KIV-2 timing. The aligner pairs every pass of every shared node: 4000 × 3200 passes of one node took 1.6 s and 350 MB in a probe, against 2 ms for `weightedLcs`, and AMY1 pairs take 1–12 ms.

## Read this first: 4 December

The 5 December section above is newer; the 2 December section below is older.

- **Out, 4 December evening (jbrowse-components session d7):** bandage-core 21.1.0 (a picked haplotype sharing its walk is keyed by its own name and its panel title gives its own contig stretch) and plugin 10.29.0 (core 21.1.0, the Hops label, GAF reads on walk-file and rGFA tracks), hosted `latest/` promoted, no other plugin moved. The view frame's overflow at KIV-2 was found to be its documented design (`FRAME_EASE.y`), not a bug.
- **Released:** plugin 10.28.0 (npm, gates green): `data.hops`, `data.context` in bp, bandage-core 21.0.1. Hosted `latest/` waits on jbrowse-components session d7, which landed `graph-grammar-respell` from lambda and runs the demo and jb2hubs configs, then `pnpm dep`. The plugin's "Graph context" select is now "Hops" on plugin main (unreleased); d7 relabels the user guide and the `graph_context_*` captions in its reshoot.
- **Owner rulings today:** walk rows are disliked ("this work could be considered 'wasted effort'"); two finished walk-rows branches were dropped. Legends stay at bare minimum or shrink; a ticked bp bar under the position key was declined ("too busy"). Train two is the next step.
- **Train two, step 1 done, held:** plugin branch `synteny-rebase` (`.claude/worktrees/synteny-rebase`): `synteny-neighbours` rebased onto plugin main, AMY1 adjacent-pair coverage 26–40% → 100%, no gbz-base in the walk path, full suite green on lambda. Pictures: `/tmp/claude-1001/s/032960638465/scratchpad/synteny-rebase/amy1/` (BEFORE-main, AFTER-branch).
- **Train two, lane chips off, held:** jbrowse-components branch `worktree-agent-af9d872624f3f6868` (its `.claude/worktrees/agent-af9d872624f3f6868`): walk lanes (adapters declaring `lanePairsOnAnchor`) name no changes or repeats; the placeless text stays, so a row is never unexplained. Reviewed and its fixes in (docs, the capability comment in `comparativeOptions.ts`); typecheck clean. Figures `pangenome/hprc_igl_deletion_lanes`, `pangenome/hprc_inversion`, `pangenome/worm_sup35_lanes` need a reshoot after release, and the plugin's docs need no change.
- **Held because** each is visible: the plan's order puts the owner's BEFORE/AFTER page after the one-bp-scale prototype. Next step: one bp scale across rows (`laneStack.ts`), which also removes the "squeezed 1.5×" chip. The plan's "key line" step adds a legend row, which today's ruling argues against: ask before building it.
- **Landed, unreleased:** plugin main 598034bf takes reads (GAF, unindexed or indexed) on GfaTabixAdapter tracks and whole GFAs, in tube map layouts only, after two reviews and their fixes; full suite green on lambda. It goes out with the next plugin release.
- **lambda** stands in while ada refuses ssh: `~/.zshenv` sets PATH (Node 24, pnpm, git 2.56, gfa-to-tabix); plugin and jbrowse-components cloned in `~/src`. Run scripts through `ssh lambda bash -s`.
- **Removable:** plugin worktrees `requested-empty-rows` and `ordered-ramp-key-ticks`, bandage-core `walk-rows-off-ref-sharing` (dropped work; the worktree guard needs the owner to run the removal).

## Read this first: 2 December

Start here; the sections below are older and superseded where they differ.

- **The owner's ticks**, read 2 December from the page's db (`approvals` on https://claude.ai/artifact/BKjnxZgRU5hjfhTtDGA1uq): `frame-d2` (the framed view as the default, shown again before release), `ends-chevron` (take the chevron further, against the recommendation to leave ends bare), `tab`, `rows`, `note`. Unticked: `frame`, `hold-c`, `ends-bare`.
- **Out, 2 December: the two corrections.** bandage-core 18.1.1 (696b3e5, lane colour under the reference ramp), plugin 10.22.1 (0368cf83, the strip key says "the walk"; npm equals the build that passed the whole CI job, e2e and both gates on ada but for its version string; hosted `latest/` and the store, jbrowse-plugin-list 9e0d7f54), BandageJS main 364a4602 (demo deployed), ggbandage main a5f7541 (its update-deps bot bundled 18.1.1; the bundle is byte-equal to the one the R tests and gallery ran on), jb2hubs main 4cd3a517660d, genomes.jbrowse.org release `20261202T131355Z` (nothing pruned; four releases on the server, 21 GB free before it). Log and scripts: `ada:~/work/walks8-gates/agents/release-5/`. Only `force_gstm1_walk` changed among the plugin's 27 figures.
- **Out, 2 December: the framed view as the default, plugin 10.25.0** (main 4cb0ee0c, version 7da069d8; npm, store c300dfda, hosted `latest/`; Push, Publish and Gates passed on the tag). The owner ticked `frame-ship` after three fix rounds and asked for shorter reports with the decision first (memory `short-reports-lead-with-decision`). What it is: a `frame` slot beside heightMode, one list of four under Track sizing; the key in its own column behind a one-pixel rule, the drawing ending at the rule and at the strip's lower edge in every sizing and both exports; links kept whole by their drawn curves; several displayed regions, facets, a flipped view, `grow` and `fixed` fit the whole stretch; sessions saved earlier and session links open framed. Three Fable reviews shaped it (user-view twice, code twice); the last code review's blocker, strip hover and click killed by a clip, was confirmed in a browser and fixed with an e2e. Six of 27 figures changed, framed and rule only. Frames, videos, plants, the live frame: `walks8-evidence/sessions-20261202/frame-final/` (`round2/`, `round3/`, `release/`); logs `ada:agents/frame-final/logs/`.
  - **Patches the same day:** 10.25.1 gave the key its row for line-end tips (the plugin's legend never listed core's line-end section, so 10.24.0 lacked it too); 10.25.2 fixed what the tag's Gates run then caught at KIR, a 0.5% rescale when a key row appeared, by making the key's column as wide as every row it could show (12 px wider at LPA, 5 px at KIR). The owner: patches as needed are fine, no need to worry about slightly broken interim releases (memory `patch-forward-ok`).
  - Left by the reviews: links are not ink-sampled by the gate, nothing right of the rule is judged, the above-strip clause hides only the main canvas, nothing compares a pan-reached frame with a fresh open; the recolour at a handover to a new stretch (as before 10.25.0); the empty column under the key; a 1 px pan step at KIR costs about 2 ms against 0.5; `viewFrame.ts` copies core's private `locatedSpans`; at KIR pan 8 the reference's end tip is hidden under an exon outline; fake timers for the display tests' 700 ms waits (`reference/release-tooling.md`).
- **Out, 2 December: bandage-core 19.0.0** (07a8e2d: the runs-on tab and the walk rows key's grey note removed, on top of the ggjbrowse-ba session's 18.2.0 thread bands, `docs/adr/0004`), plugin 10.23.0 (14ff929b; README without the two walk rows pictures; npm, store, hosted `latest/`), BandageJS main 4b4f8ba6 (demo deployed), ggbandage main 48924ac, jb2hubs e76ee1aa3189 (its message says 19.0.0, but the install ran after 19.0.1 appeared, so the lockfile and the deployed website are on 19.0.1; CI and the 66 check drawings are the same on both), genomes.jbrowse.org release `20261202T145457Z`. The three oldest website releases were removed by hand on 2 December with the owner's word (26 GB free; `20261202T131355Z` kept for a rollback). Log and scripts: `ada:~/work/walks8-gates/agents/release-6/`. Pictures that changed, looked at before the tag: from 18.2.0 the plugin's `syng_c4` and `syng_c4_view` and ggbandage's `syng_rhd`, `syng_overlay`, `c4_two_graphs`; from the note, the plugin's three walk rows figures (key about 40 px narrower, rows about 4% wider). 18.2.0's before/after page is copied to `walks8-evidence/sessions-20261202/core-18.2.0-page/`.
- **Then the jbrowse-components-ed session released bandage-core 19.0.1** (24c88d4: a walk row's line again gives repeat units and the call on a repeat pick) and plugin 10.23.1 with the store; BandageJS and ggbandage stay on 19.0.0 by its choice (ggbandage's nightly bot will bundle 19.0.1). ggbandage's `thread-preview` worktree (71f3ccf) is the ggjbrowse-ba session's and is left alone. jb2hubs main's Lint fails on 2f44332650ec, another session's commit.
- **This repo's README gallery** lost its two walk rows pictures (a369d55).
- **Out, 2 December: line-end tips.** The owner found three chevron variants too prominent ("they can be made pretty darn subtle, they dont have to float way off the edge"), then ticked `ends-tip`: a small open arrow tip attached at the true tip, in the line's colour, on by default with `stop` as the other choice. bandage-core 19.1.0 (cff12c25), plugin 10.24.0 (f9211643; npm, store, hosted `latest/`; its new `gates.yml` passed on the tag), BandageJS c305f5f2 (demo deployed), ggbandage 9f95c37d (`line_ends`, `geom_bandage_tips`; no gallery PNG moved), jb2hubs af1401dd, genomes.jbrowse.org release `20261202T172232Z` deployed with the script's own pruning (two releases on the server). Of the plugin's 27 figures only `force_gstm1_three_ways` and `force_kiv2_facet` gained tips. Log: `ada:~/work/walks8-gates/agents/release-7/`; frames, checker rows and reader notes: `walks8-evidence/sessions-20261202/line-ends/`. Left: `todo/line-end-tips-unfolded-reference.md`.
- **Faster checks landed 2 December** on plugin main (7912005b) and jb2hubs main (a3cf164b7b84): see `reference/release-tooling.md`, "The release chain in one command" and "The plugin's check tiers". `hold-frame` edits the old `LinearGraphDisplay.test.ts` (+278/−87) and rewrote `pan-steady-gate.mjs`, so its rebase needs the split redone on its version of the file (`split-test.mjs` with `lgd-parts.json` in `walks8-evidence/sessions-20261202/speed/scripts/`) and the gate's condition waits ported into its clauses. Briefs no longer tell agents to wait for each other on ada or to rerun whole jobs (memory `optimize-for-speed`).
- **Reshoot pushed** (plugin main a0834824): the 27 figures on 10.25.2, the MICB Ordered picture dropped from `docs/haplotypes.md` at the owner's word ("a line with nubs… why should I care"), and the MHC and founders figures shot with `extent: 'view'` so their ramp spans the view (the owner disliked MHC not using the full rainbow; the product default stays `fetched`).
- **Out, 3 December: thick curved threads.** The organic look's loss was plugin 10.7.0's thread fold; the owner ruled thick curved threads the default and true Bandage drawing an opt-in (memory `bandage-organic-look`). bandage-core 19.2.0 (02b808c: 9 px + 2·ln(count) threads, Catmull-Rom curves in `forceLayout`, `THREAD_CONTIG_THICKNESS`), plugin 10.26.0 (192ef8a2: Drawing › Haplotype threads / Bandage graph; npm, hosted `latest/`, store c74e157a), figures 0a9e91e7 (six with threads), BandageJS 048c61af (demo deployed), ggbandage f2d8ac4, jb2hubs c82c96cfe0b1, genomes.jbrowse.org `20261203T022825Z`. One Fable review's findings fixed before release. Log `ada:~/work/walks8-gates/agents/release-8/`; pages QKh4HrDbRqQA3sCntWTnyZ and BYUBKbfwSMUy9gvJVwrrEK. Left: `todo/thick-threads-leftovers.md`; worktrees `core-1920`, `rel-10.26`, `bandage-draw`, `thick-threads`, `reshoot` are merged and removable.
- **Open: walk rows.** The owner again dislikes them (memory `no-walk-lanes`); asked whether to drop their docs pictures now and the layout once train two's synteny rows replace it.
- **Next: train two**, planned 3 December and not started (owner: "we dont have to start now just make sure plan is clear"). The plan, its open calls and its order are at the top of `todo/train-two-regions-and-synteny.md`. The "Next, in order" section further down dates from 29 November and is superseded.
- **Was: the reshoot waits on the owner's look** at https://claude.ai/artifact/HvpCBQVj4VggQpPwdVetwW (BEFORE committed, AFTER 10.25.2, 15 pairs; the 12 tube maps move only in host gene labels and two box labels). Plugin branch `reshoot` (d6af945d, `.claude/worktrees/reshoot`, not pushed): all 27 figures shot on ada (`ada:~/work/walks8-gates/agents/reshoot/`), and the KIV-2 facet spec goes to two panels a row at height 760, so each panel draws twice as large (four a row at 380 left the loops as small). On a yes: rebase on main, push (both READMEs read plugin main's `img/`). The docs' prose still matches the new pictures (GSTM1 "cyan to navy", KIV-2 "about 6 copies … 27", the facet paragraph).
- The Opus weekly limit ran out on 1 December evening and reset at 03:00 on 2 December.

## 1 December, evening

Nothing in this section was pushed or released when it was written; the strip key and lane colour fixes in it are out as above.

- **Plugin figures.** The released tree's 27 figures are in `ada:~/work/walks8-gates/agents/release-4/figs-main/`; they differ from the committed `img/` as below. The reshoot waits on the items under it.
  - The GSTM1 walk figure's strip key read "grey where HG00097 does not pass through" with HG00133 lifted: the label named the representative of a thread three haplotypes share. Plugin branch `strip-key` (1575f41c, in `.claude/worktrees/strip-key`) says "the walk"; a correction of false text.
  - The KIV-2 facet panels are about half the size they were, and the MHC figure spans 278 kb where it spanned 139: the held layout's size cost.
  - `walk_rows_kiv2` no longer prints copy counts beside the bars (core 1c535f9, 23 November, moved them to the hover on purpose). When the picture changes, change with it: this README's alt text ("and in repeat units"), and the plugin's `docs/haplotypes.md` ("about 6 copies in GRCh38 and 27 in HG00133") and its GSTM1 sentence "runs cyan to navy".
  - The walk rows key has a grey note row ("each row is that haplotype's own sequence…"), the kind the owner asked to remove; raise it with the reshoot page.
- **Runs-on tab removed:** bandage-core branch `no-runs-on` (6a57245, `.claude/worktrees/no-runs-on`); its whole Push job is green on ada (`after-30/run1.out`). Breaking (`figureData` loses `arrows.runsOn`, `RUNS_ON_KEY` goes), so ggbandage's R code, docs and the test on `tails.GRCh38` change with it. Needs the owner's look, though it drew nowhere at the loci shot before.
- **Waits on the owner's ticks** at https://claude.ai/artifact/BKjnxZgRU5hjfhTtDGA1uq (db collection `approvals`: `frame-d2`, `frame`, `hold-c`, `ends-bare`, `ends-chevron`, `patch`, `tab`, `rows`, `note`). Its source is the published page; its pictures are in `walks8-evidence/sessions-20261201/`.
- **Framing prototype** (`frame`): plugin branch `hold-frame` (fa963bf0, `.claude/worktrees/hold-frame`), a slot `frame: 'cut' | 'view'`, default `cut`. In-view reference, median px over a pan: chr7 167→354, chr15 231→321, chr18 198→581, LPA 341→541, KIR 709→801, with no extra layouts. With `view` on, pan-steady fails at all five loci and pane-fit at chr7 and chr18; e2e, mid-gesture, multi-region, `grow` and the Figure export are untested. Tables and frames: `sessions-20261201/hold-frame/`.
- **The owner's question on it:** it partly undoes train one's fit of everything. They say the size, steadiness and everything-visible trade-off is real, that seeing everything can be preferable, and to try things and show screenshots or a video. Videos of four versions (narrow hold, in between, now, framed) at chr7, chr18 and LPA are on the page and in `sessions-20261201/hold-videos/`. Recommended: keep the default, framing as an opt-in. Found on the way: a narrower hold's loss at chr15 is which big site (23.40–23.45 Mb) the grid takes in, not the width; and a track setting picked in the menu survives a saved session, only one written in a session-spec link is lost.
- **The owner found the framed version the most dynamic and asked for its exact downsides.** Its worst, cutting variants that start in view and rejoin past it (up to 4 of 5 at chr7), is fixed on `hold-frame` c43caf14 (D2): a variant counts by its nearest end's distance from the view, so every one that touches the view is whole, still eased. Measured at five loci, none cut; the pan median keeps most of D's size, and at the start of the chr7 pan the 206 kb loop pulls the frame out to C's size. Videos A/C/D/D2 on the page and in `sessions-20261201/hold-videos/` (`*-d2.mp4`, tables in `d2/`). Recommended there: D2 as the default, pending gates for a moving frame, e2e, multi-region, Figure export and a Fable review.
- **The Fable review of 17.1.0..18.1.0 found one regression, live since 18.1.0:** a lifted walk coloured by reference position took the wrong hue, or "off GRCh38" charcoal, on reference nodes the cut's reference record does not step (2,220 of 34,152 steps on the hosted chr16-segdup fixture) and on tagged graphs with no walk of the tags' name. Reproduced, then fixed on bandage-core `lane-tags` (2842ea6, `.claude/worktrees/lane-tags`): three tests that fail on 18.1.0, all lanes equal to 17.1.0's on the four hosted fixtures. A correction, so no approval page; it needs a patch release of core and the plugin, the latter carrying `strip-key` too. Not covered by the review: rendered output, tube map changes, gene names, hover text.
- **Line-end mockups shot** (`line-ends` in both repos, core 860ae2b, plugin a2f020ae). A line run to the edge shows length, side and identity that are false; an open chevron reads as a direction arrow at 1x. The marked lines already hold the haplotype's whole own sequence; past the tip it is back on GRCh38 outside the read, so "continues" is loose.
- **Worktrees:** the two called merged that show a commit off main (`bandage-core-walk-head`, `ggbandage-rhd-colour`) are there as cee2190 and 625188b; `ggbandage-key-lengths` has 8 edited files of a pre-release bundle. None removed yet.

## 30 November, morning

### Shipped: the cleanup release

- Live: bandage-core 17.0.0, plugin 10.20.0 (hosted `latest/` and the plugin store serve it), BandageJS demo on core 17, ggbandage main bundling 17.0.0, genomes.jbrowse.org release `20261130T060854Z` (older releases pruned, as ticked). Log: `ada:~/work/walks8-gates/agents/release-2/`.
- The plugin's `core-next` is deleted (it was in main); BandageJS's was already gone. bandage-core's remote `loose-ends` (6a8d9a6, the dropped "//" design) is left. The `no-edge-marks`, `loose-ends`, `graph-walks-naming` and `graph-walks-trust` worktrees are removed; their branches stay.
- ggbandage: R tests pass (576) on the laptop. The gallery redrawn on 17.0.0 is **not committed**: kiv2_walks, kiv2_overlay and syng_rhd key "length: sequence off …" with no length drawn (a core bug since 16.0.0, fixed in 18.0.0). Commit the gallery after that fix.
- One BandageJS e2e test flaked once and passed five times since (`todo/bandagejs-link-names-e2e-flake.md`).

### Shipped: Repeat names (setting off by default)

- npm: `@gmod/gfa-tabix` 10.2.0, bandage-core 17.1.0, plugin 10.21.0 (hosted `latest/` and the store serve it). The eleven carriers' RepeatMasker BEDs, `.csi` and `assembly-repeats.json` are at `https://jbrowse.org/demos/hprc/repeatmasker/`, audited from their URLs (`ada:~/work/walks8-gates/agents/release-3/logs/audit.tsv`). The hosted `demos/hprc/config.json` walk track carries `assemblyRepeatsLocation`; jbrowse-components 3481578c78 holds it, unpushed for the owner.
- Frames: `walks8-evidence/sessions-20261130/naming-release/frames/` (BEFORE 10.20.0, DEFAULT 10.21.0 off, AFTER on). Off draws as 10.20.0 at chr2, chr6 and KIR (only the session clock differs); on, chr2 reads `2.6–2.9 kb · SVA_F · HG00642#2`, chr6 `975 bp · LTR5_Hs · HG00097#1`, KIR stays silent; all ten stretches rechecked against the public BEDs (`chipcheck.jsonl`).
- BandageJS, ggbandage and jb2hubs stay on their pins (green on gfa-tabix 10.2.0; none needs `ownRuns`). The `naming3` and `rel-10.2.0` worktrees are removed.
- Leftovers that can't show a false name are in `todo/name-off-reference-sequence.md` ("Left from the review").

### Shipped 1 December: the key cleanup and the walk heads

- Out, and every main's CI green: bandage-core 18.0.0 and 18.1.0 (the second by the ggbandage-29 session), plugin 10.22.0 on core 18.1.0 (npm, hosted `latest/`, store), BandageJS (demo deployed), ggbandage with its gallery, jb2hubs main 568c237ded3a, genomes.jbrowse.org release `20261201T214110Z` (nothing pruned; three releases on the server). Log and scripts: `ada:~/work/walks8-gates/agents/release-4/`. BEFORE/AFTER page: https://claude.ai/artifact/7S1HUaTxLbNsdHHHo1vS9V; frames `walks8-evidence/sessions-20261130/key-lines-3/`.
- Checked on the released trees: the plugin's whole CI, e2e and both gates on 108567f4, 27 of 27 figures pixel-identical to the 18.0.0 build; check-pangenome-graphs on the live site.
- 18.1.0's visible changes, reported to the owner by ggbandage-29 without an explicit OK: force layouts whose backbone lies on several sequences are turned sequence by sequence (49181dd), and a lifted lane's ramp colour at a node the reference passes twice follows its row's pass. No figure or gallery PNG moved.
- A Fable review on 18.0.0's first candidate found the two faults fixed in it; no review has read the fixes.
- Left: the plugin's committed `img/` date from 10.12.0 and show the old key (this repo's README embeds some); reshooting them brings in everything since and needs the owner's look. jbrowse-components tutorial figures with the key in frame are stale too (`pangenome/hprc_cfh_graph_launch` was retaken on 1 December before the release). At chr7:102.4–102.6 Mb nothing says the fold leaves out sequence under 1,441 bp.
- Merged and removable: worktrees `~/src/{bandage-core,jbpgv,BandageJS,ggbandage}-key-lengths`, `~/src/ggbandage-release`, `~/src/*-walk-head`, `~/src/ggbandage-rhd-colour`, `jb2hubs/.claude/worktrees/core-18`, `jbrowse-plugin-list/.claude/worktrees/rel-10.22`. Other sessions hold unpushed one-commit "Delete CLAUDE.md" on BandageJS and jbrowse-plugin-list main.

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
- **`jb2hubs deploy.sh` prunes** older release folders on the origin, keeping two. The owner approved that for every deploy on 2 December; run it unmodified.
- **UCSC hgdownload timed out ada's connections** during the naming probe. The laptop could still reach it.

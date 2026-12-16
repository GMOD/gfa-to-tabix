---
name: jb2hubs-complex-windows-1214
description: Live state on the night of 14 December of the jb2hubs pangenome page's complex windows (GSTT1, KIR, AMY1, LPA, fly forked, rice Pup1). Every deploy is held, and three calls wait on the owner. The AMY1 on-page copy-number view is planned with its evidence filed. Read before touching unplaced-count or the AMY1 build.
---

# jb2hubs complex windows, 14 December

## State on 14 December: everything held

Nothing from that night was deployed then; see 16 December below. The owner looked at the refused-window
before/after (https://claude.ai/artifact/D5AuMMwfx4EgLkcmJHoiQF) and found
two flaws that no agent had caught:

- The page told readers to "Open Multiway synteny" at windows it would not
  draw. Tonight's evidence shows that view mis-pairs copies at AMY1: lanes
  each at their own scale, and graph-node ribbons that sent 88 of 207 gene
  copies to several copies at once and 5 to the wrong family. Owner: "a
  copout and a dangerous one".
- KIR keeps its rows but loses its graph, while GSTT1 loses its rows but
  keeps its graph. Each part has its own test, so a window's shape changes
  for reasons a reader cannot see. Owner: "i am so confused by this".

The owner then said they could "scrap this entire project". I checked the
core and told them it works: the 14 December VCF nightly on ada
(`~/work/vcf-nightly/scheduled/20261214-0230/`) PASSED, with @gmod/gfa-tabix
14.2.0, 390 windows, 66,852,205 calls agreeing and 0 unexpected. The trouble
sits in the page's summary layer, not in the format or the reader.

## Waiting on the owner

1. **Ship the safe part, or hold everything.** The safe part:
   - remove the GSTT1 table, which leaves out 94 of 462 haplotypes;
   - remove every message pointing to Multiway synteny;
   - hide the header "Multiway synteny ↗" link at AMY1, LPA and KIR (it is
     live on main there today).

   I recommended shipping it. The owner has not answered.
2. **Shelve the pangenome summary page (tables, refusal rules, links) or
   keep it.** I said this is the layer to cut if anything is cut.
3. **The page's shape.** My proposal, not yet agreed:
   - every window shows a picture, the table being an extra shown only when
     it covers nearly everyone;
   - the picture is the graph where it reads, and elsewhere the on-page
     synteny view once it is built (AMY1 first);
   - until then the page says plainly that the picture isn't drawn, and
     sends no one elsewhere.

## 15 December: fix before cutting

The owner asked for fixes over cuts. jb2hubs `inversion-rows` (bc74ac87,
local, two commits on `unplaced-count` 23201f47, worktree
`.claude/worktrees/inversion-rows`) holds them. Not deployed.

- aafedaf8: inversion rows are back. GSTT1's table was withheld only because
  e4b0b7d4 dropped them; they hold against the raw VCF
  (`../todo/jb2hubs-inversion-rows-vcf-label.md`)
- bc74ac87: the 25-node limit holds only for a graph shown with no rows.
  Beside rows the worker's own limit of 100 holds, as on the live page, so
  KIR (43 nodes, nine rows) keeps its graph. A window with rows withheld has
  no Multiway synteny link, and `checkPangenomeGraphs` fails where one shows
- Every HPRC and dog example is then one of two cases: rows and graph
  (the 12 listed, HLA, KIR, MNS, FLNA, the four dog windows), or "Changes
  here are not listed." alone (AMY1, LPA, SMN, NPHP1, DEFB). SRGAP2 has no
  row and one node, as before
- What keeps the five: AMY1 folds to 144 nodes with 157 of 462 haplotypes in
  no row; LPA to 39 with 278 of 462 in none; at SMN, NPHP1 and DEFB 398, 335
  and 368 haplotypes are not read whole, under top-level records of 1.57 Mb,
  346 kb and 5.19 Mb that cross the window. AMY1 and LPA wait on the
  copy-number view; the other three are past what a window this size reads
- A naive reader preferred KIR with no graph (`../todo/jb2hubs-kir-graph-reader-dissent.md`)
  and found the row swatches reusing the marks' colours
  (`../todo/jb2hubs-row-swatch-mark-colours.md`)
- Before a deploy: the page's unit tests and
  `checkPangenomeGraphs` run against a built page, a reader walks every
  window and link, and the owner sees GSTT1 and KIR
- Pictures of both trees: `ada:~/work/gstt1-inv-20261215/shots/`; the GSTT1
  and KIR pairs are on https://claude.ai/artifact/5KsdrY3DWffC2GsMSN8m4o

### Decided on 15 December, and what is running

- The owner called the GSTT1 and KIR pictures OK and asked not to be left
  to arbitrate. KIR keeps its graph. `inversion-rows` lands once the claims
  sweep is green on it, `checkPangenomeGraphs` passes on a built page and a
  reader has walked every window and link
- The owner could not see the inversion in the graph, and wants the bandage
  graph kept for it: no switch to a tube map. The mark chosen is the bow of
  the 14 December mocks (`~/src/walks8-evidence/inversion-drawing-20261214/mock/*-bow.png`):
  in the straight layout a lit thread runs beside the stretch it reads
  backwards, with heads, tied to that stretch by a pale hourglass. It is
  built on bandage-core branch `inversion-bow` and ships after the repairs,
  as its own before and after. The lit tube map stays parked
- The sessions that held `unplaced-count` and the sweep on `unplaced-rule`
  have closed; this handoff's session holds both
- inversion-rows' gates of 15 December, at bc74ac87 then 8ecc9fdf (three
  lint fixes): 990 unit tests, typecheck and lint green in a full worktree
  on ada (`ada:~/src/jb2hubs/.claude/worktrees/inversion-rows`, logs in
  `ada:~/work/walks8-gates/agents/landing-gates/`); `checkPangenomeGraphs`
  12 of 12 HPRC in both layouts and 3 of 3 dog; a screenshot of every
  example, listed and unlisted, in
  `~/src/walks8-evidence/inversion-rows-landing-20261215/`
- The Fable go/no-go said go on two conditions: a staging deploy first
  (`pnpm deploy:staging` in `website/`, then `check-pangenome-graphs` and
  `check-pangenome-launches` against it), and HLA seen drawing there from an
  idle browser. It found the table waits for the graph on every query and is
  lost when the graph fails; an agent is changing that on `inversion-rows`
  with the sweep on `unplaced-rule`, and the error sentence "The graph could
  not be cut here." with it. By eye on staging: GSTT1, KIR, AMY1, HLA, FLNA,
  one gene with no change, chr8:205330-255330 (rows withheld, graph shown)
  and a dog example. The deploy's presync runs the claims gate from
  gfa-to-tabix main; a red from a lost fetch is rerun, never bypassed
- Next patch after the deploy: `../todo/jb2hubs-plain-window-sentence.md`
  (a gene with no change of 1 kb shows heading and links only). LPA's seven
  rows all hold in the VCF and only coverage fails (278 of 462 in no row);
  rows there beside a plain statement of that is a proposal for its own
  review
- The bow, first real renders (bandage-core `inversion-bow` a61f87df, jb2hubs
  `inversion-bow` 1159f74a, neither pushed): reads at FLNA, RHD and GSTT1 in
  the straight layout; under FMMM the run curls into a loop, a bow there is
  worse than today's heads, and the code falls back to them. Of 28 windows
  only those three could show a bow, so the agent is finding 24 more loci in
  the raw VCF genome-wide. A test reader found the lit thread still painted
  on its lane under the bow, the hourglass too flat to read, and RHD's thread
  a hairline; the agent is fixing the three. The mock-ups on artifact
  VoVvZtAGQF39gSvYLG5Y3k are replaced once the fixed renders are in

### 16 December: the repairs land, the bow is corrected

- Staging serves `inversion-rows` 3c09b7a4 (rebased) since 13:34Z. Against
  it: `checkPangenomeGraphs` 12 of 12 HPRC in both layouts and 3 of 3 dog,
  47 of 47 launches, every example looked at; HLA drew table and graph in
  12.6 s. Logs and shots: `ada:~/work/walks8-gates/agents/landing-gates/staging-*`
- jb2hubs main is 3c09b7a4, pushed and live since 14:40Z (release
  20261216T143954Z). The gate in front of the deploy swept green over 29
  windows with all 70 plants red (`prod.log` in the same folder), and the
  same example checks ran against the live site (`live-*`)
- A code review of the bow (764f52d1) found it took heads off reversals it
  drew no bow for, and drew one inversion with a variant inside as two.
  bandage-core 7eb99486: heads stay on every node read backwards except
  under a bow drawn; only a clean run gets a bow; `twoway` is gone (a blind
  reader saw no difference at any of three loci with it); `threads.minWidth`
  has no default, the page sets 3 (jb2hubs `inversion-bow` 969fe02f)
- That rule puts heads along a whole haplotype whose contig lies the other
  way (GSTT1 "37 kb replaced by 6 bp"), so the page turns a walk piece whose
  two ends both read the reference backwards before drawing it (jb2hubs
  `inversion-bow` 2830acd1, 993 unit tests; its typecheck has not run in a
  full worktree). Nothing else on six windows' rows moved
- A naive reader named the three inversions from the bow's marks. Under FMMM
  the same reader took FLNA's drawing to contradict the table, and RHD and
  GSTT1 cannot be told: the bow stays a straight-layout mark, FMMM as today
- The bow went to the owner first; that page now shows the highlight below.
  What a yes to the bow would have started: review 7eb99486 and 2830acd1, rebase
  jb2hubs `inversion-bow` onto main, release bandage-core with 7eb99486, bump
  it there (the bump also drops the key's folded-sites line), teach the claims
  sweep the bow, then staging and production
- Renders: `~/src/walks8-evidence/inversion-drawing-20261215/final/`
- The owner's answer on FMMM: heads on the inverted thread alone leave the
  other's direction implied, and equal heads on both hide which is the
  inversion. bandage-core `inversion-direction` (24b25266, a prototype on
  7eb99486) tries heads on every lit thread; pictures in
  `~/src/walks8-evidence/inversion-drawing-20261216-direction/`. Equal heads
  (A to C) can be followed but do not say which is inverted, and clutter the
  bow under stress. `layout.spread: wide` turns GSTT1's and RHD's inverted
  runs into readable loops under FMMM
- Round 3 (1aa4ba86): D, quiet heads on every lit line and loud dark ones over
  the reversed run; blind readers found every inversion at a glance. Nodes in
  a reversed run are drawn at least 100 FMMM units long, which moves no window
  without an inversion. Squashed runs (chrX:101.61, chr21:40.03, chr12:86.85)
  stay a tangle
- The owner then proposed highlights in place of loud arrows ("differently
  weighted arrows could be seen as odd"). H (5879d57d): one weight of small
  head on every lit line, a pale orange halo in the bubble halo's style over
  the reversed run, no bow. Best so far and one rule for both layouts, but:
  heads point both ways inside the halo under stress at FLNA and chrX (the
  turning links' heads lie over the nodes'), the halo overruns the run's ends
  by about 25 px, and blind readers could not say which line is inverted at
  RHD (2 of 10 sure), GSTT1 (4) and chrX (3), where D's scored 6, 7 and 3.
  Their replies: `readers/` in the evidence folder
- Finished on ada after a low-memory kill on the laptop; here as bandage-core
  branch `inversion-highlight` (1496e766, local, not pushed; suite 3431 green
  on ada). The laptop worktree's uncommitted edits are superseded by it
- H4 (a halo on the inverted line's side, small heads all along) went to the
  owner: "the arrows are frankly a little noisy and the highlight is a little
  odd. you can continue work however you think would help". Dropped
- Settled on 16 December, with the owner's ok: inversions are marked under
  stress only, and FMMM keeps the live page's drawing. With FMMM's own lengths
  kept, the step drew 6 of the 16 inversions stress draws, and one or two read
- bandage-core branch `inversion-straight` (a37a7771, local in
  `~/src/bandage-core/.claude/worktrees/inversion-step`, not pushed) is the
  whole change on 31.1.0: `threads.reversed: step` lifts the inverted thread at
  its own length, however short; `heads` stays the default, so no other host
  changes; `threads.minWidth`. It replaces `inversion-step` (the version with
  FMMM), `inversion-direction`, `inversion-highlight` and `inversion-bow`
- Suite green on ada (3,337), truth checks over eight HPRC windows in
  `src/renderer/inversionSteps.test.ts`, six planted faults all red. A code
  review's findings are in. Two blind readers named every inversion but GSTT1's,
  10 px at its true length (3 of 10 sure). Pictures and replies:
  `~/src/walks8-evidence/inversion-step-20261216/`
- The owner said go on 16 December. Ready and reviewed twice, none pushed:
  bandage-core `inversion-straight` 5453a94f (31.2.0), jb2hubs `inversion-step`
  9af35e0a (the page states `step`; least width 3 px only beside a lit inverted
  row), gfa-to-tabix `step-key` (the sweep's `graph-step` check, its plants
  stepgone, stepfalse and foldsites)
- Green: bandage-core's suite; BandageJS, ggbandage and the plugin on the packed
  core (the plugin's `docs/config.md` needs `pnpm autogen` on the bump); the
  page's checks in both layouts and on dog; the sweep over the new page
- Red, and what holds the release: bandage-core's claims gate, on three hover
  counts at GSTT1 that 31.1.0 and 31.0.1 print too
  (`../todo/fold-drops-small-inversions-from-counts.md`)
- Order after that: bandage-core pushed and tagged, jb2hubs `inversion-step`
  bumped to it with the graph-fold 4.1.1 age exclusion of `core-31-1`, then
  `step-key` landed (not before: it is red on a page without the step), staging,
  `check-pangenome-graphs` and launches, production
- Logs: `ada:~/work/walks8-gates/agents/inversion-release/`

## Branches and sessions

- jb2hubs `unplaced-count`, worktree
  `~/src/jb2hubs/.claude/worktrees/unplaced-count`, held by the session
  "Inversion row lighting in bandage-core". Head 23201f47; its state is
  under "The branch after that session closed". It judges rows and graph separately:
  - rows are refused when a tenth or more of the aligned haplotypes sit in
    no shown row;
  - the graph is refused over 25 folded nodes, when its fold is a single
    path, or when it leaves out a tenth or more of the haplotypes.

  A Fable go/no-go gave a conditional GO; its fixes are in 0d5a418a. The
  checks session has not yet read the branch's checkPangenomeGraphs diff.
  Do not deploy.
- jb2hubs main carries e4b0b7d4, an undeployed whole-window refusal. The
  monitoring session ("Pangenome monitoring takeover") holds the rice and
  fly page deploys from main until it is told the page is settled. Its
  `fly-mc` (1ef667bbcc31) and `rice-mc` (fc9fa9c931b1) branches are
  local-only. Their rows wait on each dataset's callset and the VCF names
  check.
- The claims sweep, on gfa-to-tabix main since c9f6d53, holds
  inversion-rows bc74ac87: inversion rows held as any other row, the graph
  beside rows wherever its fold is not refused, the 25-node limit only with
  rows withheld, and no Multiway synteny link there
  (`../reference/claims-sweep.md`). Its gate on ada
  (`ada:~/work/walks8-gates/agents/claims-repaired/gate.log`) swept green;
  every plant went red there but rowsnodes, whose drawing lost its fetch
  and went red on a rerun alone (`try.log` beside it). Unplanted on the
  gate windows: a graph beside the message drawing a haplotype not read
  whole (the two such windows have none), rows with no graph (no gate
  window's fold is refused beside rows) and one path alone. Dog is not
  swept; it rests on the page session's measurement and
  checkPangenomeGraphs --dataset dog.
- bandage-core 31.1.0 is released (ed9941e; graph-fold 4.1.1 under it, which
  restored HG03942#1's 75 kb join at AMY1). The page's bump to it, which
  drops the key's folded-sites line, is a separate deploy the owner
  approved; the page session shows anything else that differs first.
- The claims gate on ada had never run its --hubs pass from bandage-core's
  staging; gfa-to-tabix 3093672, 18cec17 and 2f4634f fixed it (gate-ada.sh
  stages a --hubs dir on ada as off it), and b9e5694 skips the fly sweep,
  saying so, where the staged page has no fly walk file (until fly-mc
  lands).

## The branch after that session closed

Added by the session holding `unplaced-count`, later the same night.

- `unplaced-count` is at 23201f47, unpushed: 0d5a418a holds the go/no-go
  fixes, 23201f47 removes every sentence pointing to another view. Notes are
  "The graph is not drawn here." (rows listed, graph not shown), "Changes
  here are not listed. The graph shows the paths haplotypes take here." and
  "Changes here are not listed."
- The go/no-go fixes: a window with nothing aligned is not judged, as on
  main; a single path is tested as no node end with more than one link; the
  leaves-out share counts the haplotypes on the drawing's threads, and where
  the request already falls short (SMN, NPHP1, DEFB) no drawing is requested;
  `checkPangenomeGraphs` folds as the page folds
- Measured: no HPRC window changes from ae514e00, and no dog window changes
  case from main (fgf4-cfa18, fgf4-cfa12, amy2b, rspo2: rows and graph).
  None of the dog, fly or rice walk files holds its reference as a sample
- The header "Multiway synteny ↗" link, untouched on the branch and waiting
  on the owner: on main it shows wherever a row with a haplotype exists, so
  it is live at the refused AMY1, LPA, KIR and GSTT1, and absent at SMN, DEFB
  and NPHP1. It opens a JBrowse view with one haplotype per table row (7 at
  LPA, 9 at KIR). On the branch a refused window's link opens the first 10
  read-whole haplotypes by name, and so also appears at NPHP1, which is
  unwanted and should go whichever way the owner rules
- Faults to file in jb2hubs: a row click that pushes the graph past 25 nodes
  makes the graph disappear and rows stop being buttons (on main the same
  click turns the whole window "too complex"); rows wait on a drawing that
  times out (on main); a graph shown without rows has abridged placeholders
  whose explanation is hidden (new on the branch)
- bandage-core 31.1.0 is released (tag ed9941e, published). Its jb2hubs bump
  is jb2hubs `core-31-1` 689536d0, unpushed, not staged: only bandage-core
  and graph-fold (4.1.1) move. Over 80 HPRC and dog figures the folded-sites
  line leaves every key; in 22 the graph draws about 7.6% larger in the freed
  space; in 3 (GSTM1 and FCGR stress, PGA fmmm second row clicked) the SVG
  orders lanes differently with no visible change, from the drawing's
  extra height alone (graph-fold 4.1.1 changes no HPRC or dog figure; see
  `../todo/bandage-core-lane-grouping-by-height.md`). The larger graph goes
  to the owner as one pair before it ships; the deploy's claims gate runs on it. Pictures in the
  page session's scratchpad `inv/core311/`
- The checks session has the branch head and holds its sweep

## Settled tonight

- Never blank a showcase window to remove an overclaim that lived only in
  the rows. Rows, names and counts go wherever they can't be held; the graph
  is kept where it reads. A Fable arbitration upheld this with fixes: draw
  the graph unlit, no row text, leave out haplotypes not read whole, and the
  25-node limit.
- At AMY1 the graph's shape is the wrong tool (tandem copies collapse into
  loops). The target is the amylase papers' figure (Yilmaz 2024 Science
  Fig. 1B; Bolognini 2024 Nature Fig. 2c; PDFs in `~/Documents/amylase*.pdf`,
  Bolognini's supplement in `ada:~/work/amylase-supp/`).
- AMY1 view plan, evidence, gates and ribbon rule:
  `../todo/amy1-copy-number-view.md`. Background:
  `../todo/unlisted-copy-number-pages-and-walk-row-removal.md`. Evidence in
  `~/src/walks8-evidence/amy1-copy-number-20261214/`; mocks on
  https://claude.ai/artifact/GT4PgJNDZU2vLqvFSaqUfg.
  - Genes by aligning GRCh38 gene bodies match Bolognini S3 for 74 of 81
    haplotypes; CAT matched 47 of 90.
  - Ribbons come from minimap2 alignments of adjacent rows, collinear chain
    first; the opposite-direction ribbons are real inversions.
  - Ribbons stay on: the owner's minimum for individual walks.
  - The owner gave the build a go ("go for it"). It starts only after the
    page question is settled.

## Process failure to avoid

The before/after reached the owner with no naive-reader walk of the whole
page. The synteny pointer was this session's own spec, written before the
evidence showed the view was bad. Memory `subagents-guide-before-owner` now
records this. Before any owner-facing page, a reader walks every window and
every link destination.

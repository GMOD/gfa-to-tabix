---
name: jb2hubs-complex-windows-1214
description: Live state on the night of 14 December of the jb2hubs pangenome page's complex windows (GSTT1, KIR, AMY1, LPA, fly forked, rice Pup1). Every deploy is held, and three calls wait on the owner. The AMY1 on-page copy-number view is planned with its evidence filed. Read before touching unplaced-count or the AMY1 build.
---

# jb2hubs complex windows, 14 December

## State: everything held

Nothing from tonight is deployed. The owner looked at the refused-window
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
- Before a deploy: the sweep on `unplaced-rule` re-anchors GSTT1 (rows
  shown) and KIR (graph shown, a gate window), the page's unit tests and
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
  have closed; this handoff's session holds both. Two agents of it are
  working: one re-anchors the sweep on `unplaced-rule` to bc74ac87, one
  builds bandage-core branch `inversion-bow` with pictures in
  `~/src/walks8-evidence/inversion-drawing-20261215/`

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
- The checks session ("HPRC browser checks and GSTT1 relaxation") holds
  the claims sweep for these windows uncommitted on gfa-to-tabix branch
  `unplaced-rule` (worktree `.claude/worktrees/unplaced-rule`, rebased on
  origin/main, lands as a fast-forward). It holds, from its own reading:
  - rows refused at a tenth or more of the compared, aligned haplotypes in
    no shown row; no judgement where none are aligned;
  - the graph withheld over 25 nodes, where the fold refuses, and, where
    rows are refused, where no node end has two links (or a self-link) or
    the fold holds under nine tenths of the aligned haplotypes;
  - each note holds only its case's sentences, and any Multiway synteny
    pointer or the old "too complex" sentence goes red;
  - with rows refused: no row words, counts, lit rows or thread caption,
    only read-whole haplotypes drawn, picks by name order; the key's
    folded-sites line let through by name until the page is on
    bandage-core 31.1.0 (`../todo/claims-sweep-fold-line-removed.md`).

  16 plants are set against 0d5a418a's code (re-check at 23201f47), not yet run. Its last full
  gate (e8003a39) was green with every plant red; ae514e00's plant phase
  stopped at a moved anchor. Unplantable on the gate windows: "one path"
  alone, a refusal other than node count, plain-row swatches. Once the page
  settles: re-anchor plants, one detached gate on ada, commit if green, then
  the page may deploy. Dog is not swept; it rests on the page session's
  measurement and checkPangenomeGraphs --dataset dog.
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

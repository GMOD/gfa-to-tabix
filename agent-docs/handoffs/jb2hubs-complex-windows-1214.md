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

## Branches and sessions

- jb2hubs `unplaced-count`, worktree
  `~/src/jb2hubs/.claude/worktrees/unplaced-count`, held by the session
  "Inversion row lighting in bandage-core". Head ae514e00 plus the
  pointer removal in progress. It judges rows and graph separately:
  - rows are refused when a tenth or more of the aligned haplotypes sit in
    no shown row;
  - the graph is refused over 25 folded nodes, when its fold is a single
    path, or when it leaves out a tenth or more of the haplotypes.

  A Fable go/no-go gave a conditional GO, with fixes in progress: dog
  unmeasured, nothing-aligned windows, the single-path test, the leaves-out
  count. Do not deploy.
- jb2hubs main carries e4b0b7d4, an undeployed whole-window refusal. The
  monitoring session ("Pangenome monitoring takeover") holds the rice and
  fly page deploys from main until it is told the page is settled. Its
  `fly-mc` (1ef667bbcc31) and `rice-mc` (fc9fa9c931b1) branches are
  local-only. Their rows wait on each dataset's callset and the VCF names
  check.
- The checks session ("HPRC browser checks and GSTT1 relaxation") is holding
  its sweep for the three window states until the rule is final.
- bandage-core 31.1.0, which drops the key's folded-sites count line: its
  fifth gate run was green into the hubs pass. Its jb2hubs bump is a
  separate deploy, which the owner approved earlier.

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

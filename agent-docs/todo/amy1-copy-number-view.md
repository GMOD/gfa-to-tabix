---
name: amy1-copy-number-view
description: Build the amylase showcase as one row per haplotype with genes placed by alignment, for AMY1 only. Evidence of 14 December is in: genes by alignment match Bolognini et al. 2024 Table S3 for 74 of 81 shared haplotypes, where the hosted CAT gene files matched 47 of 90. The 17 split walks are settled (16 December: own runs trimmed by the read plus Minigraph-Cactus clips, rows drawn from whole contig stretches with N runs as gaps); the gene-copy script is on jb2hubs main; the owner approved the ribbon picture's approach on 17 December and left rib5, rc.2 and the squeezed tags to the display session, which said yes. Gates 1 to 5 and 7 have passed, and the Fable go/no-go on amy1-page e7ab6fa was GO after named fixes to the launch steps (gate 6 below). It waits on the owner, then go-live.
metadata:
  repo: jb2hubs, jbrowse-components, gfa-to-tabix
---

# The AMY1 copy-number view

The target picture is in
`unlisted-copy-number-pages-and-walk-row-removal.md` ("Target picture"):
Yilmaz et al. 2024 Science Fig. 1B and Bolognini et al. 2024 Nature Fig. 2c.
Evidence, mocks and scripts: `~/src/walks8-evidence/amy1-copy-number-20261214/`
(`amy1spike/amy1-aligned-MOCK.png` is the picture shown to the owner;
artifact GT4PgJNDZU2vLqvFSaqUfg) and, on ada,
`~/work/walks8-gates/agents/complex-shots/spike/` (`align/align.py`,
`probes/`, the Bolognini supplement in `~/work/amylase-supp/`).

## What is true

- The page's graph cannot draw this window: 144 nodes after folding against
  a drawing limit of 100, and unreadable drawn past it, in either layout
- Window `chr1:103,550,001-103,800,000` holds every change of 1 kb or more
  (between 103,611,082 and 103,798,541) and starts in single-copy RNPC3
  ahead of AMY2B; the page's `amy1` window cuts AMY2B off
- The hosted CAT gene files cannot carry gene families or counts here: they
  hold no model at extra AMY2B copies (7 haplotypes), split one AMY1 copy
  into two models of about 974 and 1,806 bp with a 5.75 kb gap (21 pairs),
  and name a full-length AMY2A-like copy AMYP1 (18 haplotypes)
- Genes by alignment, with the rule fixed before any haplotype was read: a
  GRCh38 gene body is a copy where its alignments on one strand, gaps under
  3 kb, cover at least 95% of it at 97% identity or more; where AMYP1's body
  is called, the copy is AMY2A if AMY2A's whole body including its 5' 2.1 kb
  is also called there, otherwise AMYP1; other overlapping calls go to the
  higher identity. On GRCh38 itself it gives 1 AMY2B, 1 AMY2A, 3 AMY1,
  1 AMYP1
- Against Bolognini Table S3 (copy counts per haplotype; its AMY2Ap read as
  AMYP1, an assumption): 74 of 81 shared haplotypes match. The 7 misses:
  HG005.2 and HG02055.2 (an extra contig overlapping on GRCh38 doubles
  copies), HG01243.1 and HG02071.1 (a stretch the walk leaves out),
  HG00733.1 and HG02109.2 (different assembly versions), HG02723.2
  (unexplained). Gene order was not compared
- Every Table S3 row is another assembly of its haplotype than the one the
  walks carry: HPRC release 1 accessions (`JAH…01…`) or the paper's own
  Verkko and `AV_` assemblies, never the release 2 contigs of HPRC v2.1. So
  the comparison checks counts across assemblies of one haplotype, and a
  miss may be a real difference between them
- The paper's `AV_` rows are its own Verkko reassemblies of HG00673,
  HG01106, HG01361, HG01175, HG02148 and HG02257. For HG01175.1, HG02148.2
  and HG02257.2 the paper has GRCh38's length and 3 AMY1; HPRC v2.1 has 311
  to 478 kb more and 11, 8 and 11. HPRC release 2's HMM-Flagger labels those
  stretches `Hap` throughout. Two outside sources disagree
- Of 462 walks: 438 are one piece of one contig; 17 are several pieces of
  one contig, leaving out 11 to 287 kb (9 of them about 49.05 kb each); 7
  span more than one contig, five overlapping on GRCh38. HMM-Flagger labels
  the extra contigs of HG02922.1 `Err`, NA19909.1 `Dup` and `Err`, and
  HG02055.2 partly `Dup`
- HG002's contigs are named `chr1` with no accession, so its sequence was
  not fetched
- The walk tables already give each walk's contig, its contig span and its
  reference steps. No walk-file or index format change is needed

## Gates, in order

- The gene-copy script, done 17 December on jb2hubs main (40d1286 to
  be826bb): `website/src/pangenome/build/generatePangenomeAmy1Copies.ts`,
  rules in `pangenomeAmy1Copies.ts`, data and expectations in
  `website/pangenome-config/amy1/`. Two Fable reviews; the first sent it
  back, the second passed the fixes. What it settled:
  - 462 haplotypes, HG002 included (sequence by range from HPRC's
    bgzipped assemblies, not NCBI); every copy of the spike's comes back
  - An AMYP1 call stands only where the 2,127 bp of AMY2A's 5' part could
    be seen; HG02055#2's last copy, an AMY2A cut by its contig's end, is
    withheld. Copies cut by an end or a run of N carry `cut` in the BED
    (HG02071#1 and HG04199#1, one AMY1 each)
  - Seven haplotypes span several contigs (HG005#2, HG01784#1, HG01975#2,
    HG02055#2, HG02922#1, HG03942#1, NA19909#1), several overlapping each
    other: they get no total anywhere, each contig drawn on its own
  - Table S3: 75 of 79 compared rows match; S3's own release 1 intervals
    give S3's counts for HG00733#1, HG02109#2 and HG02723#2
  - The standing check is a committed snapshot of every stretch and copy;
    S3 is a validation report with its own expectation. A homology guard
    fails the build where a stretch holds over 1 kb not aligning to the
    locus; a foreign repeat of 1.5 to 3 kb can pass it (none is near on
    this data, at most 23 bases unaligned)
- The 17 split walks, settled 16 December (evidence and scripts in
  `split-walks-20261216/` of the evidence folder; one Opus review, whose
  catch of the N runs is below):
  - Each left-out stretch is two things. First, the walk's own run after
    its last GRCh38 step, which a contained `getGraphForRange` keeps only
    as far as its `context` (0 in the spike's read, 1,000 bp on the page):
    the file holds it, and with context 1,000,000 it comes back. Second, a
    stretch Minigraph-Cactus clipped from the graph: all 18 gaps left at
    that context are exactly intervals of HPRC's per-sample clip BEDs
    (`hprc-v2.1-mc-grch38.missing.tar.gz`), and the GBZ's path fragments
    break at the same places
  - The repeated 49.05 kb is about 29.9 kb of own run holding a
    reverse-strand AMY1 and a 19.16 kb clip holding a reverse-strand AMYP1.
    Not an extra AMY2B segment
  - 13 clips are plain sequence. 5 hold assembly gaps of N: HG04199.1
    (248 of 249 kb), HG02071.1 (102 of 127 kb), NA20809.1 (all 16 kb),
    HG01243.2 and NA19043.1 (100 bp each). HMM-Flagger labels them all
    `Hap`, so it does not catch these
  - So rows are drawn from each contig's own sequence from its first piece
    to its last, not from the walk's pieces, and genes are called over
    that whole stretch; a run of N is a plain gap in the row's line, with
    no copies called in it. The page's cut is not changed: the graph view
    refuses this window, and the trim to `context` is documented reader
    behaviour
  - Over the whole stretch Table S3 matches 75 of 81, against 74 over the
    walked pieces; the one row that changes, HG01243.1, compares two
    assemblies, so S3 does not choose between the rules. The rule follows
    from what is drawn. HG02071.1 stays a miss (4 AMY1 against the paper's
    Verkko 5; its clip holds 102 kb of N)
- Ribbons stay. The owner's minimum for showing individual walks is a true
  multi-way synteny display: alignment ribbons between adjacent rows and each
  row's own gene models. A ribbonless view is the walk-rows picture they have
  rejected, and the first mock of 14 December, drawn without ribbons, is
  evidence for the genes only
- Ribbons are built (jb2hubs branch amy1-page on ada,
  ~/work/walks8-gates/agents/amy1-copies/jb2hubs, not pushed; output in
  `rib5/` beside it, PAF sha256 474feb5a…7435, also in `host/`). The rule is
  "main chain, then fill": per row pair, minimap2 asm5 alignments with
  secondaries, each chain gap searched again at `-p 0.1` until the chain
  stops changing, the best colinear chain, then other pieces only where a
  stretch of either row is still uncovered, at 2 kb and 95% or more. One PAF
  for all 91 row pairs. History: rib3's strict rule hid 2,806 kb that
  aligns; a one-to-one net hid a 47 kb match; rib4 (the prototype the owner
  first approved, "looks pretty good to me", 17 December) drew long blue
  bands over forward in-place matches on four adjacent pairs, because
  minimap2's `-p 0.5` never listed them (Fable review `fable-rib4/`). rib5
  redraws those four; the owner left the call to the display session, which said yes (17 December). What holds:
  - Rows: GRCh38 and one haplotype for each gene arrangement held by 5 or
    more single-contig haplotypes with no N run, outside the six samples
    Bolognini reassembled (13 rows for about 400 haplotypes), ordered by
    the shortest path of gene-string edits from GRCh38. No counts printed
  - Checks, each failed by a planted break and by rib4: every ribbon is an
    alignment at 95% over 2 kb; no white stretch of 2 kb has a 95% match;
    a blastn chain-gap check over all 91 pairs (four 2,161 bp pieces at
    95.24% allowed by name, minimap2 trims them under 2 kb); "forward in
    place under blue", measured by each pair's blastn forward chain, fails
    at 40% with no exemption (rib5's highest is 33.4%, rib4's faults 48% and
    up; a gap, not a proof, so every blue ribbon at 25% or more is printed
    and one not in the reviewed record needs a person after a data change);
    planted flips gated by a named list of 11, each with why it lost
  - Reviews: Fable on rib5 ("ship it", no false band on adjacent pairs;
    HG02922#2 to HG01969#1's 76 kb blue is an inverted middle between
    inverted repeats) and on 23 non-adjacent blue ribbons (all an extra
    unit with no in-place partner). The 24 are recorded in jb2hubs
    `PANGENOME_PAGES.md`
- Gates run on ada against local files (no upload): gate 1, an AMY1 case in
  `checkPangenomeLaunches.mjs` read from the committed snapshot, fails on a
  moved span, a missing BED, a missing PAF and a PAF short by one line;
  gate 2, the other 12 examples on jbrowse-components a770be2d69, change
  only by the removed "squeezed" header tag (settled 17 December: the owner left it to the display session, which said yes); gate 4, the
  page driven in a browser for AMY1 and C4 (zoom, pan, drag, both links,
  400 px, 404s). Found: a BED 404 shows "Failed to load" on the row without
  naming the file, and labels crowd at 400 px (display side). Rows are taller
  (rowHeight 50, about 50.6 px apart; amy1-page acc4532). The "Multiway synteny"
  link uses hosted jb2/main: after the display release deploys, recheck
  that it applies `rows.spans` (reference header 250Kbp, each row at its
  true length), not only that 13 rows load, since an older build loads the
  same rows at the wrong scale. Known limit: at 400 px wide the row labels
  crowd (C4's cut short, AMY1's over their rows)
- Known limits:
  - A ribbon says a stretch aligns, not which copy is which. Near-identical
    units cannot be told apart from two sequences; the caption says so and
    sends readers to the genes
  - Ties between near-equal chains are settled by which row is upper: with
    rows swapped, 44 of 91 pairs draw differently, 5 of them adjacent
    (HG02145#1 to HG00438#1 and HG00438#1 to NA19036#2 visibly), and one
    adjacent pair moves under a 0.1% length jitter
  - Blue means the stretches align in opposite directions, not that a row
    holds an inversion: copies within a row face both ways. The caption
    says so, and that no blue does not rule one out
  - Gate 4 covers first draw and simple interaction on the shipping
    display; at least one ordinary example rides with AMY1 in every rerun
- Display: `rows.spans` in jbrowse-components (another session, branch
  multiway-row-spans): each lane drawn at GRCh38's scale over its own
  contig stretch, no holes, no change labels. The page opens about 450 kb
  wide from chr1:103,550,001; only the AMY1 example gets the fold, and a
  typed AMY1A or another window keeps the old rules in this version
- The owner, on seeing the before/after (17 December): "its important to
  deliver features like this reliably". Release gates, in addition to the
  next item (page side here, display and go/no-go with the display
  session):
  1. An AMY1 case in `check-pangenome-launches` that fails when the view is
     broken: rows in rows.tsv order, the reference span, gene tracks
     loaded, the adjacent ribbons the PAF holds (counts read from the data,
     not typed), no notice on the track; proven by breaking a span,
     dropping a BED and dropping the PAF in turn
  2. The lanes page on the display version that ships, with
     `@jbrowse/plugin-comparative-adapters` loaded, and every other
     pangenome example rechecked on that version
  3. A test upload, after the yes on rib5, that overwrites nothing
     live. Never `upload.sh` or `run.sh`: their last loop writes every
     config to `s3://jbrowse.org/pangenome/<name>/config.json` and
     invalidates `/pangenome/*`. Instead: the AMY1 data files only (the
     PAF, 14 BEDs and their `.tbi`), each checked absent first; the
     branch's config as `hprc-grch38/config-amy1-test.json`, also checked
     absent, so its relative paths resolve; the live `config.json`'s
     sha256 recorded before and after, and equal. Gates 1 and 4 then run
     with the local page pointed at the test config: range requests and
     CORS work
  4. The real page driven in a browser: zoom, pan, dragging a row to new
     neighbours, both JBrowse links, a narrow screen, and a failed file
     load saying so rather than showing an empty fold; AMY1 and at least
     one ordinary example
  5. The page strings in the claims sweep's `templates.tsv`, sweep green
     (the display session's branch amy1-own-lanes in gfa-to-tabix)
  6. Go-live and rollback, in this order (rewritten after the Fable
     go/no-go on e7ab6fa):
     - **Done, 17 December.** Config live 2026-12-17T19:03Z (sha256
       fec34ba7…); the owner waived the 24 h wait, so jb2hubs main 8698f5e
       was deployed the same day as release 20261217T204401Z, after the
       claims gate. On the live site all 39 launches pass, AMY1's lanes and
       its Multiway link among them, and AMY1 and the 12 examples draw.
       Rollback target: 20261217T005147Z. Logs and shots:
       ada:~/work/walks8-gates/agents/amy1-copies/golive/. The steps below
       are kept for a rollback
     - Nobody runs `run.sh` from the config publish to the end of launch:
       it deploys main whenever website/ differs from its stamp or
       `.deploy-pending` exists, and that marker is present in
       ada:~/src/jb2hubs. amy1-page goes onto jb2hubs main at deploy time,
       not before
     - Record the live release (`ssh myserver readlink /var/www/html`) and
       save the live `hprc-grch38/config.json` (bytes and sha256)
     - Publish the config: a deliberate write of that one file plus the
       invalidation; confirm the served sha256. Commit
       `website/pangenome-config/.hprc-grch38-uploaded.json` matching the
       published bytes, so a later `upload.sh` neither re-sends it nor
       misses a later change. The old page reads the new config without
       fault (tested before publishing, live page and jb2/main)
     - Wait 24 hours. config.json is served with no Cache-Control, so a
       browser may reuse a copy for about a tenth of the file's age (12
       hours or more now); the new page with an old config throws in
       `lanesConfig` ("has no MultiWaySyntenyDisplay on a track
       hprc_amy1_ribbons")
     - Deploy from ada:~/src/jb2hubs at the release commit: `pnpm install`,
       re-record the live release id, then `cd website && pnpm run deploy`
       (`predeploy` builds; `deploy` runs `pnpm sync`, whose `presync` runs
       `scripts/claimsGate.sh` before `deploy.sh`: the log must show the
       gate before deploy.sh starts, else stop). Never bare `deploy.sh`,
       which ships whatever is in dist/ without the gate. Leave the checkout's untracked
       `.claude/`, `website/src/ensemblMouseStrains.json` and
       `website/src/mouseStrains.json` (not ours), and find out first
       whether the two JSON files change the build
     - Rollback, page first: check that the second-newest release under
       `/var/www/releases/production` is the recorded id (another session
       may have deployed); `cd website && pnpm rollback`; confirm
       `readlink /var/www/html` prints the recorded id and the served
       `pangenome-lanes/index.html` sha256 equals that release's; revert
       the merge on jb2hubs main so `run.sh` does not redeploy it. Only
       then restore the saved `config.json`, and only if it needs it: the
       old page works with the new config. Never deploy again before
       rolling back, since the prune would delete the target. The AMY1
       data files stay: harmless while unnamed, never deleted while a
       config names them
  7. Gates 1, 4 and 6 rerun on the real `pnpm generate-lanes-page` build
     once amy1-page pins the display release (5.0.0-rc.2 or later): every
     run so far used a page built from jbrowse-components cd0057d2ad, and
     beta.25 lacks `rows.spans` and the comparative-adapters registration.
     With it, a `check-pangenome-launches` step that opens the AMY1 page's
     own "Multiway synteny" link, read from the page and not rebuilt, and
     asserts the reference header reads 250Kbp, each row is drawn at a
     length proportional to its span, and no change labels show; proven by
     removing `rows.spans` from the link. The link opens hosted jb2/main,
     which jbrowse-components' push.yml redeploys on every push to main, so
     an unrelated push can change it: the step runs on a schedule, in
     jb2hubs' `config-canary.yml` (every 6 hours), whose failure opens or
     updates its one rolling GitHub issue labelled `config-canary` in
     jb2hubs, seen by whoever watches that repo
- Gate 7 passed on 17 December on amy1-page e7ab6fa (not pushed): the
  lanes page bundles @jbrowse 5.0.0-rc.2; the root `@jbrowse/cli` stays at
  rc.1 with its subtree as on main, so no text-index stamp goes stale (the
  CLI bump waits as jb2hubs todo `cli-to-rc2-after-v4-check`). Rows set to
  50 sit about 50.6 px apart (the layout shares the height as
  (H − 17)/(rows − ½)), and PANGENOME_PAGES.md says so. The Multiway-link
  check prints `skip` and exits 0 while production has no AMY1 fold; once
  the fold is live, a missing link fails. The 12 other examples on the npm
  build match a770be2d69 pixel for pixel apart from the squeezed tags and
  gene labels shifting by under 1 px
- Fable go/no-go on e7ab6fa (17 December): GO after named fixes, all in
  gate 6 above. It aligned the 13 adjacent pairs with nucmer and confirmed
  all 67 ribbons in their direction, and a separate minimap2 search matched
  gene number, place and strand in all 14 rows
- Left before go-live: the owner hears the go/no-go and answers, then gate
  6 in its order. Done: the claims sweep's `templates.tsv` holds the page
  strings (gate 5), the lanes page loads
  `@jbrowse/plugin-comparative-adapters`, the display shipped in
  5.0.0-rc.2 and the page pins it, and the AMY1 data files are uploaded
  under new names (gate 3). Typing AMY1 opening this view instead of
  AMY1A's window (jb2hubs 66ae2d7) goes live with the rest

## Not part of this

- LPA: KIV-2 needs a rule of its own, not gene bodies
- The papers' coloured repeat segments and structure classes
- Bands that mark repeat copies as unpaired: the owner ruled those out on 6
  December
- A left-out stretch is drawn as a plain gap in the row's line with no
  length claimed; the owner dislikes `//` break marks

---
name: walk-file-overview-tier
description: Walk files have no zoomed-out level, so megabase views are refused or slow. A December prototype and a drafted `events` unit (3.5 MB for the whole GRCh38 file) were not taken on 2026-12-18. ADR 0011's trigger is not met, and a reader can compute the same events from the existing rows in a median 1.7 s per 5 Mb. That covers 1–10 Mb windows only. Whole-chromosome views were reopened the same day at the user's request.
metadata:
  repo: gfa-to-tabix, gfa-tabix-js
---

# An overview tier for walk files

The few-haplotype half of this landed as the lines in an events file,
[ADR 0027](../../../docs/adr/0027-lines-in-the-events-file.md).

Few-haplotype views at 1–10 Mb reach 26,000–440,000 nodes
(`docs/node-cap-study.md`), so readers refuse them; the index has a coarse
tier and bubbles, and the walk file has none. Readers ignore unit
kinds they do not know, so a tier could be added later without breaking
format 8 files.

- Prototype one on a branch: what it holds (for example folded bubbles and
  per-haplotype runs at a coarser tile), its size, and how a reader would
  draw from it at 1, 3 and 10 Mb. Measure it on chr22.
- Write it up with a Fable read. Adding a unit kind to `walks-format.md` is
  a format change: ADR 0011 and three reviews.
- Waits on a call because the bubble layer
  (`complete-adjacency-for-a-bubble-layer.md`) and the browser node cap
  (`browser-node-cap.md`) bear on what an overview should show.
- `../waiting-on-someone-else/lanes-coarse-table.md` and
  `../waiting-on-a-number/walk-files-in-place-of-the-index.md` wait on it.

## The events prototype, 17 and 18 December

Measured on ada from the hosted HPRC v2.1 MC GRCh38 walk file, all 464
haplotypes, chr1, 6, 8, 17 and 22. Scripts, results and pictures are in
`ada:~/work/speed-overview-1217/`, `~/work/speed-render-1217/` and
`~/work/speed-merge-1218/`; the page-load profile that prompted it is in
`~/work/speed-profile-1217/`. Results page:
https://claude.ai/artifact/9ihTavvnhsW3FD6gKYgGs5

- **Why a level and not a faster encoding:** on the locus pages gunzip takes
  3–41 ms and text parsing 2–82 ms per window; the wait is the reader's cut
  and the load and fold after it, which grow with haplotypes (MHC class II:
  0.4 s, 0.9 s and 7.9 s keeping 8, 40 and all). At MHC the page loads
  196,626 nodes and folds them to 6. A level helps only by removing that work
- **The level:** the reference cut at attach points, plus each place a
  haplotype leaves the reference and rejoins it (leave, rejoin, own bp, the
  strand at each end) where the larger of own bp and skipped reference is at
  least T, with a haplotype count. Same ends and strands and own bp within
  1% merge. It needs only the walk file: 11–33 s to decode a chromosome
- **Size:** at T = 10 kb a 5 Mb window is a median 73 drawn items and 165
  bytes gzip'd, worst 1,436 items; at 1 kb, 467 and worst 6,997; under
  10,000 in all 100 windows at both. Today the 8-haplotype cut of 5 Mb is a
  median 163,789 nodes and the all-haplotype cut is refused in 94 of 100
- **Against the raw vg deconstruct VCF:** 0 of 5,865 alleles of 10 kb or
  more lost; 136 of 37,110 at 1 kb; 378 of 118,110 at 50 bp. The decoder
  matches @gmod/gfa-tabix 14.2.1's departures on 8,483 records in 20
  windows. All 12 inversions tested are held as strand-switching events,
  the ten small ones with the VCF's allele counts
- **The two other candidates:** `vg snarls` bubble popping gives like counts
  but needs the whole GFA and 7–10 GB per chromosome, left 4–14% of snarls
  unplaced on GRCh38, and at chr1:144–149 Mb draws 126 routes of 5.7 Mb. A
  node-length filter keeps nothing at 10 kb: no node of this graph is over
  1,024 bp
- **Pictures:** MHC and ordinary windows read well. 8p23.1, 17q21.31,
  22q11.2 and chr1:144–149 Mb were hairballs: one inversion became 102
  events because its breakpoints sit in repeats. Merging within a breakpoint
  tolerance, pairing an inversion's two switches, drawing events that leave
  the window as stubs and hiding items under 5 haplotypes brought 8p23.1
  from 511 nodes to 82 and 17q21.31 from 112 to 22

## What the prototype leaves open

- Nothing in the picture says a stretch is walked in reverse, and no VCF
  record checks the reversal at 8p23.1 or 17q21.31
- Knots of 33–46 common items remain in the segmental duplications at
  8p23.1 and 22q11.2
- Hiding items under k haplotypes hides rare large variants; k is a reader
  setting, never a file rule
- Merging same-ends events of any own length draws the median length and
  misdraws 23 VCF alleles at 22q11.2 at T = 1 kb; a stub is drawn at a
  fixed length on an axis that otherwise means bp
- The prototype's counts on reference-to-reference links are estimates,
  and a haplotype that makes the same departure twice counts once
- Which haplotypes take each event (not only how many) is not held; the
  locus pages' rows would need it before this level could stand in for
  the cut and fold at dense loci
- AMY1's copy number is not made readable by merging
- No unit kind, row or pyramid of thresholds is specified. Adding one is a
  format change: ADR 0011 and three fresh reviews

## Ruling, 18 December: no format change

- **Not taken.** ADR 0011 needs an issues-log entry from a user or a
  consumer on a hosted file at 1–10 Mb. There is none. The nearest,
  2026-11-25 (HLA class II on jb2hubs), ruled that the cost is in how a
  reader builds a cut
- **Shipping unchanged is close.** A reader that computes events from
  `route`, `walk` and `departure` rows without expanding steps takes, for
  a 5 Mb window, a median 1.7 s, p90 5.4 s and worst 18.7 s, with MHC at
  33 s (Python, one process, local disk; JavaScript and HTTP not
  measured). It fetches a median 2.0 MB
- **What a unit would have cost and held:** rows
  `leavePos leaveStrand rejoinPos rejoinStrand ownBp haps`, in classes of
  1, 10 and 100 kb, with `haps` listing haplotype indices (`i*k` for a
  haplotype that takes the event k times). That is 3,516,019 bytes gzip'd
  for the whole file, against 1,793,239 for counts alone. Counts alone are
  not enough, because counts of overlapping events don't add
- **Reversal needs path order.** Strand switches alternate along every
  path: no exception in 74,905 traversals on 11,655 paths. Pairing
  switches by rank from haplotype lists recovers the reversed stretches in
  only 5,719 of 10,114 haplotype-sequences, so a reader computing events
  from walk rows, which have path order, can mark reversal and a file of
  events cannot
- **Draft, scripts and results:** `ada:~/work/spec-draft-1218/`
  (`DRAFT-NOT-ACCEPTED.md`, `results/levels.json`, `results/wintime.jsonl`,
  `results/reversal.json`)
- **Next is reader work, with no format change, for 1–10 Mb only:**
  `../../todo/reader-side-events-for-wide-views.md`

## Reopened, 18 December: whole-chromosome views

- **The ruling above does not cover whole chromosomes.** A reader that
  computes events must read the whole sequence's tiles and departures.
  Decoding chr1 from local disk took 15.2 s wall and 110 s CPU (chr17:
  6.6 s and 44 s; `spec-draft-1218/logs/events2.log`), before any
  transfer. A precomputed level per sequence would cost a median 13.4 KB
  per chromosome at 100 kb and over (37.9 KB for chr1)
- **The user asked for chromosome-scale overviews,** relayed through
  another session. That is a user trigger under ADR 0011 once it is
  logged
- **First, check readability.** Draw chr1 and chr17 whole from the events
  (`ada:~/work/chrom-render-1218/`). Only if the picture is readable:
  log the request, reopen the draft as a pyramid of thresholds, weigh a
  side file against a unit kind, and run three fresh Fable reviews
  against shipping unchanged

## Three reviews of draft v2, 18 December: no ADR yet

Draft: `ada:~/work/spec-draft-1218/draft-v2.txt`. Reviews' scripts and
outputs: `ada:~/work/review-need-1218/`, `review-route-1218/`,
`review-spec-1218/`.

- **Ruling: no format text yet.** The need for whole-chromosome views
  stands (chr1: 146.9 MB in 13,785 units today; a departures-only shortcut
  misses 906 of its 3,955 events of 100 kb or more and has no coverage).
  But no picture has been drawn from the proposed bytes, and nothing
  checks them. The next step is to build the rows as an unspecified file
  beside the walk file and draw from it
- **Shape, from the route review:** a side file, never a unit kind, since
  hosted names keep their bytes. One unit per sequence with `cover` rows
  and every event of 1 kb or more. No pyramid: chr1's flat unit is
  323,458 bytes gzip'd and parses in 18 ms in Node, and the whole file is
  3.44 MB against the pyramid's 5.68 MB. Pair it by a hash of the walk
  directory's bytes as served
- **Four ways the draft would draw falsely, from the spec review:**
  - `ownBp` includes `missingBp`: 2,338 events reach 100 kb only through
    missing bases, such as a 36 Mb "insertion" at chr9 41.2 Mb that is an
    assembly gap. Hold `missingBp` and draw it as a gap
  - "cover less event haplotypes" is not an upper bound: in 10,077
    haplotype-event pairs the haplotype steps the reference inside its own
    `+ +` event. Say only that `cover` is a bound
  - size must remove holes, as departures do; no hosted file has a hole,
    so this is untested
  - "every event of 1 kb or more has a row" fails for strand switches,
    which the draft sized by breakpoint distance (87 dropped). Keep every
    switch
- **Before a proposal returns:** a picture of chr1 and chr17 from those
  bytes with `cover` applied (the 1q12 stretch drawn as absent, no paired
  reversals) that passes the naive-reader and critic reviews; a writer and
  a checker that fails on a broken file; JavaScript timing over HTTP; one
  file with holes; and a ruling on `revisited:i:0` only, which leaves out
  pggb

## The side-file prototype and its pictures, 18 December

- **Built:** `ada:~/work/events-side-1218/out/`, one gzip'd TSV per
  sequence, with cover rows, `missingBp` in the event key and every strand
  switch kept. 3,628,114 bytes in all; chr1 339,467 and chr17 159,716;
  chr1 parses in a median 31.5 ms in Node. Built from the walk file alone
  in 294 s at 8 processes. Paired by FNV-1a 64 of the served walk
  directory, `545a221ac3925a11`
- **Drawing that passed the first-time reader and critic reviews:** the
  reference straight by position with Mb ticks and the centromere marked,
  changes as arcs (skips above, walk-backs and strand turns below),
  stretches with no haplotype and missing bases cut out as a `//` labelled
  with their size, width and shade by haplotype count, and a caption
  giving the number of hidden changes. Script: `scripts/draw3.py`,
  pictures: `png/v2/`
- **Still wrong:** merged breakpoints move by up to 152 kb; the reference
  width is a ceiling at tile resolution; the chr9 centromere is a dense
  cluster of labels; a 186-haplotype join over unknown bases at 17q21.31
  can still read as a deletion
- **Waiting on the owner:** whether to build the file in gfa-to-tabix and
  the view in the reader, then whether to host it
  (https://claude.ai/artifact/XbBAqqY94d2QmVzs3PoMNF)

## Drawn as a graph, 18 December

The user wants the overview as a Bandage-style graph, not a straight
reference with arcs. Pictures: `ada:~/work/events-side-1218/png/v4/`,
scripts `merge4.py`, `render4.mjs`, `check4.py`.

- **Drawing:** bandage-core's force layout. The reference is a chain of
  nodes split at breakpoints, with length √(1000·bp). Events are branches
  as thick as their haplotype count, with Mb ticks, a centromere label and
  at most 8 count labels. Default: compressed at 100 kb. 10 kb suits
  windows, not whole chromosomes
- **Reference thickness is the minimum cover over the node.** v3 took away
  the haplotypes of spanning `++` joins and drew the 3.75 Mb 8p23.1 node at
  218 haplotypes against a cover of 460–463: those haplotypes also take
  spanning `+-` and `--` joins. `check4.py` fails a drawn count outside
  cover; v3 fails 51–85 times per picture, v4 none
- **The 8p23.1 events carry the inversion:** 217 haplotypes take a spanning
  `+-` join, 127 a `-+`, 120 both
- **Still wrong:** merged breakpoints move up to 152 kb; Mb ticks are
  uneven under per-node compression; bowing joins off the backbone turned
  the 8p23.1 loop into a fan of arcs; a join over unknown bases at
  17q21.31 (186 hap.) can read as a deletion

## v5 drawing, after two more reviews, 18 December

Pictures `ada:~/work/events-side-1218/png/v5/`, scripts `merge5.py`,
`render5.mjs`, `check5.py`.

- **Three false statements in v4, now removed:**
  - minimum cover thinned whole nodes from one end tile (chr17 0–3.08 Mb
    drawn at 13, true on 2% of its bases). Reference nodes now split
    where cover steps by 93 or more
  - at 8p23.1, round trips through the repeats drew as skips. A forward
    join's skip count is now the haplotypes it lists that are absent from
    cover inside its span; under 5 makes it a revisit, drawn without a
    count
  - "186 hap." at 17q21.31 sat on the inversion but counted a join over
    unknown bases. An inversion is now labelled once, with the union over
    its switches: 42 at 17q21.31, 222 at 8p23.1
- **`check5.py`** fails a count that holds on under 75% of a node, a skip
  count above what cover allows, or a label on a revisit. It fails every
  v4 picture and passes v5
- **Still open:** merging strand switches within a UCSC segmental
  duplication block moved ends by up to 1.33 Mb at chr1 1q21 and labels
  "454 hap." with no outside check, so it should not be drawn as one
  inversion until one exists; 8p23.1's inversion bends but does not close
  into a loop; whole chromosomes at 100 kb still read largely as a line

## v6b drawing: four marks, 18 December

The user found v5's line styles too complex and asked for bandage-core's
thickness wedge. Pictures `ada:~/work/events-side-1218/png/v6b/`, scripts
`merge6b.py`, `render6b.mjs`, `check6b.py`.

- **Four marks:** rainbow reference (a grey hairline where nothing is
  aligned), added sequence as a light-grey capsule, skip as a grey edge,
  strand switch as a black edge. Thickness is bandage-core's wedge
  (`figure.ts`), labelled "5 hap. to 463 hap.". Revisits are not drawn and
  are counted in the caption
- **Skips count only over aligned tiles.** v6's "271 hap." skip across
  chr17's unaligned centromere is dropped. The 228 at 21.89–22.04 Mb stays:
  only 228–230 haplotypes cover it. `check6b.py` fails v6 and v4 and
  passes v6b
- **Strand switches merge only within the threshold** (largest shift 82 kb),
  so 1q21's 1.33 Mb repeat-block merge is gone. 8p23.1's inversion no
  longer qualifies as one item, and its halves are labelled apart (183 and
  78 hap.)

## v7c drawing: plain words, 18 December

The user found the blacks and greys of v6b too alike and "strand switch"
unclear. Pictures `ada:~/work/events-side-1218/png/v7c/`, scripts
`merge7c.py`, `render7c.mjs`, `check6b.py`.

- **Key:** reference (a gap where nothing is aligned, labelled with its
  size), inserted sequence, skipped, reversed stretch starts or ends, the
  thickness wedge, and Mb ticks. Every edge uses one width scale; a black
  edge differs only in colour. Inversions of 20 or more haplotypes take a
  label first
- **Switches across unaligned reference are dropped,** as skips are: a
  switch with under the threshold of known own sequence and a span more
  than half unaligned. chr17's arc over the centromere was 6 haplotypes
  whose contigs stop at 22.76 Mb and resume reversed at 26.88 Mb after
  2.1–5.5 Mb of unknown bases. Two on chr1 go the same way. `check6b.py`
  fails v7b, v6b and v4 on them
- **Still open:** chr1's 17.9 Mb gap is folded by the layout and hard to
  find; 8p23.1's inversion has no single count

## Build started, 18 December

The owner left the build call to me; I took it after a fresh first-time
reader and critic review of v7c and a Fable build plan.

- **v7c's critic found two false inversion labels** (chr17 "20 hap." at
  36.38 Mb, chr1 "182 hap." at amylase: no haplotype carries both
  switches) and capsules under 25 kb of own sequence. v8 pairs inversions
  by shared haplotypes and makes short own sequence a skip
  (`ada:~/work/events-side-1218/`, merge8, check8)
- **Plan:** `gfa-to-tabix events` writes `<walks>.events.gz` in the walk
  container, one unit per sequence; checker `scripts/check-events.py` with
  planted faults; `docs/events-format.md` and ADR 0019, which need three
  fresh reviews before release. Then @gmod/gfa-tabix
  (`getEventsForSequence`), the rules in bandage-core with their checks
  as tests, the tier in the plugin past the 5 Mb cut cap, and hosting
  beside the walk file last, after BEFORE/AFTER in JBrowse
- **Open rulings:** pggb (scope is `revisited:i:0` for now); H is the
  haplotypes other than the reference's; 10 kb windows between 5 Mb and
  a whole chromosome are not drawn yet

## v8 drawing, 18 December

Pictures `ada:~/work/events-side-1218/png/v8/`; `check8.py` fails v7c
and passes v8.

- **Inversions:** switches that each span at least T and overlap by more
  than half form a group, labelled with the haplotypes carrying at least
  one `+-` and one `-+` in it: 8p23.1 120 (the best single pair gives 66),
  chr1 144.4 Mb 299, 17q21.31 38. The false chr17 36.38 Mb and amylase
  labels are gone. A new label, chr1 1q21 146.1–149.6 Mb "inversion, 431
  hap.", has no outside check yet
- **Own sequence under T is a skip;** chr1 "381 hap." is a skip. Large own
  sequence across mostly unaligned reference is dropped (chr17 "352 hap."
  at 43.24–43.33 Mb spans the 66 kb unaligned stretch)
- **One width function,** w(n) = 0.5 + 7.5·√(n/463) px, keyed by three
  sample strokes
- **8p23.1 now lies flat** under bandage-core's layout once the short
  capsules are gone, so it reads as a line with arcs

## Events against standard tooling and published inversions, 18 December

`ada:~/work/events-vs-standard-1218/` (results.jsonl, out/examples3.jsonl,
ext/SOURCES.txt).

- **vg deconstruct, chr1 and chr17 at 10 and 100 kb:** carrier agreement
  is a median 1.0 at ordinary sites and 0.10 at large top-level sites, whose
  whole-path alleles sum several events. 0 event rows contradict a
  spanning site's REF calls. The VCF holds no strand switches, missing
  bases or walk-backs, and has no inversion allele at 8p23.1 or 17q21.31.
  gfatools bubble: 24 s and 4 GB for the genome, no haplotypes
- **A row's haplotypes take that change at exactly that length;** one
  change spans several rows (chr1 at 10 kb: 9,821 rows in 2,727 groups)
- **Inversions** against Porubsky et al. 2022 and HGSVC3, 5 shared
  samples: all four locations are known inversions. 8p23.1 both-switch
  120 (26%) undercounts the known ~50%; either-switch 222 matches 4 of 5.
  chr1 144.4 Mb 299 (65% against 63%). 17q21.31 38–42 against ~11%. 1q21
  431 (93%) against Porubsky's 98% (GRCh38 misoriented) and HGSVC3's 65%.
  Labels now give both counts where they differ by more than 10%

## 10–50 Mb windows and v10, 18 December

Pictures `ada:~/work/events-side-1218/png/v10/` and `png/v11/`.

- **v10: a skip counts only haplotypes on rows whose missing bases are
  under T.** At 17q21.31 all 186 haplotypes of the "178 hap." skip over
  KANSL1 reach it through rows with 198–256 kb missing, so it is not
  drawn; nor is chr17's "228 hap." at 21.89–22.04 Mb (583 kb–1.02 Mb
  missing). Inversion counts keep switch rows with missing bases: the
  17q21.31 flip is confirmed by Porubsky 2022 and happens inside the
  missing bases
- **Windows of 20 and 50 Mb** (chr17:30–50, chr1:120–170, chr8:0–20),
  graph layout against the reference pinned to an even scale. The graph
  layout reads better at both 10 and 100 kb: pinned capsules stack into
  towers and labels collide. 10 kb reads to about 20 Mb (32–57 KB gzip'd
  read) and is marginal at 50 Mb (117 KB). So a reader reads coarse and
  fine rows up to 20 Mb windows and coarse only past that
- **Rule found:** a switch across mostly unaligned reference is dropped
  whatever its own sequence (a 10.5 kb one bridged chr1's centromere at
  10 kb)
- **Ruling: "inversion" labels need B ≥ half of E.** chr17 36–38 Mb at
  10 kb gives 11–34, 76–190 and 62–181 in a segmental-duplication region
  with no outside check. Their arcs stay drawn, unlabelled. 8p23.1
  (120–222), chr1 144.4 Mb (299–341), 1q21 (454), 17q21.31 (42) and chr17
  159–185 keep theirs

## Writer released, reader built, 18 December

- **gfa-to-tabix 6.3.0** ships `events` (ADR 0019, `docs/events-format.md`)
  with a coarse unit (cover and events of 100 kb or more) and a fine unit
  per sequence. GRCh38: 3,622,778 bytes, chr1 coarse 44,095. CHM13:
  4,360,417 bytes, chr1 coarse 44,591, `check-events.py` clean
- **@gmod/gfa-tabix branch `events-reader`** (graph-walks, 1aa2648):
  `getEvents(refName, {level})`, `EventsPairingError`. Over a local range
  server, chr1 coarse is 6 requests, 69,033 bytes, 53–109 ms in Node and
  headless Chrome; all levels 362 KB, 134–189 ms. Under review before main
- **Hosting gates met:** HTTP timing and CHM13. Hosting still waits for the
  plugin to draw from the file and the BEFORE/AFTER review

## Core renderer reviewed, plugin started, 18 December

- **bandage-core `overview-tier`** (worktree `.claude/worktrees/overview-tier`)
  draws the overview through its own Canvas2D and SVG path; non-overview
  figures byte-identical. Pictures `ada:~/work/overview-tier-1218/png/final/`
- **Critic (Opus) found two false statements:** the caption's "breakpoints
  moved up to" left out switch moves (8p23.1 says 81 kb, true 93 kb; the
  prototype had it too), and events spanning the whole window are counted
  but never printed. Also a straight wedge key for √ widths (reads ~2× off),
  leaders past other labels (chr1 311/370), and over-and-under turn arcs
  closing into loops the B ≥ E/2 rule declines to call inversions
- **Decided:** fix all of those; over-and-under only for labelled
  inversion groups, other turns under; three width strokes; turn key
  "turns to the other strand"; capsule swatch with its joins; round ticks.
  No type or size text in labels (the first reader asked; mark and key give
  the type, and it adds text). No centromere label. Fixes in
  `ada:~/work/overview-fixes-1218/`
- **Plugin plan:** LinearGraphDisplay only; adapter slot `eventsLocation`,
  unset by default, no probing; RPC `GetGraphOverview` runs overviewGraph and
  layoutOverview in the worker; 'all' up to 20 Mb, else 'coarse'; core's own
  key and caption; SVG export; no hover in v1. Branch `overview` in
  jbrowse-plugin-graphgenomeviewer, data half first. Risks to watch in the
  pan/zoom video: layout jitter on each settle, and fitting the track height

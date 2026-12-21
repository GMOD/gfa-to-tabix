---
name: mouse-inversions-coarse-tier
description: 12-21 - the mouse pangenome's large inversions exist only in its walk file; minigraph wrote no breakpoint links, so no fold, the anchored rebuild included, can draw them; the coarse tier shows 0 of 184 inverted departures of 100 kb or more. Fix is events-marks taking inversion pairs, which needs an owner call on breakpoints that do not pair. Also BXD demo 14, which draws one at fine zoom, and its owed fixes.
metadata:
  repo: gfa-to-tabix, bandage-core, jbrowse-plugin-graphgenomeviewer, jb2hubs, bxd-jbrowse
---

# Mouse inversions are missing from the coarse tier (12-21)

Evidence lives on this machine (not ada) under
`~/claude-scratch/mouse-inversions-coarse-1221/`: `fold-review/` holds the
Fable reviewer's files, `coarse-survey/` a link-count survey (see "Do not
use"), and `demo14/` the BXD render scripts.

## Found

- **The coarse tier draws no large mouse inversion.** `walkDepartures` over
  every whole chromosome of the hosted `mouse-mm39-minigraph.mm39.walks.gz`
  gives 184 departures with `invertedBp` of 100 kb or more. None has a
  strand-turning mm39-to-mm39 link within 5 kb of both ends in
  `fold10000.graph.bed.gz`. 34 of them (25 sites, 13 chromosomes) are
  inversion-shaped. Table: `fold-review/inverted_departures_vs_tiers.tsv`
- **The fine tier has no such links either.** Of the 34 inversion-shaped
  departures, one has a link near one end only; the other 33 have none at
  either. The rGFA states these inversions only through walks, as reversed
  steps through strain-own nodes. Examples:
  - chr3:29.02-31.66 Mb: DBA_2J
  - chr17:7.16-8.32 Mb: 129S1, CAST_EiJ, CAST_EiJ_T2T, JF1, NZO, WSB
  - chr2:77.7-83.8 Mb: WSB_EiJ
  - chr3:59.4-62.9 Mb: AKR_J
  - chr8:52.29-53.05 Mb: CAST_EiJ, CAST_EiJ_T2T
- **`fold` is not at fault.** Refolding an extract of chr3 from the hosted
  rGFA reproduces the hosted coarse rows over 28.7-32.0 Mb (`cmp` clean).
  Rust `fold` and core's `bandage-fold` give identical output for all of chr3.
  The strand-mixed links that fold drops are sub-10 kb insertions written on
  the strain's strand (`fold.rs:412-441`), and folding them is intended
  (`fold.rs:602` test). With breakpoint links present, fold keeps both turns:
  `fold-review/{A,B,C}-*.gfa`
- **So the anchored rebuild in `coarse-tier-rebuild.md` will not bring them
  back.** The rebuild changes the filing, not the links the rGFA holds.
  HPRC has the same gap at 8p23.1 and 17q21.31 (`overview-tier-plugin.md`)
- **Fine cuts draw them because they read walks.** core `foldThreads`
  joins the records and graph-fold `reportInversion` emits the event with
  its count. BXD demo 14 below shows this at chr3

## The fix and the call it needs

- **The approved route:** inversions from the walks (`overview-tier-plugin.md`,
  owner 12-18). core and plugin `events-marks` (89319ed3) already draw
  walk-event marks on coarse cuts, but only from `+ +` rows
- **Inversions arrive as strand-switch pairs.** For each inversion the
  events file holds `p + q -` and `p - q +`. The hosted walk file's chr3 pair
  pairs exactly: `29016837 + 31663060 -` and `29016837 - 31663060 +`. The mouse
  build (`jbrowse-components scripts/build_mouse_pangenome.sh`) writes no
  events file yet
- **Owner call: many pairs do not match exactly.** Exact pairing finds
  23 inversions, 10-68 kb apart from chr3's, and leaves 899 strand-switch
  rows of 10 kb or more unpaired:
  - chr8 is off by 1 and 23 bp
  - chr17's 129S1 rows are `7164361 + 8206025 -` and `7402936 - 8206032 +`,
    whose left ends are about 240 kb apart

  The choices are a pairing tolerance, one mark per departure taken from the
  walks rather than from row pairs, or drawing nested or staggered
  inversions as such
- **Sketches, not applied:** `fold-review/proposed-fix.txt` (option 1,
  events; option 2, a `fold --events` flag that adds breakpoint links, with
  the prototype `add_event_turns.py`). Its appended correction replaces
  exact pairing. `proposed-fold-tests.diff` pins fold's current behaviour;
  both tests pass on main
- **Not checked:** HPRC and the other six species' walk files. Why minigraph
  wrote no breakpoint links for these. A chr3 tangle at 93.59-93.94 Mb with a
  one-sided turning route (`fold-review/chr3.turns.tsv`)

## Do not use

`coarse-survey/` counts strand-mixed links: 5,301 fine and 241 coarse, "502
of 571 lost". Most are those sub-10 kb insertions, not inversions, so the
counts measure nothing about inversions. The reviewer's first "22 of 23
kept" came from the exact-pair filter above and is withdrawn.

## BXD demo 14 (bxd-jbrowse 9a56d67)

The Chr 3 inversion in the graph over demo 8's founder lanes, the rail
labelled "inversion, 1 of 18 hap." (plugin 13.14.2; the 18 is the 19
assemblies less GRCm39). It works only through a stopgap track,
`pangenome_graph_wide`, whose coarse handover is raised to 4,000 bp/px. That
keeps the 3.3 Mb view on the fine cut, which loads in about 3 s. Once the
coarse tier draws inversions the stopgap can go. Lifting a thread out (track
`walks`) draws the thread in place of the rail.

The demo is local only; nothing is deployed, and `docs/public/build.py` does
not list it. Owed, from a Sonnet review:

1. Callout points at the lanes' X, not the rail (`scripts/demo_figures.cjs`)
2. Clutter: drop the graph's genes, and the key's "1 to 19 haplotypes" sits
   beside the rail's "of 18"
3. The `make_config.py` comment says the fold is about 24 kb; the README says
   21 kb, which holds at the figure's width only
4. `docs/demos/README.md` section 7 says 2,684,168 bp reversed; the walk
   file gives 2,569,025 (`invertedBp`). Section 14's breakpoints sit
   113,652 and 110,090 bp inside Rob's, not about 110 kb at each
5. Name DBA/2J in the `README.md` bullet; re-render figure 14 and its
   `links.json` entry

## Taken over (12-21)

- Plan: `~/claude-scratch/mouse-inversions-coarse-1221/plan.md` (this
  machine): a new events row kind `inverted`, each haplotype's reversed
  stretch in path order, drawn as core's rail. **Format change.**
- Three Fable reviews, all ACCEPT WITH CHANGES (`review-{A,B,C}.md` beside
  the plan). Agreed: a row may not span reference its path does not step;
  inverted duplications get no row, by the row's own rule; the ADR reverses
  0019's "no row marks a reversed stretch"; the check and the row are one
  rule; the count is a floor ("at least N"); ends at `missingBp` > 0 are
  not breakpoints. C found the plan's chr17 rail and chr12 count do not
  come from the draft row (all six chr17 haplotypes read 7,402,954-8,205,815)
- Step 0, a scratch prototype and an independent checker with three plants,
  runs on ada in `~/claude-scratch/inverted-proto-1221/`. The owner's
  go-ahead on the format follows its numbers
- BXD demo 14's owed fixes landed in bxd-jbrowse 2a4f4bd, save the key's
  "1 to 19 haplotypes" beside "of 18": the plugin served from jbrowse.org
  (13.14.2) ignores `legend.counts: false`

## Prototype, outside sources and audit (12-21)

- Prototype and checker: `ada:~/claude-scratch/inverted-proto-1221/`;
  outside sources (HGSVC3, HPRC winnowmap, Ferraj 2023) and timing:
  `ada:~/claude-scratch/inverted-verify-1221/`; an independent audit with
  its own implementation: `ada:~/claude-scratch/inverted-audit/` (11 GB).
  The audit matches every mouse row (1,148) and every HPRC row (2,489)
- Decided from the audit:
  - the row is `seq start end inverted ends haps`, coarse (100 kb or more)
    only: no `steppedBp`, no fine rows. HPRC has 644
  - carve per haplotype, not per contig; `?` marks an end where any step
    touching that coordinate borders missing bases
  - the label counts strains ("N strains"; "N assemblies" where one strain
    has two, as CAST and CAST_T2T), not haplotypes
  - mouse rows that turn on a run of Ns in the strain assembly are withheld:
    80 of 144 coarse stretches, 12 of the 13 over 1 Mb; DBA/2J chr3 is clean
  - chr21 is not evidence: its "agreeing" haplotypes also align forwards
- Known false cases the rule still has: a contig lying mostly inside an
  inversion marks its normal part (no HPRC coarse row does); a duplication
  split over two contigs gets a row (27 of 6,928 HPRC coarse stretches);
  inversions under 10 kb apart merge into one row
- Waits on the owner's go-ahead on the format, on the page
  https://claude.ai/artifact/Pg1sE5wd4VwRwnJb1iQ4UM

## The format change is probably not needed (12-21)

The concept review (`coarse-tier-rebuild.md`) recommends writing confirmed
inversions into the coarse tier as ordinary links when it is built, with no
new row kind. The plugin draws them as it stands: mouse chr3 DBA/2J, 8p23.1
and 17q21.31 are on the owner's page. An outside check of the prototype's
mouse inversions found 46 of 72 false, so only those with an outside record
go in: 6 for mouse, DBA/2J chr3 among them. **Write no format code.** If the
owner accepts the design, this handoff goes and the plan below with it.

## Next, for whoever picks this up

0. First, the comprehensive review of the coarse tier concept in
   `coarse-tier-rebuild.md`: its verdict may change where these rows belong
1. The owner's go-ahead on the format (the page above). Nothing is written
   in any repo until then
2. ADR beside 0019 that reverses its "no row marks a reversed stretch",
   then the row in `src/events.rs` from the prototype, with the audit's
   changes; the independent checker and its eight plants go in as a check
   that fails when broken
3. A gap guard for mouse: the strain assemblies' N runs (the audit's
   scripts find them), and rows turning on one withheld
4. Reader (@gmod/gfa-tabix), core (rail from the row, "N strains"), plugin;
   then the mouse build script writes an events file, jb2hubs hosts it
   (hosted-files.tsv rows), and BXD demo 14's stopgap track
   `pangenome_graph_wide` goes
5. BEFORE/AFTER pairs for the owner: mouse chr3 DBA/2J and chr17, HPRC
   17q21.31 and 8p23.1, at whole-chromosome zoom

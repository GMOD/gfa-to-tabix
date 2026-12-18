# ADR 0019: An events file beside the walk file holds its large events and its coverage

- **Status:** accepted, 2026-12-18. Three fresh reviews of this text and
  [Events files](../events-format.md), of the need, the specification and
  a reader (`ada:~/work/review-events-spec-1218/`,
  `review-events-reader-1218/`, and the need review's findings), each ruled
  accept after named fixes. The fixes are applied: the header, the pairing
  rule's statement, the wording of the page, the numbers, and the checks
  below
- **Decides:**
  - a walk file can have an events file beside it,
    `<walk file>.events.gz` and its directory `<walk file>.events.gz.idx`,
    in the walk file's container ([Events files](../events-format.md)).
    It is the first side file
  - the walk file, walk format 8 and the hosted files' bytes do not
    change. `docs/walks-format.md` does not mention events files
  - per reference sequence, a `coarse` unit and a `fine` unit. `cover`
    rows, which haplotypes step the reference tile by tile, are in
    `coarse`. `event` rows, each place a path leaves the sequence and
    rejoins it by 1,000 bp or more, or on the other strand, with the
    haplotypes that take it and how many times, are in `coarse` from a
    size of 100 kb and in `fine` below it. A whole-chromosome view
    fetches `coarse` alone
  - the events file's header is one line, `#events walks:Z:<hash>`, which
    names its walk file by FNV-1a 64 over every byte of the walk
    directory. This is the pairing rule
    [ADR 0016](0016-format-8-is-frozen.md) left to the first side file.
    The 1 kb floor is a rule of the page, not a tag
  - `gfa-to-tabix events` writes it only for a walk file that states
    `revisited:i:0`
  - merging, pairing switches into reversed stretches, stubs, hiding rare
    events and labels stay with the reader
- **Rejects:** a unit kind inside the walk file; a pyramid of units capped
  by row count; one unit per sequence holding every row; a Tabix-indexed BED file; counts without haplotypes; any
  row that marks a stretch walked in reverse
- **Applies** [ADR 0011](0011-format-7-is-frozen.md)'s trigger, scope and
  burden through ADR 0016's route for later additions

## Context

- **The trigger** is the [issues log](../issues-log.md) entry of
  2026-12-18, from the user: no whole-chromosome overview of the hosted
  HPRC v2.1 MC GRCh38 walk file. A reader that computes events from the
  walk file reads every unit of the sequence: chr1 is 146.9 MB of the
  file in 13,785 units, 15.2 s wall and 110 s CPU from local disk
  (`ada:~/work/chrom-render-1218/`)
- **The rows were built and drawn first.** A prototype side file of the
  same rows (`ada:~/work/events-side-1218/out/`) was drawn as a graph of
  chr1 and chr17 through seven rounds of picture reviews
  (`agent-docs/ideas/waiting-on-a-call/walk-file-overview-tier.md`)
- **Three reviews of the draft** (`ada:~/work/spec-draft-1218/draft-v2.txt`;
  `review-need-1218/`, `review-route-1218/`, `review-spec-1218/`) ruled
  for a side file with one flat unit per sequence, and found four ways the
  draft would draw falsely (below)

## Decision

```
#events  walks:Z:545a221ac3925a11
#unit  GRCh38#0#chr1  0       248956422  coarse  .
GRCh38#0#chr1  0       131955  cover  228,275,343,351,399,407
GRCh38#0#chr1  131955  328563  cover  .
…
#unit  GRCh38#0#chr1  0       248956422  fine    .
GRCh38#0#chr1  10001   10003   event  10002  +  10002  +  1800  0  399
…
```

[Events files](../events-format.md) gives the rows. In short:

- **cover:** a haplotype is in a tile where a path listed under its
  `#haplotype` line has a `walk` or `abridged` row in the tile or its
  detail units; consecutive tiles with one set are one row, `.` for none
- **event:** each route a `walk` row takes with an entry and an exit, and
  each departure record once per `path`, `hapStart`, `leavePos` and
  `rejoinPos`; stated the way round with the lesser `leavePos`; kept at a
  size of 1,000 or more, size being the larger of `ownBp − missingBp` and
  the breakpoints' distance less holes, and kept at any size where the
  strands differ; `haps` as `i` or `i*k`
- **refused:** a walk file whose directory or header unit does not state
  `format:i:8` or `revisited:i:0`, and a path listed under no
  `#haplotype` line

## What ADR 0011's rules say

- **Trigger:** met, by the issues-log entry of 2026-12-18. The 2026-11-25
  entry (HLA class II at 20–90 kb) ruled no format change and is not
  relied on
- **Scope:** the local copy of the hosted GRCh38 walk file, 1,580,961,534
  bytes, all 195 sequences. The hosted CHM13-referenced file is not built
- **Need:** cost-only, in ADR 0016's terms. The walk file's rows hold
  every event; the events file saves a reader the cost of computing them
- **Burden:** against shipping unchanged, chr1's whole-chromosome
  overview is one `coarse` unit of 44,095 bytes, and with `fine` 336,836,
  against 146.9 MB and 15.2 s. Below 1 kb, and for reversed
  stretches, a reader still reads the walk file
- **Checker evidence:** below

## The pairing rule

- `walks:Z:` is FNV-1a 64 (offset basis `cbf29ce484222325`, prime
  `100000001b3`) over every byte of the walk directory as stored, after
  any transfer decoding
- **What it detects:** a change to any walk unit's offset or length, which
  the directory's tables and `bytes:i:` follow, and a change to any
  directory byte. So the same rows compressed differently hash apart, as
  [Later additions](../walks-format.md#later-additions) says a file beside
  a walk file is about the walk file's bytes
- **What it does not detect:** a change to the rows that keeps every
  unit's length. The spec review found two walk files, with two
  haplotypes' walks of one length swapped, whose directories are the same
  bytes and whose events differ (`tests/data/events-pair-a.gfa` and
  `-b.gfa`, `walks_z_does_not_detect_a_change_that_keeps_every_length`).
  Hosted names keep their bytes (ADR 0016), so a hosted pair cannot drift
  that way; the page lists it among what a reader may not conclude
- **A changed walk directory means a rebuilt events file under a new
  name**
- **Measured on two directories only:** the hosted format 8 and format 7
  GRCh38 directories on ada hash apart, `545a221ac3925a11` and
  `07474716ef336ec9`. No two `--refs` files of one GFA and no two
  compressions of one file were compared
- The hash covers the `#length` lines of
  [ADR 0018](0018-a-length-line-in-the-directory.md) too. The hosted
  directory has none; one that gains them is another directory to the
  events file, which is then rebuilt

## Side file or unit kind

Taken: a side file, from the route review.

- **A hosted name keeps its bytes** (ADR 0016). A unit kind reaches the
  hosted files only under new names: 1.58 GB rebuilt and uploaded for
  GRCh38 and again for CHM13, every consumer repointed, and the cited
  file lacking what readers show
- **The events follow from the walk file's rows alone,** so inside the
  walk file they add nothing a side file lacks. The side file is built
  from the hosted file without the GFA
- **A fault is fixed by replacing a few MB,** under a new name (below)
- **The walk file's page, writer and checkers stay frozen**

What the side file costs: a pairing rule checked on two directories; two
more requests when a reader opens it, its directory and its header; and a
walk file hosted without its events file, which a reader must say it
lacks rather than draw an empty chromosome.

## Container: the walk file's, two units per sequence

- **The walk file's container,** `UnitFile` unchanged: a reader of walk
  files already reads it, and a sequence's unit is one range request
- **Measured by the route review on draft v2's rows:** the event rows
  gzip'd one unit per sequence, 3,440,131 bytes, and the `cover` rows
  90,211 more; the same rows as a Tabix-indexed BGZF BED file, 3,747,374
  bytes plus a 130,028-byte `.tbi`. Not taken: larger, and a reader of
  walk files already reads the unit container
- **The coarse tier is not weighed down by the fine rows.** With one unit
  per sequence, a whole-chromosome view of chr1 fetched all 337,063 bytes
  of it, though it draws rows of 100 kb or more alone. What a reader
  fetched to open and draw chr1 whole, with one unit:

  | Request | Bytes | A graph track reading the walk file fetches it anyway |
  |---|---|---|
  | events `.idx` | 15,242 | no |
  | walk `.idx`, for the hash | 8,149 | yes |
  | walk header unit, for names, holes and the count | 1,367 | yes |
  | chr1's events table | 95 | no |
  | chr1's events unit | 337,063 | no |
  | in all, 5 requests | 361,916 | |

  With the split, the table is 113 bytes and the unit is `coarse`,
  44,095 bytes: 68,972 bytes in the same 5 requests, of which 53,456 are
  the events file's own
- **Two classes, not a pyramid.** One boundary, at 100 kb, the size the
  whole-chromosome pictures were drawn from, splits each sequence in two:
  `coarse` holds the `cover` rows and the 32,463 event rows of 100 kb or
  more, 446,178 bytes in 195 units; `fine` holds the other 205,245, in
  3,155,359 bytes and 50 units. Each row is in one unit, so the file does
  not grow: 3,622,778 bytes and a directory of 15,248, against 3,629,247
  with one unit per sequence. Draft v2's pyramid, capped at 4,096 rows a
  unit, was 5,675,591 bytes, since its rows repeat across levels, and a
  reader had to choose a level by row count rather than by the size it
  draws
- **Measured on chr1 and chr17:** chr1's `coarse` unit is 44,095 bytes
  (117 `cover` rows and 3,571 event rows) and its `fine` 292,741 (20,920
  rows); chr17's are 21,332 (67 and 1,642) and 136,663 (9,004). The two
  units' rows, merged in row order, are byte-identical to the one-unit
  file's in all 195 sequences

## Why not deconstruct's bubbles
<!-- record -->

Measured against the raw `vg deconstruct` VCF of the same graph on chr1
and chr17, at 10 kb and 100 kb, from the prototype's rows, which are
byte-identical to the writer's (`ada:~/work/events-vs-standard-1218/`:
`results.jsonl`, `out/examples3.jsonl`, `ext/SOURCES.txt`).

- **At ordinary sites the two agree:** the haplotypes that carry a matched
  allele and those that take the event agree with a median Jaccard index of
  1.0
- **At large top-level sites they don't.** There deconstruct's alleles are
  whole paths through the site, and an allele is the net sum of several
  events: 52 of the 74 unmatched allele groups on chr1 at 10 kb. Carrier
  agreement at those sites drops to a median of 0.10
- **Events hold what the VCF has no record for:** on chr1 at 10 kb, 154
  event groups are strand switches, 511 are over missing bases and 27 are
  walk-backs or distant jumps
- **No contradiction found:** 0 event rows on chr1 or chr17 list a
  haplotype that a spanning site calls as reference. 1,096 rows on chr1 at
  10 kb list haplotypes that deconstruct leaves uncalled there
- **Inversions:** deconstruct has no inverted allele at 8p23.1 or
  17q21.31; the events hold both as strand switches. 8p23.1, 17q21.31,
  chr1 144.4 Mb and 1q21 are each known polymorphic inversions in
  Porubsky et al. 2022 (doi:10.1016/j.cell.2022.04.017) and HGSVC3
  (Logsdon et al. 2025, doi:10.1038/s41586-025-09140-6). Frequencies are
  close where switches pair cleanly. Per-sample checks cover only the 5
  samples the sets share
- **`gfatools bubble`** takes 24 s and 4 GB for the genome's SV graph,
  but its bubbles carry no haplotypes
- **`vg snarls`** was not run again: the prototype measured 7–10 GB per
  chromosome and 4–14% of snarls left unplaced

## The four faults the spec review found, now fixed

- **`ownBp` included missing bases.** 2,338 draft events reached 100 kb
  only through missing bases, such as a 36 Mb "insertion" at chr9 41.2 Mb
  made of bases the graph lacks. Now `missingBp` is a column and part of
  the key, and size takes `ownBp − missingBp`: 25,871 rows of the hosted
  file have missing bases, and 2,218 have an `ownBp` of 100 kb or more but
  a size under 100 kb once missing bases are removed. Test: `a_departure_over_missing_bases_keeps_them_apart`; planted
  fault: `missing-zeroed`
- **"cover less the event's haplotypes" is not an upper bound.** In
  10,077 haplotype-event pairs of draft v2's rows of the hosted file, the
  haplotype steps the reference inside its own `+ +` event. Now the page says only that
  `cover` is a bound and that no row counts the haplotypes at a base
- **Size must remove holes,** as departures do. No hosted file has a hole.
  Now size subtracts the `#hole` bp between the breakpoints. Test:
  `an_event_over_a_hole_is_sized_without_it`, where the same event is
  8,500 bp with the hole and 500 without
- **Strand switches were sized by breakpoint distance,** dropping 87 under
  1 kb. Now every switch has a row: 10,248 in the hosted file, 186 of them
  under 1 kb by size. Test: `a_strand_switch_under_1_kb_has_a_row`; planted fault:
  `small-switch-removed`

## What the file does not hold

- which stretch a path walks in reverse: switches alternate along every
  path, but pairing them from haplotype lists recovered the reversed
  stretches in only 5,719 of 10,114 haplotype-sequences
  (`spec-draft-1218/results/reversal.json`)
- how many haplotypes follow the reference at a base
- events under 1,000 bp on one strand
- the order a path takes its events in
- whether two events' own sequences of one length are the same sequence
- the lines the walk file leaves out (`leftout:i:`)
- anything for a walk file with revisited nodes (below)

## Scope: `revisited:i:0` only, for now

- In a file that states `revisited:i:0`, every step on a reference node is
  on R, so a line that steps a reference node has a row in that tile
  ([What a reader relies on](../walks-format.md#what-a-reader-relies-on)),
  and every departure is a fact of the graph. `cover` and the events then
  state the graph
- Elsewhere a route interior can hold a once-passed reference node, so
  `cover` from `walk` and `abridged` rows can miss a line, and a departure
  with an end passed more than once is the writer's placement, not a jump
  the haplotype makes. An events file would state both as facts
- So a walk file whose reference revisits nodes, as pggb graphs' usually
  do, gets no events file
- **pggb is the next open item:** events whose two ends the reference
  passes once, from departures' `leavePasses` and `rejoinPasses` and the
  `ref` rows' `passes`, with `cover` stated as a bound over the lines the
  tiles hold. A measurement on pggb chrY of how many events that keeps is
  owed before it is specified

## Consequences

- **A rebuilt events file gets a new name.** A hosted name keeps its bytes:
  an events file rebuilt for a writer fix or for a changed walk directory
  is hosted beside the old one under another name, and readers are
  pointed at it. The default name, `<walk file>.events.gz`, is for the
  first build
- **Gates before hosting:** JavaScript timing over HTTP, and the
  CHM13-referenced file built and checked
- **No format number, version, writer name or date** is in the bytes, as
  for the walk file ([Header rules](../walks-format.md#header-rules)). A
  later change to the rows is a new name and, if readers must tell the
  two apart, a new header word
- **The writer is `gfa-to-tabix events`,** which reads the walk file
  alone: 13.2 s wall and 232 MB peak memory on ada for the hosted GRCh38
  file at 24 threads, the same bytes at 1 and 8 threads (before the split
  into two units: 23.0 s at 8 threads and 120 s at 1)

## Checker evidence

- **Against the prototype:** the 195 sequences' rows, the two units
  merged in row order, are byte-identical to `ada:~/work/events-side-1218/out/<chrom>.events.tsv.gz`
  less its first line, 237,708 event rows in all. The prototype wrote −1
  for a departure path under no `#haplotype` line; no row of it holds −1,
  and the writer refuses such a path
- **[check-events.py](../../scripts/check-events.py)** recomputes every row
  from the walk file with no code shared with the writer, and agrees on
  the whole hosted file's events file: every row, the order, the header,
  the hash, the tables, the directory and the BGZF blocks (65 s at 20
  processes)
- **[broken-events.sh](../../scripts/broken-events.sh)** plants faults in
  the events file of `tests/data/events.gfa`, and `check-events.py` fails
  each: a dropped event, a shifted breakpoint, a changed haplotype index,
  a dropped `*k`, `missingBp` zeroed, a strand switch under 1 kb removed,
  a `cover` row dropped, two `cover` rows merged, a wrong hash, two event
  rows swapped, a unit written as plain gzip rather than BGZF, a row of
  100 kb or more moved to `fine` and one under 100 kb moved to `coarse`. The
  writer and the checker refuse a path listed under no `#haplotype` line
  and a header unit that states another `revisited` than the directory
- **[events-fuzz.sh](../../scripts/events-fuzz.sh)** compares the events
  files of random GFAs, at four tile and abridging settings, with rows the
  spec review's `events-from-gfa.py` computes from the GFA alone, with no
  walk file: 400 files agreed in the review, and `check-walks.sh` runs 100
  seeds
- **`scripts/check-walks.sh`** runs both, and the writer and the checker
  on its 78 walk files that state `revisited:i:0`
- **`tests/events.rs`** holds the worked example of
  [Events files](../events-format.md#example), each fault above, a route in
  a detail unit, a haplotype taking an event twice by routes and by
  departure records, the reviewers' cases (`events-size.gfa`,
  `events-tworef.gfa`, `events-misc.gfa`, `events-cover.gfa`,
  `events-back.gfa` and the pairing pair), the same bytes on 1 and 8
  threads, and the refusals

## Not checked
<!-- record -->

- the CHM13-referenced hosted file, and any file with holes beyond the
  test fixtures and the fuzz
- the pairing rule beyond two directories and the review's pair
- reader timing in JavaScript over HTTP for the built file
- pggb chrY
- the event lists against the VCF beyond chr1 and chr17, and `*k` counts
  against anything

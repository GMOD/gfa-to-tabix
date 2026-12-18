# Events files

An events file sits beside a walk file of [format 8](walks-format.md). For
each reference sequence it holds which haplotypes step the reference, tile
by tile, and each place a path leaves the sequence and rejoins it by
1,000 bp or more, or on the other strand, with the haplotypes that take
it. A reader draws a whole chromosome from it without reading the walk
file's tiles.

`gfa-to-tabix events` writes one from the walk file alone, which must state
`format:i:8` and `revisited:i:0`. The walk file does not change, and walk
format 8 does not mention events files. The file is proposed in
[ADR 0019](adr/0019-an-events-file-beside-the-walk-file.md), which is not
yet accepted.

```
gfa-to-tabix events hprc-v2.1-mc-grch38.GRCh38.walks.gz
  -> hprc-v2.1-mc-grch38.GRCh38.walks.gz.events.gz and .events.gz.idx
```

## The file at a glance

```
<walk file>.events.gz
  header      the walk file it was built from, the tile, the floor
  per reference sequence:
    events    the sequence's cover rows, then its event rows
    table     where the events unit's bytes are
  BGZF EOF block

<walk file>.events.gz.idx
  where the header and the tables are in the data file, and each sequence's length
```

The container is the walk file's: units of BGZF members, each unit after
the header starting with `#unit seq start end kind name`, a `table` unit per
sequence of `#entry` lines, and a directory of `#header`, sequence and
`#length` lines, as [Files and units](walks-format.md#files-and-units) and
[The directory](walks-format.md#the-directory) give them. Lines follow
[Text](walks-format.md#text).

- **One `events` unit per reference sequence,** `#unit seq 0 <length> events .`,
  where `length` is the walk file's length of the sequence. Every sequence
  of the walk file has one, in the walk file's order
- **The table** lists that one unit. The `#length` line states the same
  length as the table
- **Haplotypes are numbers:** a haplotype is the number of its `#haplotype`
  line in the walk file's header, counted from 0

## Header

The header unit is one line. The directory's first line is the same line
with `bytes:i:` and the data file's length added.

```
#events  tile:i:65536  floor:i:1000  walks:Z:545a221ac3925a11
```

| Tag | Meaning |
|---|---|
| `tile:i:` | the walk file's `tile:i:` |
| `floor:i:1000` | the least size of an event with a row, below which only strand switches have one. 1000 is the only value |
| `walks:Z:` | FNV-1a 64 over every byte of the walk file's directory, the `.idx`, as served, written as 16 lowercase hex digits |

`walks:Z:` pairs the two files. The walk directory states the data file's
length and every table's offset and length, so a walk file whose bytes
change, even with the same rows compressed again, has another hash. A
reader that finds a value other than the hash of the walk directory it
holds does not use the events file. The hosted HPRC v2.1 MC GRCh38 walk
file's is `545a221ac3925a11`.

## Rows

Every line after the `#unit` line begins `seq start end kind`, 0-based and
half-open as in BED. An `events` unit holds its `cover` rows, then its
`event` rows.

### cover

```
seq start end cover haps
```

- **A haplotype is in a tile** where a path listed under its `#haplotype`
  line ([Header](walks-format.md#header)) has a `walk` or `abridged` row in
  the tile unit or in one of the tile's `detail` units
- **One row per run of consecutive tiles with the same haplotypes.**
  `start` is the first tile's start and `end` the last tile's end, as the
  walk file's `#entry` lines give them. A row runs over any
  [hole](walks-format.md#header) between two of its tiles
- **`haps`** lists the haplotypes in ascending order, comma-separated, or
  is `.` where no haplotype is in the tiles
- Two rows that follow each other differ in `haps`

### event

```
seq start end event leavePos leaveStrand rejoinPos rejoinStrand ownBp missingBp haps
```

A path takes an event at each of these, on the reference sequence:

- **a route taken by a `walk` row,** of the tile or of one of its `detail`
  units, where the route has an entry and an exit: the entry is the leave
  step, the exit the rejoin step, `ownBp` is the bp of the interior and
  `missingBp` is 0. A walk row takes the event once each time its choices
  name the route
- **a departure record,** with its `leavePos`, `leaveStrand`, `rejoinPos`,
  `rejoinStrand`, `ownBp` and `missingBp`
  ([departure](walks-format.md#departure)). A record repeated in several
  departure bins is one record: records with the same `path`, `hapStart`,
  `leavePos` and `rejoinPos` count once

A route with no entry or no exit is no event: its piece starts or ends off
the reference there, and where the path rejoins the sequence in another
piece, a departure record states the event.

The breakpoints are the departure record's: for a leave step along the
reference, its node's end; against it, its node's start; and the other way
round for the rejoin step.

| Column | Meaning |
|---|---|
| `leavePos` `leaveStrand` `rejoinPos` `rejoinStrand` | the two ends, the way round with the lesser `leavePos` (below) |
| `ownBp` | the bp of the path's own sequence between the ends, 0 for a direct jump, missing bases included |
| `missingBp` | the part of `ownBp` between two lines of the path's contig, which the graph lacks |
| `haps` | the haplotypes that take the event, in ascending order. One that takes it `k` times, `k` above 1, is written `i*k`: `0,5,6*2` is haplotypes 0, 5 and 6, the last twice |

- **Two ways round:** an event read `leavePos leaveStrand rejoinPos
  rejoinStrand` is also `rejoinPos`, `rejoinStrand` flipped, `leavePos`,
  `leaveStrand` flipped. The row states the way round with the lesser
  `leavePos`, and where the two are equal the one whose `leaveStrand` is
  `+`. A path that takes an event either way takes the same event
- **One event** is one `leavePos leaveStrand rejoinPos rejoinStrand ownBp
  missingBp`, whatever nodes the own sequence is on and whichever paths
  take it
- **Size** is the larger of `ownBp − missingBp` and `rejoinPos − leavePos`
  less the bp of the [holes](walks-format.md#header) between them
- **Kept:** an event of size 1,000 or more has a row, and so does every
  event whose two strands differ, whatever its size. No other event has one
- **`start end`** is `leavePos − 1` to `rejoinPos + 1`, no less than 0 and
  no more than the sequence's length
- **Order:** event rows are in order of `start`, then `end`, then their
  bytes

| Strands | The event |
|---|---|
| `+ +` | passes over the reference between the breakpoints, or adds `ownBp` at one point |
| `- -` | goes back: the reference between the breakpoints is walked again |
| `+ -` | joins the sequence below `leavePos` to the sequence below `rejoinPos` |
| `- +` | joins the sequence above `leavePos` to the sequence above `rejoinPos` |

## What determines what

- **The event rows of a sequence** are determined by the walk file's `ref`,
  `nodes`, `route` and `walk` rows in that sequence's tiles and detail
  units, its `departure` rows, and the header's `#haplotype` and `#hole`
  lines, and nothing else
- **The cover rows of a sequence** are determined by which paths have a
  `walk` or `abridged` row in each of its tiles and their detail units, the
  tiles' extents and the `#haplotype` lines, and nothing else
- **`walks:Z:`** is determined by the bytes of the walk directory, and
  nothing else
- **The file's bytes** are determined by its rows and the compressor, and
  nothing else: no date, version, writer name or thread count is in them,
  and `gfa-to-tabix events` writes the same bytes on 1 thread as on 8

Which pieces the walk writer abridged does not change a row: a moved
piece's routes are in its detail unit and its haplotype is in its tile's
`abridged` row.

## What a reader may conclude, and what it may not

- **`cover` is a bound, not a count.** A haplotype in a `cover` row steps
  some reference node in each tile of the row, not every base. Where a row
  is `.`, no haplotype of the walk file steps a reference node in its tiles
- **No row counts the haplotypes at a base.** Neither a row's `cover` nor
  `cover` less the haplotypes of the events over a point is how many
  haplotypes follow the reference there: a haplotype can take a `+ +`
  event and also step the reference inside it, as many do in the hosted
  GRCh38 file ([ADR 0019](adr/0019-an-events-file-beside-the-walk-file.md#context))
- **No row marks a reversed stretch.** A `+ -` or `- +` row says its
  haplotypes turn there. Which stretch a path walks against the reference
  depends on the order a path takes its events in, which is in the walk
  file's rows and not here. A reader that pairs two switch rows into a
  reversed stretch states its own inference
- **`missingBp` is not sequence.** It is bases between two lines of a
  contig, which the graph lacks: an assembly gap, not an insertion
- **A row's `haps` are the haplotypes that take this change at exactly
  these breakpoints, strands, `ownBp` and `missingBp`,** not every
  haplotype that takes the change. One change often spans several rows
  whose breakpoints or own lengths differ a little: on chr1 of the hosted
  GRCh38 file, the 9,821 rows of 10 kb or more fall into 2,727 groups with
  own lengths within 10% of each other. A reader that wants the carriers
  of a change unions rows by its own rule
- **Two events with the same `ownBp` may differ in sequence**
- **The rows count the lines the walk file holds.** A line the walk file
  left out (`leftout:i:`) takes no event and is in no `cover` row
- **Events under 1,000 bp on one strand have no row.** A reader that needs
  them computes them from the walk file's tiles
- **The rows are exact:** breakpoints a base apart are two rows. Merging
  rows, pairing them, hiding rows under a number of haplotypes, stubs for
  events that leave a window, and labels are the reader's, by its own rule

## Example

`tests/data/walks-two-refs.gfa` with every node 1,000 times as long (nodes
1 to 6 of 6,000 bp, 7 of 3,000), built with `--walks --refs GRCh38 --tile
10000`. The walk file's haplotypes are `D#1`, `H#1`, `I#1` and `Q#0`,
numbered 0 to 3, and its tiles' extents are 0–12000, 12000–24000 and
24000–30000. `tests/events.rs` checks the unit:

```
#unit  GRCh38#0#chr  0  30000  events  .
GRCh38#0#chr  0      30000  cover  0,1,2,3
GRCh38#0#chr  0      24001  event  0      -  24000  -  0     0  0
GRCh38#0#chr  5999   12001  event  6000   +  12000  +  6000  0  3
GRCh38#0#chr  5999   18001  event  6000   +  18000  -  0     0  2
GRCh38#0#chr  5999   18001  event  6000   -  18000  +  0     0  2
GRCh38#0#chr  17999  18001  event  18000  +  18000  +  3000  0  1
```

The W lines, as in the [walk format's example](walks-format.md#example):

```
W  GRCh38  0  chr  0       30000   >1>2>3>4>5
W  Q       0  chr  0       30000   >1>6>3>4>5
W  H       1  h    100000  133000  >1>2>3>7>4>5
W  I       1  i    0       30000   >1<3<2>4>5
W  D       1  d    0       54000   >1>2>3>4>1>2>3>4>5
W  U       1  u    0       3000    >8>9
```

- D jumps from 4's end, 24,000, back to 1's start, 0: a departure record.
  The other way round has the lesser `leavePos`, so the row reads
  `0 - 24000 -`
- Q leaves at 1's end, 6,000, walks node 6 and rejoins at 3's start,
  12,000: a departure record, as 1 and 3 are in different tiles
- I's line, `>1<3<2>4>5`, turns twice: from 1's end to 3's end, and from
  2's start to 4's start. The two rows say I turns at 6,000 and 18,000.
  That I walks 6,000–18,000 in reverse is in its walk rows and not here
- H adds node 7, 3,000 bp, between 3 and 4, at 18,000: a route in tile
  10000
- All four haplotypes step a reference node in each of the three tiles,
  so `cover` is one row. U steps no reference node, so the walk file
  leaves it out and it is in no row

## Checks

- `tests/events.rs` builds walk files whose events reach 1 kb and checks
  every row: the example above, an event over a hole, a departure over
  missing bases, a strand switch under 1 kb, a haplotype that takes an
  event twice, routes in detail units, the same bytes on 1 and 8 threads,
  and the refusal of a file with revisited nodes or of another format
- [scripts/check-events.py](../scripts/check-events.py) recomputes every
  row of an events file from its walk file and compares the rows, their
  order, the header, the hash, the tables and the directory. It shares no
  code with the writer
- [scripts/broken-events.sh](../scripts/broken-events.sh) plants ten
  faults in an events file one at a time and fails unless
  `check-events.py` fails each: a dropped event, a shifted breakpoint, a
  changed haplotype, a dropped `*k`, `missingBp` zeroed, a small strand
  switch removed, a `cover` row dropped, two `cover` rows merged, a wrong
  hash and two rows swapped. `scripts/check-walks.sh`, which CI runs, runs
  it, and runs the writer and the checker on every walk fixture it builds
  that states `revisited:i:0`

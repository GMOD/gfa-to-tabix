# Events files

An events file sits beside a walk file of [format 8](walks-format.md). For
each reference sequence it holds which haplotypes step the reference, tile
by tile, and each place a path leaves the sequence and rejoins it by
1,000 bp or more, or on the other strand, with the haplotypes that take
it. A reader draws a whole chromosome from it without reading the walk
file's tiles.

`gfa-to-tabix events` writes one from the walk file alone. The walk file
does not change, and walk format 8 does not mention events files
([ADR 0019](adr/0019-an-events-file-beside-the-walk-file.md)).

```
gfa-to-tabix events hprc-v2.1-mc-grch38.GRCh38.walks.gz
  -> hprc-v2.1-mc-grch38.GRCh38.walks.gz.events.gz and .events.gz.idx
```

## The file at a glance

```
<walk file>.events.gz
  header      the walk file it was built from
  per reference sequence:
    coarse    the sequence's cover rows, then its event rows of 100 kb or more
    fine      its other event rows, where it has any
    table     where the two units' bytes are
  BGZF EOF block

<walk file>.events.gz.idx
  where the header and the tables are in the data file, and each sequence's length
```

The container is the walk file's: units of BGZF blocks, each unit after
the header starting with `#unit seq start end kind name`, a `table` unit per
sequence of `#entry` lines, and a directory of `#header`, sequence and
`#length` lines, as [Files and units](walks-format.md#files-and-units) and
[The directory](walks-format.md#the-directory) give them. Lines follow
[Text](walks-format.md#text).

- **Two units per reference sequence,** `#unit seq 0 <length> coarse .`
  and `#unit seq 0 <length> fine .`, where `length` is the walk file's
  length of the sequence. Every sequence of the walk file has a `coarse`
  unit, in the walk file's order. A sequence with no event row under
  100 kb has no `fine` unit
- **The table** lists the `coarse` unit, then the `fine` unit where there
  is one. The `#length` line states the same length as the table
- **A whole-chromosome view fetches the `coarse` unit alone;** a narrower
  window that draws events under 100 kb fetches `fine` too. Where it
  stops is the reader's choice. On the hosted GRCh38 file chr1's `coarse`
  unit is 44,095 bytes and its `fine` unit 292,741
- **Haplotypes are numbers:** a haplotype is the number of its `#haplotype`
  line in the walk file's header, counted from 0. The reference has no
  `#haplotype` line and is in no row's `haps`
- **A reader also reads the walk file's directory and header unit:** the
  directory for the hash, and the header unit for the haplotypes' names,
  how many there are, and the holes. Those are two requests more than
  the events file's own, and a graph track that reads the walk file makes
  them anyway

## Header

The header unit is one line. The directory's first line is the same line
with `bytes:i:` and the data file's length added last.

```
#events  walks:Z:545a221ac3925a11
```

`walks:Z:` names the walk file the events file was built from: FNV-1a 64,
offset basis `cbf29ce484222325` and prime `100000001b3`, over every byte of
the walk file's directory, the `.idx`, as stored, after any transfer
decoding, written as 16 lowercase hex digits. The hosted HPRC v2.1 MC
GRCh38 walk file's is `545a221ac3925a11`.

- **What the hash detects:** a change to any unit's offset or length in
  the walk data file, which the directory's tables and `bytes:i:` follow,
  and any change to a directory byte
- **What it does not detect:** a change to the walk file's rows that keeps
  every unit's length. Two walk files whose haplotypes' walks are swapped
  between two lines of one length can have byte-identical directories and
  different events (`tests/data/events-pair-a.gfa` and `-b.gfa`). Hosted
  names keep their bytes ([ADR 0016](adr/0016-format-8-is-frozen.md)), so
  a hosted pair does not drift that way

## Rows

Every line after the `#unit` line begins `seq start end kind`, 0-based and
half-open as in BED. A `coarse` unit holds the sequence's `cover` rows,
then its `event` rows of size 100,000 or more. A `fine` unit holds its
other `event` rows, size 1,000 to 99,999 and strand switches under 1,000.
A strand switch goes by its size like any other row.

### cover

```
seq start end cover haps
```

- **A haplotype is in a tile** where a path listed under its `#haplotype`
  line ([Header](walks-format.md#header)) has a `walk` or `abridged` row in
  the tile unit or in one of the tile's `detail` units
- **One row per run of consecutive tiles with the same haplotypes.**
  `start` is the first tile's start and `end` the last tile's end, as the
  walk file's `#entry` lines give them
- **Rows are in order of `start`.** They need not start at 0 or abut: a
  sequence with no tile over a stretch has no row there. A row can span a
  [hole](walks-format.md#header) between two of its tiles. Rows depend on
  the walk file's tile size
- **`haps`** lists the haplotypes in ascending order, comma-separated, or
  is `.` where no haplotype is in the tiles. No `cover` row has `*k`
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
piece, a departure record states the event. A path that leaves one
reference sequence for another and never returns has no row.

The breakpoints are the departure record's, boundaries between bases as a
BED `start` and `end` are: for a leave step along the reference, its node's
end; against it, its node's start; and the other way round for the rejoin
step.

| Column | Meaning |
|---|---|
| `leavePos` `leaveStrand` `rejoinPos` `rejoinStrand` | the two ends, the way round with the lesser `leavePos` (below) |
| `ownBp` | the bp of the path's own sequence between the ends, 0 for a direct jump. A departure's counts every base between the ends: on nodes of the path's own, on the reference's other sequences, and missing |
| `missingBp` | sequence the graph lacks: bases of the path's contig between two of its lines, part of `ownBp` |
| `haps` | the haplotypes that take the event, in ascending order. One that takes it `k` times, `k` above 1, is written `i*k`: `0,5,6*2` is haplotypes 0, 5 and 6, the last twice. `k` counts every path listed under the haplotype, each way round |

- **Two ways round:** an event read `leavePos leaveStrand rejoinPos
  rejoinStrand` is also `rejoinPos`, `rejoinStrand` flipped, `leavePos`,
  `leaveStrand` flipped. The row states the way round with the lesser
  `leavePos`; where the two are equal, `+ +` rather than `- -`. A `+ -` or
  `- +` event at one position reads the same both ways. A path that takes
  an event either way takes the same event
- **One event** is one `leavePos leaveStrand rejoinPos rejoinStrand ownBp
  missingBp`, whatever nodes the own sequence is on and whichever paths
  take it
- **Size** is the larger of `ownBp − missingBp` and (`rejoinPos −
  leavePos` less the bp of the holes between them)
- **Kept:** an event of size 1,000 or more has a row, and so does every
  event whose two strands differ, whatever its size. No other event has one
- **`start end`** is `leavePos − 1` to `rejoinPos + 1`, no less than 0 and
  no more than the sequence's length. It bounds the two breakpoints; for a
  strand switch or a `- -` row it states nothing about the reference
  between them
- **Unit:** a row of size 100,000 or more is in the `coarse` unit, and
  any other in the `fine` unit
- **Order:** in each unit, event rows are in order of `start`, then `end`,
  then their bytes

| Strands | The event |
|---|---|
| `+ +` | jumps forward from `leavePos` to `rejoinPos`, or adds `ownBp` at one point |
| `- -` | jumps back to reference before the point it left; what it walks there is in the walk rows |
| `+ -` | joins the sequence below `leavePos` to the sequence below `rejoinPos` |
| `- +` | joins the sequence above `leavePos` to the sequence above `rejoinPos` |

## Refusals and later additions

`gfa-to-tabix events` refuses:

- a walk file whose directory's first line or header unit's `#walks` line
  does not state `format:i:8`
- one whose directory's first line or header unit's `#walks` line does not
  state `revisited:i:0`
- a path with a `walk`, `abridged` or `departure` row listed under no
  `#haplotype` line

A reader:

- ignores a tag it does not know, on the header line or a row
- ignores a row of a kind it does not know
- refuses an events file whose `walks:Z:` is not the hash of the walk
  directory it holds

## What determines what

- **The event rows of a sequence** are determined by the walk file's `ref`,
  `nodes`, `route` and `walk` rows in that sequence's tiles and detail
  units, its `departure` rows, the header's `#haplotype` and `#hole` lines,
  the sequence's length and the floor of 1,000 bp, and nothing else
- **The unit an event row is in** is determined by its size and the
  boundary of 100,000 bp, and nothing else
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
- **A haplotype absent from a tile is not a deletion.** One that is in no
  `cover` row over a tile and takes no event over it has a line that ends
  there
- **No row counts the haplotypes at a base.** Neither a row's `cover` nor
  `cover` less the haplotypes of the events over a point is how many
  haplotypes follow the reference there: a haplotype can take a `+ +`
  event and also step the reference inside it, as many do in the hosted
  GRCh38 file ([ADR 0019](adr/0019-an-events-file-beside-the-walk-file.md#the-four-faults-the-spec-review-found-now-fixed))
- **No row marks a reversed stretch.** A `+ -` or `- +` row says its
  haplotypes turn there. Which stretch a path walks against the reference
  depends on the order a path takes its events in, which is in the walk
  file's rows and not here. A reader that pairs two switch rows into a
  reversed stretch states its own inference
- **`missingBp` is sequence the graph lacks.** An event with `missingBp`
  above 0 is a break in the graph's copy of the contig. It is not an
  insertion, and the reference between its breakpoints is not shown
  deleted. A strand switch with `missingBp` above 0 turns somewhere in
  those bases, not at the breakpoints
- **A row's `haps` are the haplotypes that take this change at exactly
  these breakpoints, strands, `ownBp` and `missingBp`,** not every
  haplotype that takes the change. One change often spans several rows: on
  chr1 of the hosted GRCh38 file, the 9,794 rows of size 10 kb or more
  fall into 2,726 groups of rows with the same breakpoints and strands and
  own lengths within 10% of each other. A reader that wants the carriers
  of a change unions rows by its own rule
- **Two events with the same `ownBp` may differ in sequence**
- **The rows count the lines the walk file holds.** A line the walk file
  left out (`leftout:i:`) takes no event and is in no `cover` row
- **Events under 1,000 bp on one strand have no row.** A reader that needs
  them computes them from the walk file's tiles
- **A matching `walks:Z:` does not prove the rows match the walk file's
  current rows:** it misses a change that keeps every unit's length
  ([Header](#header))
- **The rows are exact:** breakpoints a base apart are two rows. Merging
  rows, pairing them, hiding rows under a number of haplotypes, stubs for
  events that leave a window, and labels are the reader's, by its own rule

## Example

`tests/data/walks-two-refs.gfa` with every node 1,000 times as long (nodes
1 to 6 of 6,000 bp, 7 of 3,000), built with `--walks --refs GRCh38 --tile
10000`. The walk file's haplotypes are `D#1`, `H#1`, `I#1` and `Q#0`,
numbered 0 to 3, and its tiles' extents are 0–12000, 12000–24000 and
24000–30000. No event reaches 100 kb, so the `coarse` unit holds the
`cover` row alone. `tests/events.rs` checks the units:

```
#unit  GRCh38#0#chr  0  30000  coarse  .
GRCh38#0#chr  0      30000  cover  0,1,2,3
#unit  GRCh38#0#chr  0  30000  fine    .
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
  every row: the example above, an event over a hole, sizes against holes,
  a departure over missing bases, own bases on another reference sequence,
  a strand switch under 1 kb and at one position, a haplotype that takes
  an event twice either way round, a jump back, cover rows that skip
  stretches and span holes, rows of 100 kb or more in the `coarse` unit
  and the rest in the `fine` unit, routes in detail units, two walk files with
  one directory and different events, the same bytes on 1 and 8 threads,
  and the refusals
- [scripts/check-events.py](../scripts/check-events.py) recomputes every
  row of an events file from its walk file and compares the rows, their
  order, the header, the hash, the tables, the directory and the BGZF
  blocks. It shares no code with the writer
- [scripts/events-from-gfa.py](../scripts/events-from-gfa.py) computes the
  rows from a GFA alone, with no walk file, and
  [scripts/events-fuzz.sh](../scripts/events-fuzz.sh) compares them with
  the events files of random GFAs at four tile and abridging settings
- [scripts/broken-events.sh](../scripts/broken-events.sh) plants faults in
  an events file one at a time and fails unless `check-events.py` fails
  each, and checks that the writer and the checker refuse the broken walk
  files above
- `scripts/check-walks.sh`, which CI runs, runs the last two, and runs the
  writer and the checker on every walk fixture it builds that states
  `revisited:i:0`

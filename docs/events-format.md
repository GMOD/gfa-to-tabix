# Events files

An events file sits beside a walk file of [format 8](walks-format.md), so
that a reader can draw a whole chromosome without reading the walk file's
tiles. For each reference sequence it has two kinds of row, and the walk file's
lines:

- **`cover`:** which haplotypes step the reference, tile by tile
- **`event`:** a place where paths leave the sequence and rejoin it, and the
  haplotypes that do. It has a row when any of these holds: they skip 1,000 bp
  or more, they add 1,000 bp or more, or they rejoin on the other strand
- **[Lines](#lines):** each line of the walk file, without its small changes

`gfa-to-tabix events` writes the file from the walk file alone
([ADR 0019](adr/0019-an-events-file-beside-the-walk-file.md),
[ADR 0027](adr/0027-lines-in-the-events-file.md)).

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
    changes   each change that some line takes, once
    lines     each line, as the changes it takes
    table     where the units' bytes are
  BGZF EOF block

<walk file>.events.gz.idx
  where the header and the tables are in the data file, and each sequence's length
```

Rows of the [example](#example), with the columns aligned by spaces:

```
GRCh38#0#chr  0     30000  cover  0,1,2,3
GRCh38#0#chr  5999  12001  event  6000  +  12000  +  6000  0  3
```

| kind | what it is | columns from 5 |
|---|---|---|
| [`cover`](#cover) | the haplotypes in a run of tiles | `haps` |
| [`event`](#event) | one change and the haplotypes that take it | `leavePos leaveStrand rejoinPos rejoinStrand ownBp missingBp haps` |

The container is the walk file's: units of BGZF blocks, each unit after
the header starting with `#unit seq start end kind name`, a `table` unit per
sequence of `#entry` lines, and a directory of `#header`, sequence and
`#length` lines, as [Files and units](walks-format.md#files-and-units) and
[The directory](walks-format.md#the-directory) give them. Lines follow
[Text](walks-format.md#text).

- **Up to four units per reference sequence,** `#unit seq 0 <length> <kind> .`
  with `coarse`, `fine`, `changes` and `lines` for the kind, where `length` is the walk file's
  length of the sequence. Every sequence of the walk file has a `coarse`
  unit, in the walk file's order. A sequence with no event row under
  100 kb has no `fine` unit. Every sequence has a `changes` and a `lines`
  unit, or none does ([Lines](#lines))
- **The table** lists the `coarse` unit, then the `fine` unit where there
  is one, then `changes` and `lines` where the file has them. The `#length` line states the same length as the table
- **A whole-chromosome view fetches the `coarse` unit alone;** a narrower
  window that draws events under 100 kb fetches `fine` too. Where it
  stops is the reader's choice. On the hosted GRCh38 file chr1's `coarse`
  unit is about a seventh the size of its `fine` unit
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
#events  walks:Z:545a221ac3925a11  floor:i:1000  apart:i:50  nRuns:i:6964
```

| Tag | Meaning |
|---|---|
| `walks:Z:` | the walk file (below) |
| `floor:i:` | in a file with [lines](#lines), the bp from which every change of a line is there. The writer uses 1,000 |
| `apart:i:` | in a file with lines, changes with fewer than this many bp of reference between them were kept or folded away together. The writer uses 50 |
| `nRuns:i:` | in a file with lines, how many runs of N the walk file was built with: its own `nRuns:i:`. A walk file that states none was built with no list of gaps, and the tag is left out |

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

Every line of a `coarse` or `fine` unit after the `#unit` line begins
`seq start end kind`, 0-based and half-open as in BED. A `coarse` unit holds the sequence's `cover` rows,
then its `event` rows of size 100,000 or more. A `fine` unit holds its
other `event` rows, size 1,000 to 99,999 and strand switches under 1,000.
A strand switch goes by its size like any other row.

### cover

```
seq start end cover haps
```

| Col | Name | Type | Meaning |
|--:|---|---|---|
| 1 to 3 | `seq start end` | string, int, int | the run of tiles |
| 4 | `cover` | string | the kind of row |
| 5 | `haps` | int list | the haplotypes in those tiles; `.` for none |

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
  `leavePos` and `rejoinPos` count once. A record with `nBp:i:` is no event: the
  path has a gap in its assembly there, so what it has between the ends is not
  known ([N in an assembly](walks-format.md#n-in-an-assembly))

A route with no entry or no exit is no event: its piece starts or ends off
the reference there, and where the path rejoins the sequence in another
piece, a departure record states the event. A path that leaves one
reference sequence for another and never returns has no row.

The breakpoints are the departure record's, boundaries between bases as a
BED `start` and `end` are: for a leave step along the reference, its node's
end; against it, its node's start; and the other way round for the rejoin
step.

| Col | Name | Type | Meaning |
|--:|---|---|---|
| 1 to 3 | `seq start end` | string, int, int | the breakpoints and a base either side (below) |
| 4 | `event` | string | the kind of row |
| 5 | `leavePos` | int | one end, the lesser of the two positions |
| 6 | `leaveStrand` | `+` or `-` | its strand |
| 7 | `rejoinPos` | int | the other end |
| 8 | `rejoinStrand` | `+` or `-` | its strand |
| 9 | `ownBp` | int | the bp of the path's own sequence between the ends, 0 for a direct jump. A departure's counts every base between the ends: on nodes of the path's own, on the reference's other sequences, and missing |
| 10 | `missingBp` | int | sequence on no node in the walk file: bases of the path's contig between two of its lines, part of `ownBp` |
| 11 | `haps` | list | the haplotypes that take the event, in ascending order. One that takes it `k` times, `k` above 1, is written `i*k`: `0,5,6*2` is haplotypes 0, 5 and 6, the last twice. `k` adds up all the paths listed under the haplotype, whichever direction they take the event in |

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

## Lines

The `changes` and `lines` units hold each line of the walk file without its
small changes, so that a reader can draw a few haplotypes, or all of them,
over a whole chromosome. A **line** is a W or P line of the graph as the walk
file holds it, and a **stretch** is reference that a line reads on one strand
from one end to the other. A **change** is a place where a line leaves the
reference sequence and rejoins it, between two of its stretches: it skips
reference, adds bp of its own, does both, turns, or jumps back. Two stretches
on one strand with nothing skipped or added between them are one.

A file has both units for every sequence or for none. One that has them states
`floor:i:` and `apart:i:` in its [header](#header), and one that states neither
has none, as every file written before these units were added and as
`gfa-to-tabix events --no-paths` writes. A reader looks for `floor:i:`.

- **`changes`** lists each distinct change that some row of `lines` takes, once
- **`lines`** has a row for each line, with the numbers of the changes it
  takes in the order it takes them. The reference's own lines, which the walk
  file has as `ref` rows, have none
- **The two units follow each other** in the file, `changes` first, so one
  request reads both
- **Neither has bins.** A reader reads a sequence's pair whole. On the HPRC
  v2.1 file chr1's is 1.5 MB
- **Rows have no `seq start end kind`,** so tabix can't index them. The order
  is the one given below for each unit
- **A unit can have no row** after its `#unit` line: a sequence whose lines
  take no change, or that no line steps on
- **A later version may add tags** after the last column of a row, and a reader
  ignores those it doesn't know

### changes

```
dLeave strands dRejoin ownBp
```

| Col | Name | Type | Meaning |
|--:|---|---|---|
| 1 | `dLeave` | int | `leavePos` less the `leavePos` of the row before, or less 0 on the first row |
| 2 | `strands` | `++`, `+-`, `-+` or `--` | `leaveStrand`, then `rejoinStrand` |
| 3 | `dRejoin` | int | `rejoinPos` less `leavePos`, 0 or more |
| 4 | `ownBp` | int | the bp of the line's own between the two |

- **The four values** mean what they do on an [`event`](#event) row, with the
  same breakpoints, and the row states the same way round: the lesser
  `leavePos`, and `++` rather than `--` where the two are equal
- **Order:** by `leavePos`, `leaveStrand` with `+` first, `rejoinPos`,
  `rejoinStrand` with `+` first, then `ownBp`. No two rows are the same change
- **A change's number** is its row's, from 0. Numbers are of one sequence

### lines

```
path fragStart start end missingBp nBp leadBp tailBp enterPos strand exitPos changes foldedAt foldedAdded foldedSkipped
```

| Col | Name | Type | Meaning |
|--:|---|---|---|
| 1 | `path` | string | the walk file's `path`. Its haplotype is the `#haplotype` line it is [listed under](walks-format.md#header) |
| 2 | `fragStart` | int | where the line starts on its contig, the walk file's `fragStart` |
| 3, 4 | `start end` | int, int | the part of the contig that the row is of: the whole line, but for one that [steps on several sequences](#a-line-on-several-sequences) |
| 5 | `missingBp` | int | the bases missing between the contig's row before this one and this row ([Breaks](#breaks-between-lines)); `.` on the contig's first row of the sequence |
| 6 | `nBp` | int | how many of those are N; `.` where `missingBp` is |
| 7 | `leadBp` | int | the line's own bp before its first stretch |
| 8 | `tailBp` | int | its own bp after its last stretch |
| 9 | `enterPos` | int | where its first stretch begins: the stretch's start on `+`, its end on `-` |
| 10 | `strand` | `+` or `-` | the first stretch's strand |
| 11 | `exitPos` | int | where its last stretch stops: the stretch's end on `+`, its start on `-` |
| 12 | `changes` | int list | the changes it takes, in the line's order; `.` for none |
| 13 | `foldedAt` | int list | where small changes were folded away; `.` for nowhere |
| 14 | `foldedAdded` | int list | the bp that those added, an item for each of `foldedAt`'s |
| 15 | `foldedSkipped` | int list | the bp of reference that those skipped, likewise |

- **A `changes` item** is twice the change's number less that of the item
  before, or less 0 for the first, plus 1 where the line takes the change the
  other way round. This is the walk file's
  [choice token](walks-format.md#walk): with `t` an item, the number goes up by
  `t` divided by 2 and rounded down, and the line takes it the other way round
  where `t` is odd. Items can be negative. A change that reads the same both
  ways has an even item
- **The other way round,** a line leaves at `rejoinPos` on `rejoinStrand`
  flipped, and rejoins at `leavePos` on `leaveStrand` flipped
- **A `foldedAt` item** names a stretch that the row leaves whole and the walk
  file does not: 0 is the one before the first change, and `k` the one after
  the row's `k`th change. Each is stated less the item before it, or less 0
  for the first, so items after the first are 1 or more
- **`foldedAdded` and `foldedSkipped`** are sums over the changes folded away
  in that stretch. A single base that differs adds 1 and skips 1. In each item
  listed at least one of the two is above 0
- **Order:** rows are in order of `enterPos`, then `path` in bytes, then
  `start`

A reader walks a row like this. It starts at `enterPos` on `strand`, at
`start + leadBp` on the contig. Each change ends the stretch it is on, at the
position the change leaves, and starts the next where the change rejoins, on
that strand and `ownBp` further on the contig. The last stretch stops at
`exitPos`. A stretch takes on the contig the reference between its ends, less the
[holes](walks-format.md#header) there, plus `foldedAdded` less `foldedSkipped`.
So the place on the contig is exact at each change, and `tailBp` after the last
stretch it is `end`. Inside a stretch with something folded away it is not
known better than by those two numbers.

### What is folded away

A row's changes are the walk file's, with their exact breakpoints, strands
and `ownBp`. Those of `floor:i:` bp or more are all there, and none is made
up. Smaller ones are there where a fold at `floor` needs them. In full:

- **The rows of a walk** are the contig's rows that a reader can
  [join](#breaks-between-lines) one to the next. The rule goes by all of their runs
  together, since a fold is of what a reader joins
- **A run** is stretches of a row that follow each other on one strand, each
  starting where the last stopped or further on along that strand. A change
  between two runs, a turn or a jump back, is kept
- **A group** is changes of one run with fewer than `apart:i:` bp of reference
  read between each and the next. It is kept whole or folded away whole
- **A group is kept** where any of these holds:
  - its changes add `floor` bp or more together, or skip that many
  - some run of the walk starts or ends less than `apart` bp from the group,
    which reaches from where its first change leaves the reference to where its
    last rejoins it, and is a point for one change that skips nothing. So that
    start or end is above the group's lower end less `apart`, and below its upper
    end plus `apart`
  - another run of the walk on the same strand starts below the group's upper end
    and stops above its lower end, whether or not it skips what the group does.
    For a group that is a point, that run has the point inside it and not at
    either end
  - it is the group beside a place where a fold can cut its run, which another
    run of the walk on the same strand gives. The place lies inside the run, not at
    either end, and the group is one of these, in the contig's order:
    - the last that the run reaches before the place where an earlier run stopped
    - the first that the run leaves after the place where a later run begins
- **"Beside"** is for every such place and every pair of runs, whether or not they
  are next to each other in the walk, and whether or not another clause keeps that
  group too. A run on `-` goes down the reference, so "before" is above there. A
  run reaches a group at the group's end that it comes to first and leaves it at
  the other. So a group with the place inside it is both, and the second clause
  keeps it already
- **Holes** count for nothing in any of these lengths and comparisons, as if
  the reference had been joined where one was

A fold at `floor` bp or more that takes changes under `apart` bp apart as one
then has the changes that a fold of the walk file has. A reader refuses to fold
at less than `floor`, or with another `apart`.

**Why the group beside a cut.** Where a row jumps back on one strand, a fold
passes the reference between the place it jumps to and the place it jumped from
once. It cuts that part off the later of the two runs, or off the earlier one
when it reads the row from its end, and the bp cut off count in the jump. A stretch
that is cut has its `foldedAdded` and `foldedSkipped` in the part that stays,
since the group beside the cut is kept. The stretches before that group go whole, with
their own. A fold drops runs shorter than the bp it folds at, so two runs can come to
be next to each other that are not in the row.

**A fold is of a row, or of rows joined.** A reader can fold each row as a walk of its
own, as it folds each line of the walk file. It can also join rows that follow each
other on the contig, but for those that [must stay apart](#breaks-between-lines), and
fold them as one. A row has what either needs. A reader that folds away more itself, for
a fold at more than `floor`, has to go by the runs of all the rows it will join.

**A fold needs the folded-away bp too.** A stretch between two kept changes can
lie inside one variant of the fold, as a turned stretch does, and the bp folded
away in it count in that variant's. A fold that groups the haplotypes at one
place by their bp, as graph-fold does, makes wrong groups without them. So a
reader gives its fold the `foldedAdded` and `foldedSkipped` of each stretch. For
a fold that takes no such totals, one way is to put them back as made-up
changes under `floor`, `apart` bp or more from each other and from the stretch's
ends, which the fold takes out again. A reader doesn't return those as the
line's changes. Where a window cuts a stretch, how much of the two lies inside
the window is not known.

### Breaks between lines

A contig is often in several lines. Where the graph's assemblies have a run of
N, the walk file [ends a line there](walks-format.md#n-in-an-assembly). The
two units have no change for what lies between two lines. The row of the later
line states it:

- **The row before** is the contig's row with the next lower `start` in the
  same unit, wherever it stands in it
- **`missingBp` and `nBp`** are those of the walk file's `departure` record from
  the last stretch of the row before to the first stretch of this one, with
  0 for a record that has no `nBp:i:`. Both are 0 where there is no record,
  since the line goes on where the other stopped
- **The rest of the record** follows from the two rows. It leaves at the
  earlier row's `exitPos`, on its last strand, and rejoins at this one's
  `enterPos` on `strand`. Its `ownBp` is this row's `start + leadBp` less the
  earlier row's `end - tailBp`
- **A reader doesn't join two rows where `nBp` is above 0.** What lies between
  them is a gap in the assembly, and its length is often a placeholder
- **Nor where `missingBp` is above 0 and the later row reads on further along:** both
  are on one strand there, and its `enterPos` is above the earlier row's `exitPos`,
  or below it on `-`. The haplotype has bases there that the graph lacks. Joined, the
  two would read as a deletion of the reference between them, which nobody knows of
- **`nRuns:i:`** in the header is the walk file's own. Without it the walk file
  was built with no list of gaps, and a change inside a line can be a gap in
  the assembly, here as in the walk file. So can one from a walk file of
  gfa-to-tabix 6.7.0, which stated the tag and ended no line at a gap inside it

### A line on several sequences

A line can step on two sequences of the reference. Each sequence then has a row
for each part of the line that steps on it alone, as the walk file's pieces with
consecutive numbers, and `start end` is that part of the contig. The rows of one
line have its `fragStart`. Where a line goes to another sequence and comes back,
the later row's `missingBp` and `nBp` are 0, and what it read on the other sequence
is on the contig between the `end` of the one row and the `start` of the other.

### What a reader may say of the lines

- **A skip is not by itself a loss.** A graph can have a haplotype skip a
  stretch that its own contig has near by, turned round or further on. Where
  the graph has a [list of moved copies](moved-copies.md), a reader hands it to
  its fold, as it does for a walk file. The list is matched by where a haplotype
  leaves and rejoins the reference, and each change here has the walk file's
  exact places. If the list can't be read, the reader says so to its fold
- **The lines are not confirmed by anything outside the graph,** also in a file
  whose `event` rows are. A hosted file can hold only the events that an outside
  call set confirms, beside the lines of the whole walk file. So a reader never
  presents a change of a line as confirmed
- **A stretch is not a claim that a haplotype has every base of it.** A reader
  can say how many bp were folded away in it and not where. The small changes are
  in the walk file
- **Two haplotypes with one change** leave and rejoin at the same places with as
  many bp of their own, and can differ in every one of those bases
- **There are no node ids, bases, counts or forms** here. Those are in the walk
  file

### Example of the lines

`tests/data/events-lines.gfa`, whose reference is nodes 1 to 5 of 5,000, 1,
4,999, 2,000 and 8,000 bp, beside node 6 of 1 bp and node 7 of 300. Built with
`--walks --refs REF --gaps tests/data/events-lines.gaps.bed`, whose one gap is
between C's lines. `tests/events.rs` checks the units:

```
W  REF  0  chr  0      20000  >1>2>3>4>5
W  A    1  a    0      18000  >1>6>3>5
W  B    1  b    0      18000  <5<3<2<1
W  C    1  c    0      10000  >1>2>3
W  C    1  c    10100  18100  >5
W  D    1  d    500    20800  >1>2>3>4>7>5
W  E    1  e    0      20000  >1>2>3<4>5
```

```
#events  walks:Z:…  floor:i:1000  apart:i:50  nRuns:i:1

#unit  REF#0#chr  0  20000  changes  .
10000  ++  2000  0
0      +-  2000  0
0      -+  2000  0
#unit  REF#0#chr  0  20000  lines    .
A#1#a  0      0      18000  .    .    0  0  0      +  20000  0    0  1    1
C#1#c  0      0      10000  .    .    0  0  0      +  10000  .    .  .    .
D#1#d  500    500    20800  .    .    0  0  0      +  20000  .    0  300  0
E#1#e  0      0      20000  .    .    0  0  0      +  20000  2,2  .  .    .
C#1#c  10100  10100  18100  100  100  0  0  12000  +  20000  .    .  .    .
B#1#b  0      0      18000  .    .    0  0  20000  -  0      1    .  .    .
```

- The changes are all at 10,000 and 12,000, where node 4 starts and ends: 0
  skips node 4, 1 turns onto it from below and 2 turns off it. So the second
  and third rows have a `dLeave` of 0
- A takes change 0. Node 6 in place of node 2 is a change of 1 bp, which is
  folded away before change 0: 1 bp added and 1 skipped. A's first stretch is
  0-10000 of the reference, and 10,000 - 1 + 1 bp of the contig
- B reads the reference from 20,000 down to 0 and takes change 0 the other way
  round, so its item is 0 × 2 + 1
- C has two lines and takes no change. The second row's `missingBp` and `nBp`
  say that the 100 bp between them are all N. So C has a gap there, and is not
  shown to skip node 4
- D has 300 bp of its own at 12,000, under the floor. They are folded away in the
  only stretch it has, and 20,000 + 300 bp is what the contig has from 500 to
  20,800
- E takes change 1, then change 2: the items are 2 × (1 − 0) and 2 × (2 − 1)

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
- ignores a row of a kind it does not know, in a `coarse` or `fine` unit
- ignores a unit of a kind it does not know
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
- **The `changes` and `lines` rows of a sequence** are determined by the walk
  file's lines on it, their `departure` records from one line to another, the
  `#hole` lines, `floor` and `apart`, and nothing else. The walk file's tile
  size and what it abridged do not change them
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
  depends on the order a path takes its events in, which the `lines` unit and
  the walk file's rows give. A reader that pairs two switch rows into a
  reversed stretch states its own inference
- **`missingBp` is sequence the walk file lacks.** An event with `missingBp`
  above 0 is a break in its copy of the contig. It is not an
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
- **A skip is not by itself a loss,** in an event row or a line
  ([What a reader may say of the lines](#what-a-reader-may-say-of-the-lines))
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
`cover` row alone. `tests/events.rs` checks the units. The `changes` and `lines`
units are left out here ([their example](#example-of-the-lines)):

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

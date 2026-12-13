# Walk files by example

On this page we read one small walk file line by line and explain every
number shown. [Walk files in brief](walks-format-in-brief.md) is a short
summary of the format, and the [specification](walks-format.md) is the
authority where this page simplifies.

## The example graph: a 90 bp reference and four more haplotypes

[walks-example.gfa](figures/walks-example.gfa) has a 90 bp reference of
nine 10 bp nodes, and four more haplotypes:

```
W  GRCh38  0  chr1  0  90  >1>2>3>4>5>6>7>8>9
W  CHM13   0  chr1  0  87  >1>2>3>4>10>6>7>8>9
W  HG002   1  chr1  0  90  >1>2>3>4>5>6>7>8>9
W  HG002   2  chr1  0  40  >1>2>8>9
W  HG003   1  chr1  0  80  >1>2>3>4>6>7>8>9
```

Each `>4` is a step: node 4, walked forward.

- `CHM13#0` takes node 10, which is 7 bp, in place of node 5
- `HG002#1` follows the reference
- `HG002#2` goes from node 2 straight to node 8, so it lacks nodes 3 to 7
- `HG003#1` goes from node 4 straight to node 6, so it lacks node 5

```bash
gfa-to-tabix walks-example.gfa --walks --refs GRCh38 --tile 30 -o example
```

The command writes two files, the walk data file and its `.idx`:

```
example.GRCh38.walks.gz
example.GRCh38.walks.gz.idx
```

gfa-to-tabix cuts the paths into tiles of 30 bp and names each tile by where
it starts, counting from 0. We follow what a viewer fetches to draw
chr1:31-60: tile 30, and the `departures` unit beside it, which is there
because `HG002#2` goes from node 2 straight to node 8, over the whole tile.

![The example's walk file, example.GRCh38.walks.gz, marked a walk file and not Tabix, as three tiles in a row, tile 0, tile 30 and tile 60, each with its region, chr1:1-30, chr1:31-60 and chr1:61-90, and its three reference nodes of GRCh38#0, 1 to 3, 4 to 6 and 7 to 9. Under the nodes the four haplotypes run as lanes on through all three tiles: HG002#1 a solid line, HG003#1 dashed over node 5, HG002#2 dashed from the end of node 2 to the start of node 8, right across tile 30, and CHM13#0 dipping to its own node 10 under node 5. Under each tile hangs its departures unit, outlined in HG002#2's colour and naming it, holding node 2, a dashed link and node 8. Tile 30 and its departures unit are lit yellow under chr1:31-60, labelled fetched to draw chr1:31-60](figures/walks-example.svg)

## The file is a series of separately compressed units

`zcat example.GRCh38.walks.gz` prints the whole file as tab-separated text,
in which `.` in a column means empty. The file has a table of byte ranges
and no Tabix index, so `tabix` doesn't read it.

gfa-to-tabix compresses the file unit by unit, so a viewer can fetch one
unit and gunzip it without the others. The strip in the figure under
[Reading one region](#reading-one-region-the-idx-then-the-table-then-one-range-request) shows the units in file order,
each as wide as its bytes:

- **The header** names the reference and lists the other haplotypes
- **A tile** has the paths through one stretch of the reference. Each
  reference step lies whole in the tile it starts in, so a tile's stretch
  can run past the next cut
- **A `departures` unit** has the `departure` rows of one stretch of the
  reference, and is in the file only where there is such a row. `HG002#2`'s
  row is over all three tiles, so this file has three of these units, each
  over a stretch of one tile. In a file with long departures some
  stretches are 8, 64 or 512 tiles long, so a region can overlap several
  of these units
- **The table** lists the byte range of every tile and `departures` unit of
  one chromosome

The header of example.GRCh38.walks.gz starts with its `#walks` line of
[tags](walks-format.md#header), among them the format number and the tile
length:

```
#walks  format:i:8  tile:i:30  revisited:i:0  stay:i:311  abridge:i:1000000  abridgebytes:i:3000000  graph:Z:70d8c1beaf38b335  leftout:i:0
#reference  GRCh38
#haplotype  CHM13#0
#haplotype  HG002#1
#haplotype  HG002#2
#haplotype  HG003#1
```

## Reading one region: the `.idx`, then the table, then one range request

A viewer starts from the `.idx`, which holds the byte range of the header
and of each chromosome's table, as an offset and a length, and each
chromosome's length in bp on the `#length` line after it. Its first line
is the header's `#walks` line with `bytes:i:`, the data file's length,
added:

```
#walks  format:i:8  tile:i:30  revisited:i:0  stay:i:311  abridge:i:1000000  abridgebytes:i:3000000  graph:Z:70d8c1beaf38b335  leftout:i:0  bytes:i:1077
#header        0    175
GRCh38#0#chr1  898  151
#length        GRCh38#0#chr1  90
```

A viewer finds a region's bytes in two lookups. The small `.idx` holds the
byte range of each chromosome's table in the data file, and the table,
after that chromosome's units, lists the stretch and the byte range of
each unit. The viewer reads the `.idx` and the table once, when it opens
the file, then fetches the units over a region, here tile 30 and its
departures unit, in one range request.

![example.GRCh38.walks.gz, marked a walk file and not Tabix, drawn as a strip of its units in file order, the width of a unit its size in bytes: header, tile 0, departures, tile 30, departures, tile 60, departures, table and EOF. Step 1: a box for example.GRCh38.walks.gz.idx, which says where chr1's table is in bytes, points at the table's segment of the strip. That segment opens out below into a table with the columns chr1, unit and bytes, and a row for tile 0, tile 30 and tile 60 and for the departures unit beside them. Step 2: the region chr1:31-60 points into the table and lights its two rows for 31-60, tile 30 and departures. Step 3: those rows point back at tile 30 and its departures unit in the strip, lit and labelled one request with their byte range](figures/walks-read.svg)

The viewer reads the header, for the list of haplotypes, and the table of
the chromosome it shows. The table lists the units of chr1:

```
#unit   GRCh38#0#chr1  0   90  table       .
#entry  GRCh38#0#chr1  0   30  tile        0   175  122
#entry  GRCh38#0#chr1  0   30  departures  .   297  100
#entry  GRCh38#0#chr1  30  60  tile        30  397  154
#entry  GRCh38#0#chr1  30  60  departures  .   551  101
#entry  GRCh38#0#chr1  60  90  tile        60  652  145
#entry  GRCh38#0#chr1  60  90  departures  .   797  101
```

An `#entry` line has, for one unit, the stretch of chr1 it covers, its
kind, its name, and then its byte offset and its length in the `.gz` file.
The name of a tile is the position it was cut at, and the other units have
none.

To draw chr1:31-60, which is 30 to 60 in the file's 0-based coordinates:

- The viewer picks the entries that overlap 30 to 60, which are the `tile`
  and `departures` entries of `30 60`
- The tile and the `departures` unit are adjacent in the file, so one
  request fetches both, from the offset of the first to the end of the
  second

## The ten lines of tile 30 and its `departures` unit, gunzipped

Gunzipped, the two units are these ten lines:

```
#unit  GRCh38#0#chr1  30  60  tile  30
GRCh38#0#chr1  30  60  ref        GRCh38#0#chr1  0  30  1  3  8,2,2  10,10,10  .
GRCh38#0#chr1  30  60  nodes      10  7
GRCh38#0#chr1  30  60  route      8  .  4
GRCh38#0#chr1  30  60  route      -4  12  -8
GRCh38#0#chr1  30  60  walk       CHM13#0#chr1   0  30  1  3  8  2
GRCh38#0#chr1  30  60  walk       HG002#1#chr1   0  30  1  3  8  .
GRCh38#0#chr1  30  60  walk       HG003#1#chr1   0  30  1  2  8  0
#unit  GRCh38#0#chr1  30  60  departures  .
GRCh38#0#chr1  10  80  departure  HG002#2#chr1   20  0  0  20  +  1  70  +  1  .
```

In these lines a step is written as twice its node id, and a later number
in a list is written as a difference from the one before; the sections
below decode each line. Decoded, the `ref` row and each detour's `route`
row appear once in the tile, and each `walk` row points at the row its
haplotype follows.

![Tile 30 of example.GRCh38.walks.gz, marked a walk file and not Tabix, chr1:31-60, in two columns. On the left, headed written once: the ref row, drawn as nodes 4, 5 and 6; the nodes row, node 10, 7 bp; route 0, node 4, a dashed link and node 6; and route 1, nodes 4, 10 and 6. On the right, headed a row per haplotype, the walk rows, level with the row they point at and joined to it by an arrow: HG002#1, follows ref; HG003#1, route 0; CHM13#0, route 1. A dashed empty row for HG002#2 says no node in tile 30: see departures, and under the tile sits its departures unit, outlined in HG002#2's colour and naming it](figures/walks-rows.svg)

In the last line, the `departure` row, `HG002#2` leaves the reference at
20 and rejoins it at 70, with no sequence between leaving and rejoining.
The row's `10 80` is wider than its unit's `30 60`, because a row's
`start end` is the stretch of the reference that the row covers, whatever
unit holds it.

## Every row starts with `seq start end kind`

Every row starts with the same four columns, `seq start end kind`:

- **`seq`** is the reference sequence, named `sample#haplotype#contig`.
  `GRCh38#0#chr1` is the line `W GRCh38 0 chr1`
- **`start end`** is the stretch of that sequence the row is about, 0-based
  and half-open as in BED, so chr1:31-60 is `30 60`
- **`kind`** is `ref`, `nodes`, `route`, `walk` or `departure`

Each row has its position, so `zcat` and `awk` can filter the rows of any
region.

- **Row order:** a tile has its `ref` row, then `nodes`, `route` and
  `walk` rows. It has `nodes` and `route` rows only where one of its `walk`
  rows takes a route, so tiles 0 and 60 of this file have neither
- **`#unit` lines:** a `#unit` line starts each unit after the header, with
  `seq start end`, then the unit's kind, `tile`, `departures` or `table`,
  then its name. A `departure` row refers to a tile by its name
- **Pieces:** gfa-to-tabix cuts a W line into pieces, each a run of the
  line's steps in one tile, with a step on that tile's reference. A `ref`
  row or a `walk` row is one piece

## Steps as numbers: twice the node id, plus 1 if reversed

In a W line a step is `>4` or `<4`, which is node 4 forward or reversed.
In a row a step is one number, which the specification calls a handle:
twice the node id, plus 1 if the step is reversed. `>4` is `8` and `<4` is
`9`.

In a list of steps, each number after the first is a difference from the
node id before it: twice the difference, plus 1 if the step is reversed.
Commas separate the steps of a list inside one column.

| Written | Read as |
|---|---|
| `8,2,2` | `>4`, then one id up to `>5`, then one id up to `>6` |
| `8,12,-8` | `>4`, then six ids up to `>10`, then four ids down to `>6` |
| `9,3` | `<4`, then one id up and reversed, `<5` |

To read a number, halve it and round down, toward minus infinity. The half
is the id, or the difference in ids, and a remainder of 1 means reversed.
`-15` halves to −8 with a remainder of 1, so it is eight ids down,
reversed.

## `ref`: the reference through the tile

```
GRCh38#0#chr1  30  60  ref  GRCh38#0#chr1  0  30  1  3  8,2,2  10,10,10  .
```

| Column | Here | Meaning |
|---|---|---|
| `path` | `GRCh38#0#chr1` | the W line this row is a piece of |
| `fragStart` | `0` | where that W line starts on its contig, as the W line's start column gives it |
| `hapOffset` | `30` | the position on the path's contig where this piece starts, counted from the start of the contig. Here it equals `start`, because the row is a piece of the reference |
| `piece` | `1` | the number of this piece along its W line, counted from 0. Piece 0 is in tile 0 |
| `nsteps` | `3` | the number of steps in the piece |
| `steps` | `8,2,2` | the steps, `>4 >5 >6` |
| `lengths` | `10,10,10` | the length of each step's node in bp, written as it is |
| `passes` | `.` | how many times the reference passes each node, as a list. `.` stands for a list of ones, as here. A reference passes a node twice only in [a graph that merges repeats](#cases-the-example-lacks-and-where-each-is-explained) |

## `nodes` and `route`: each detour, listed once

```
GRCh38#0#chr1  30  60  nodes  10  7
GRCh38#0#chr1  30  60  route  8  .  4
GRCh38#0#chr1  30  60  route  -4  12  -8
```

The `nodes` row has two columns, `ids` and `lengths`, for the nodes off
the reference that the tile's routes visit: node 10 is 7 bp.

- A node has no strand, so the row holds the id itself, `10`, where a step
  on node 10 is `20`
- With several nodes, each later id is its difference from the one before,
  and the lengths are written as they are: `10,2,1` and `7,4,9` are nodes
  10, 12 and 13, of 7, 4 and 9 bp
- The lengths of the reference's nodes are in the `ref` row

A `route` row has three columns:

| Column | Meaning |
|---|---|
| `entry` | the step on the reference where the detour leaves |
| `interior` | the steps off the reference. Commas separate several, and `.` is none |
| `exit` | the step on the reference where the detour returns |

The first number of a `route` row is a difference from the last step of
the `route` row above it. Read the `route` columns of a tile left to right
and top to bottom as one list, skipping `.`. Here the list is
`8,4,-4,12,-8`, so the `-4` that starts the second row counts from the `>6`
that ends the first:

| Row | Numbers | Steps | The detour |
|---|---|---|---|
| route 0 | `8 . 4` | `>4`, then two ids up to `>6` | from node 4 straight to node 6, with nothing between |
| route 1 | `-4 12 -8` | two ids down to `>4`, six up to `>10`, four down to `>6` | from node 4 through node 10 to node 6 |

- A tile's routes are numbered from 0 in the order of their rows
- A tile has one row for a detour however many haplotypes take it
- A route with `.` for its interior goes straight from its entry to its
  exit, as a deletion that starts and ends inside the tile does

## `walk`: a haplotype as the routes it takes

```
GRCh38#0#chr1  30  60  walk  CHM13#0#chr1  0  30  1  3  8  2
GRCh38#0#chr1  30  60  walk  HG002#1#chr1  0  30  1  3  8  .
GRCh38#0#chr1  30  60  walk  HG003#1#chr1  0  30  1  2  8  0
```

The first five columns after `walk` are those of a `ref` row: `path`,
`fragStart`, `hapOffset`, `piece` and `nsteps`. Two more follow:

| Column | Meaning |
|---|---|
| `startHandle` | the piece's first step on the reference, as the step's number. Here `8` is `>4` |
| `choices` | the routes the piece takes, in order, or `.` for none |

`choices` lists route numbers the way `steps` lists node ids: twice the
difference from the route number before it, plus 1 if the piece travels
the route backwards, from its exit to its entry with each step reversed.
Each `walk` row's list starts afresh, with its first number counted from
route 0.

| Written | Read as |
|---|---|
| `0` | route 0 |
| `2` | route 1 |
| `2,2` | route 1, then route 2 |
| `3` | route 1, travelled backwards |

A reader rebuilds the piece from the tile's `ref` and `route` rows:

- Start on `startHandle` and follow the reference one step at a time
- At the entry of the next route in `choices`, take the route's interior
  and continue from its exit
- Stop after `nsteps` steps, which counts every step of the piece, on the
  reference or off it

Every piece in the example runs forwards, but a piece that walks the
reference's nodes in reverse follows the `ref` row backwards;
[Decoding a walk row](walks-format.md#decoding-a-walk-row) has the rule in
full.

| Haplotype | `nsteps` | `choices` | Steps |
|---|---|---|---|
| `CHM13#0` | 3 | `2`, route 1 | `>4 >10 >6` |
| `HG002#1` | 3 | `.`, no route | `>4 >5 >6`, the reference's steps |
| `HG003#1` | 2 | `0`, route 0 | `>4 >6` |

### A W line is cut into pieces by tile

gfa-to-tabix numbers a W line's pieces along the line from 0. Two rows of
tile 60:

```
GRCh38#0#chr1  60  90  walk  CHM13#0#chr1  0  57  2  3  14  .
GRCh38#0#chr1  70  90  walk  HG002#2#chr1  0  20  1  2  16  .
```

- `CHM13#0` has pieces 0, 1 and 2, in tiles 0, 30 and 60. Piece 2 starts
  on `>7` at 57 on CHM13's contig, where the reference is at 60, because
  node 10 is 3 bp shorter than node 5
- `HG002#2` has pieces 0 and 1, in tiles 0 and 60, and none in tile 30.
  Piece 1 starts on `>8`, partway through the tile, at 20 on its contig
- A `walk` row's `start end` is the stretch of the reference its piece
  covers, so the second row has `70 90`
- A piece's steps on the reference are all in its tile
- A line that leaves a tile and comes back can have two pieces there. A
  reader joins the pieces it has of a line in order of `piece`

## `departure`: a path that leaves in one tile and rejoins in another

`HG002#2` has no `walk` row in tile 30, because a `walk` row needs a step
on the tile's reference and `HG002#2` has none there. A viewer that read
tile 30's rows alone would draw chr1:31-60 without it. The `departure` row
holds where the path went:

```
GRCh38#0#chr1  10  80  departure  HG002#2#chr1  20  0  0  20  +  1  70  +  1  .
```

The row's `start end`, `10 80`, runs from the start of node 2, the last
reference node before the path leaves, to the end of node 8, the first after it
rejoins, and a copy sits in the `departures` unit beside the tiles that stretch
touches. The copy beside tile 30 comes in the same request, so the viewer draws
`HG002#2` crossing the region. The row holds positions and no node ids;
the ids of nodes 2 and 8 are in the `ref` rows of tiles 0 and 60.

![Top: the reference nodes 1 to 9 of GRCh38#0 along chr1, 0 to 90, with chr1:31-60 shaded and nodes 2 and 8 outlined in HG002#2's colour. HG002#2's lane runs to a dot at 20, dashed to a dot at 70, and on. Under it, its departure row as a bar from 10 to 80, from the start of node 2 to the end of node 8, holding the row's text with 10 80, departure, HG002#2#chr1, 20 and 70 in bold. Lines run from the bar into the three departures units, outlined in HG002#2's colour and naming it, in a row of the file's units under their tiles, a tile and a departures unit under tile 0, tile 30 and tile 60; tile 30 and its departures unit are lit. Bottom: chr1:31-60 drawn twice, nodes 4, 5 and 6 with lanes for HG002#1, HG003#1, HG002#2 and CHM13#0. Headed without the departure row, HG002#2's lane is empty and says no row in tile 30. Headed with the departure row, it is a dashed line across the view, from 20 to 70, and an arrow runs to it from the lit departures unit](figures/walks-departure.svg)

| Column | Here | Meaning |
|---|---|---|
| `start end` | `10 80` | from the start of the last reference node before the path leaves, node 2, to the end of the first after it rejoins, node 8. A viewer that shows either node gets the row |
| `path` | `HG002#2#chr1` | the W line, or all the W lines of its contig taken as one path |
| `hapStart` | `20` | the position on the path's contig where it leaves the reference, as `hapOffset` is a position on the contig. It is 20 on the reference too, because `HG002#2` matches the reference up to there. The two differ on a path whose earlier sequence is longer or shorter than the reference's, as `CHM13#0`'s is after node 10 |
| `ownBp` | `0` | the bp the path has between leaving and rejoining. 0 is a jump straight from node 2 to node 8 |
| `missingBp` | `0` | the part of `ownBp` that lies in a gap between two W lines of the contig, which is sequence the graph lacks. 0 for a contig that is one W line |
| `leavePos` `leaveStrand` | `20` `+` | the path leaves the reference at 20, walking forward along it |
| `leavePasses` | `1` | how many times the reference passes the node the path leaves from. It is a number in every row, where `passes` can be `.` |
| `rejoinPos` `rejoinStrand` | `70` `+` | the path rejoins the reference at 70, walking forward along it |
| `rejoinPasses` | `1` | the same count for the node it rejoins on |
| `ownTiles` | `.` | the names of the tiles whose `walk` rows have the path's steps between the two positions, with commas between. Empty here, since `ownBp` is 0 |

- **Which paths have a `departure` row:** a path that leaves the reference
  in one piece and rejoins it in another, nearly always a piece in another
  tile. A path that follows the reference from one tile into the next has
  none, and neither has a path that leaves the reference and never
  rejoins it
- **What a viewer draws:** from this row alone, a viewer of chr1:31-60
  draws `HG002#2` crossing the whole region with no nodes, since it left
  at 20 and rejoins at 70
- **Where the row is:** gfa-to-tabix copies the row into a `departures`
  unit over every tile that the row's `start end` touches, which is all
  three in this file. A viewer whose region overlaps 10 to 80 gets the row
  with its tiles, and keeps one copy if it fetched several. Where the row
  touches many tiles, units over longer stretches hold it in place of one
  per tile, so a viewer fetches the `departures` units that overlap its
  region, whatever their length
- **A detour inside one tile has no `departure` row,** because the tile's
  `route` and `walk` rows show it, as they show `CHM13#0`'s and `HG003#1`'s

## Left out of a walk file: bases, links no path takes and paths off the reference

- **Bases:** the rows have node ids and lengths. `--sequences` adds the
  bases to the `ref` and `nodes` rows
- **Links that no path takes:** the file has no L lines, and a reader takes
  a link from two consecutive steps of a path.
  [The node and link index](index-format.md), gfa-to-tabix's other output,
  holds the graph's nodes and links by coordinate
- **Paths off the reference:** a W or P line with no step on a node of the
  reference is absent, and gfa-to-tabix prints how many such lines it left
  out
- **Where a path goes on another chromosome:** a path that moves onto
  another sequence of the reference and stays there looks, on the first
  sequence, like a path that stops
  ([What a cut returns](walks-reading.md#pieces-and-departures-returned-by-a-cut))

## Cases the example lacks, and where each is explained

- **A path with sequence between leaving and rejoining,** such as an
  insertion that spans a tile edge. `ownBp` is its length, and `ownTiles`
  names the tile whose `walk` row has its steps: the tile the path leaves
  from, or the one it rejoins in
- **A route with `.` for its entry or its exit,** for a piece that leaves
  the reference onto other nodes and does not return inside the tile.
  `HG002#2`'s piece in tile 0 needs none, because it ends on the reference,
  on `>2`
- **A route travelled backwards.** The specification's
  [Example](walks-format.md#example) decodes a tile with a route that has
  no entry and is travelled backwards, and another whose reference takes
  two nodes twice
- **A reference that passes a node more than once,** as in a pggb graph,
  which merges the copies of a repeat into shared nodes. gfa-to-tabix
  places each haplotype step on one copy, and a region over another copy
  lacks the haplotype
  ([Exact and chosen](walks-format.md#exact-and-chosen),
  [Repeats in pggb graphs](walks-writer.md#repeats-in-pggb-graphs))
- **A tile too large to send whole,** as in a satellite array. gfa-to-tabix
  moves paths out of the tile into units of two more kinds, and a viewer draws a
  moved path as blocks along the reference until the user asks for its
  nodes ([Abridged tiles](walks-format.md#abridged-tiles))
- **A P line,** whose name gives the sample, haplotype and contig
  ([Path names](walks-writer.md#path-names))

## Read more

- [The specification](walks-format.md) defines every row and column, then
  the rules a valid file keeps
- [scripts/walks-brief.py](../scripts/walks-brief.py), a reader to start
  from, is one short Python file that prints every W and P line back from
  a walk file

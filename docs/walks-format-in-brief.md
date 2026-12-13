# Walk files in brief

A GFA holds the haplotypes of a pangenome graph as W and P lines, each a
path that can run the length of a chromosome. A walk file holds the same
lines cut up along one reference genome, so that a viewer can fetch the
paths through one region from a static web host in a few range requests.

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

```bash
gfa-to-tabix walks-example.gfa --walks --refs GRCh38 --tile 30 -o example
```

The command writes two files, the walk data file and its `.idx`:

```
example.GRCh38.walks.gz
example.GRCh38.walks.gz.idx
```

gfa-to-tabix cuts the paths into tiles of 30 bp and names each tile by where
it starts, counting from 0, so tile 30 is chr1:31-60. In the figure each
haplotype is a lane under the reference nodes it follows.

![The example's walk file, example.GRCh38.walks.gz, marked a walk file and not Tabix, as three tiles in a row, tile 0, tile 30 and tile 60, each with its region, chr1:1-30, chr1:31-60 and chr1:61-90, and its three reference nodes of GRCh38#0, 1 to 3, 4 to 6 and 7 to 9. Under the nodes the four haplotypes run as lanes on through all three tiles: HG002#1 a solid line, HG003#1 dashed over node 5, HG002#2 dashed from the end of node 2 to the start of node 8, right across tile 30, and CHM13#0 dipping to its own node 10 under node 5. Under each tile hangs its departures unit, outlined in HG002#2's colour and naming it, holding node 2, a dashed link and node 8. Tile 30 and its departures unit are lit yellow under chr1:31-60, labelled fetched to draw chr1:31-60](figures/walks-example.svg)

## The format in short: a tile holds the reference once, each detour once and a row per haplotype

gfa-to-tabix cuts the reference into tiles of a fixed length, 30 bp here
and 65536 bp by default, and compresses each tile separately, as one unit
of the file. A tile holds the reference's steps once, as its `ref` row,
and each detour off the reference once, as a `route` row, however many
haplotypes take it. A `walk` row is one haplotype's path through the tile,
as the routes it takes, and the `nodes` row lists the length of each node
off the reference:

![Tile 30 of example.GRCh38.walks.gz, marked a walk file and not Tabix, chr1:31-60, in two columns. On the left, headed written once: the ref row, drawn as nodes 4, 5 and 6; the nodes row, node 10, 7 bp; route 0, node 4, a dashed link and node 6; and route 1, nodes 4, 10 and 6. On the right, headed a row per haplotype, the walk rows, level with the row they point at and joined to it by an arrow: HG002#1, follows ref; HG003#1, route 0; CHM13#0, route 1. A dashed empty row for HG002#2 says no node in tile 30: see departures, and under the tile sits its departures unit, outlined in HG002#2's colour and naming it](figures/walks-rows.svg)

- **A detour across tiles:** a `route` stays inside one tile. `HG002#2`
  goes from node 2 straight to node 8, so it has no step in tile 30 and no
  `walk` row there. Its `departure` row holds where it leaves the
  reference, at 20, and where it rejoins, at 70, positions on GRCh38
  counted from 0. A copy of the row sits in a small `departures` unit
  beside each tile from the one it leaves in to the one it rejoins in, all
  three here, so a viewer of tile 30 still draws it
- **If you know VCF:** `ref` is like REF, each `route` is like an ALT
  written once, and a `walk` row is like one haplotype's alleles. Unlike
  in VCF, an allele is a run of nodes, and a walk lists its routes in the
  order it takes them. A `departure` row, like a BEDPE row, holds two
  breakpoints on one sequence, each a position and a strand
- **Plain text:** `zcat` prints the whole file as tab-separated rows, each
  starting with its position on the reference
- **One file per reference:** `--refs GRCh38,CHM13` writes a second file,
  with CHM13's positions

## How a reader fetches one region: the `.idx`, then a table, then the tiles

A haplotype's `walk` row means nothing without the `ref` and `route` rows of
its tile, so a viewer needs whole tiles. A table after each chromosome's
tiles lists the bytes of each tile and `departures` unit, and the `.idx`,
a small text file, holds the byte range of each table:

![example.GRCh38.walks.gz, marked a walk file and not Tabix, drawn as a strip of its units in file order, the width of a unit its size in bytes: header, tile 0, departures, tile 30, departures, tile 60, departures, table and EOF. Step 1: a box for example.GRCh38.walks.gz.idx, which says where chr1's table is in bytes, points at the table's segment of the strip. That segment opens out below into a table with the columns chr1, unit and bytes, and a row for tile 0, tile 30 and tile 60 and for the departures unit beside them. Step 2: the region chr1:31-60 points into the table and lights its two rows for 31-60, tile 30 and departures. Step 3: those rows point back at tile 30 and its departures unit in the strip, lit and labelled one request with their byte range](figures/walks-read.svg)

A tile starts and ends on a BGZF block boundary, so a viewer fetches the
tiles over its region by range request and gunzips them alone, with no
`.tbi` or `.gzi`. @gmod/gfa-tabix's `WalkFile` does this
([how a read works](walks-reading.md#reading-a-window)).

### Why a walk file is not a Tabix file

Tiles are genomic ranges, and earlier versions were Tabix files.
[ADR 0010](adr/0010-walks-unit-table.md) measured three ways of filing the
rows in one:

- **Each row under its own position,** which is what a `tabix` query
  expects: reading a region took several times the bytes, because a wide
  row sits in a large Tabix bin that every query over it reads
- **Each row under its tile's stretch:** reads came near the bytes read
  through the table only with an index that re-indexing with `tabix`
  degrades, made-up coordinates for some rows and a patched reader, and
  still took more requests
- **Each row under the first base of its tile,** as the earlier versions
  were: a plain `tabix` query returned nothing for most regions

Each of the three either took more bytes or more requests than the table
does, or returned the wrong rows to a plain `tabix` query. The table is to
a walk file's tiles what a `.crai` is to a CRAM file's containers.

## Left out of a walk file: bases, links no path takes and paths off the reference

- **Bases,** unless `--sequences` adds them
- **Links that no path takes.** [The node and link index](index-format.md),
  gfa-to-tabix's other output, holds the graph's nodes and links
- **Paths with no step on the reference.** gfa-to-tabix prints how many it
  left out

## Read more

- [Walk files by example](walks-format-by-example.md) reads this example's
  walk file line by line, with every column explained
- [The specification](walks-format.md) defines every row and column, then
  the rules a valid file keeps
- [Writing walk files](walks-writer.md) and
  [Reading walk files](walks-reading.md) cover gfa-to-tabix's options and
  the reader programs

# Walk files in brief

A GFA gives the haplotypes of a pangenome graph as W and P lines, each a
path that can run the length of a chromosome. A walk file holds the same
lines cut up along one reference genome, so that a viewer can fetch the
paths through one region from a static web host in a few range requests.

## The example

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

The command writes two files, the walk data file and its directory index:

```
example.GRCh38.walks.gz
example.GRCh38.walks.gz.idx
```

Each colour is one haplotype, drawn under the reference nodes it follows.
gfa-to-tabix cuts the paths into tiles of 30 bp. `HG002#2` goes from node 2
straight to node 8, across tile 30 without a node in it, so a small `departures`
unit beside each tile it crosses carries that jump. To draw chr1:31-60, a viewer
fetches tile 30 and its `departures` unit.

![The example's walk file, example.GRCh38.walks.gz, marked a walk file and not Tabix, as three tiles in a row, tile 0, tile 30 and tile 60, each with its region, chr1:1-30, chr1:31-60 and chr1:61-90, and its three reference nodes of GRCh38#0, 1 to 3, 4 to 6 and 7 to 9. Under the nodes the four haplotypes run as lanes on through all three tiles: HG002#1 a solid line, HG003#1 dashed over node 5, HG002#2 dashed from the end of node 2 to the start of node 8, right across tile 30, and CHM13#0 dipping to its own node 10 under node 5. Under each tile hangs its departures unit, outlined in HG002#2's colour and naming it, holding node 2, a dashed link and node 8. Tile 30 and its departures unit are lit yellow under chr1:31-60, labelled fetched to draw chr1:31-60](figures/walks-example.svg)

## The format in short

- **Tiles:** gfa-to-tabix cuts the reference into tiles of a fixed length,
  30 bp here and 65536 bp by default, and compresses each tile separately
- **Its own index, not Tabix:** the data file has a table of where each
  tile's bytes are, and the small text file `.idx`
  ([the directory](walks-format.md#the-directory)) gives where each
  chromosome's table is. A tile starts and ends on a BGZF block boundary,
  so a viewer fetches the tiles over its region by range request and
  gunzips them alone, with no `.tbi` or `.gzi`
- **The reference, once:** a tile's `ref` row lists the reference's steps
  through the tile
- **Each detour, once:** a `route` row is one detour off the reference
  inside the tile, however many haplotypes take it. Tile 30 has two: from
  node 4 straight to node 6, and from node 4 through node 10 to node 6
- **A haplotype as the routes it takes:** a `walk` row is one haplotype's
  path through the tile, written as the step it starts on and the routes
  it takes, following the `ref` row between them. `HG002#1` takes none
- **A detour across tiles:** a `departure` row gives where a haplotype
  leaves the reference in one tile and rejoins it in another. `HG002#2`
  leaves at 20 and rejoins at 70, so tile 30 has no `walk` row for it, and
  a copy of the row beside each of the three tiles lets a viewer of tile 30
  still draw it
- **Plain text:** `zcat` prints the whole file as tab-separated rows, each
  starting with its position on the reference
- **One file per reference:** `--refs GRCh38,CHM13` writes a second file,
  with CHM13's positions

## How a reader finds a region

A walk file cuts the paths into tiles along GRCh38. In each tile it writes the
reference's path once, each detour once, and each haplotype as the detours it
takes, so a haplotype's row means nothing without the rest of its tile, and a
viewer needs whole tiles. Each tile is compressed on its own, a table at the end
of the file gives each tile's bytes, and the `.idx` says where the table is:

![chr22.GRCh38.walks.gz, marked a walk file and not Tabix, as a strip of its parts in byte order: the header, tile 0, tile 30, tile 60, the table and the end-of-file block. Step 1: a box for chr22.GRCh38.walks.gz.idx says where chr22's table is and points at the table. The table is opened out below it as three rows, a stretch of chr22, the tile and its byte range. Step 2: the region chr22:31-60 points into the table and lights the row of tile 30. Step 3: that row points back at tile 30 in the strip, lit as one request for its byte range](figures/walks-readme.svg)

Why not Tabix, when tiles are genomic ranges? It could be, and earlier versions
were. Getting a tile's rows back together meant filing each row under a made-up
coordinate, a plain `tabix` query returned nothing for most regions, and a
region cost more bytes and requests than the table does ([ADR
0010](adr/0010-walks-unit-table.md)). The table is what a CRAM file's
`.crai` is to its containers. The node and link index is a Tabix file, because
its rows are complete records at their own ranges.

The file is BGZF text, so `zcat` prints it. @gmod/gfa-tabix's `WalkFile` reads
the `.idx` and the table, fetches the tiles over a region by range request, and
rebuilds every haplotype's path through the region. Where a path crosses a tile
without a node in it, a small unit beside the tile records where it went, and
the same request fetches it ([how a read
works](walks-reading.md#reading-a-window)).

## What a walk file leaves out

- **Bases,** unless `--sequences` adds them
- **Links that no path takes.** [The node and link index](index-format.md),
  gfa-to-tabix's other output, has every node and link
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

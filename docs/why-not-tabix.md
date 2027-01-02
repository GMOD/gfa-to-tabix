# Why not just Tabix?

gfa-to-tabix writes a graph's nodes and links to a Tabix file, and its haplotype
paths to a [walk file](walks-format-in-brief.md), which has a format and an index
of its own. This page explains why the paths are not in a Tabix file too.

**In short:** a haplotype's row can't be read without the list of detours in its
tile, so a reader needs whole tiles, and the file is indexed by tile. A Tabix file
could have the same rows. The `tabix` command would read 20% to 60% more bytes
than a walk file takes, and JBrowse's Tabix reader could match the walk file, with
a small change and with rows indexed by tile.

## Nodes and links suit Tabix, because each row can be read alone

A node or a link is a short record with a position on the reference. A Tabix
query returns the rows that overlap a region, and each of those rows is complete:

```
chr1  20000  40000  N  3   0   …
chr1  10000  60000  L  3+  4+  …
```

## A haplotype's row can't be read alone

A path through one gene can visit thousands of nodes, and most haplotypes visit
the same ones. So gfa-to-tabix cuts the paths into tiles of 64 kb along the
reference. In each tile it writes every detour inside the tile once, as a `route`
row, and a haplotype's `walk` row lists the routes that it takes by number. These
are some of the rows for a graph of six nodes, with some columns left out:

```
chr1  0  60000  ref    …  2,2,2,2,2  …    the reference: nodes 1 to 5
chr1  0  60000  route  4  .  4            route 0: from node 2 straight to node 4
chr1  0  60000  walk   H2#1#chr1  …  0    haplotype H2 takes route 0
```

A node is written as twice its id, and each later number is the difference from
the one before. So `4 . 4` is node 2, nothing between, and then node 4
([every column](walks-format-by-example.md)). A program that has only the `walk` row
can't tell which nodes H2 visits. It also needs the tile's `ref`, `nodes` and
`route` rows.

Writing each route once saves a lot of space. In one tile at the RHD gene, 463
paths take 916 thousand steps, which the file has as 19 thousand route numbers and
1,260 `route` rows.

The index of a walk file lists the bytes of each tile, as a CRAM file's `.crai` does
for its containers.

## The same rows in a Tabix file, measured

We put the rows of a hosted walk file into Tabix files in two ways, and counted
the bytes read for the RHD gene, and the median for 100 random regions of 1 kb:

| File | Read by | RHD | Median for 1 kb |
|---|---|---|---|
| Tabix, each row at the stretch it covers | the `tabix` command | 62 KB | 40 KB |
| | @gmod/tabix, JBrowse's reader | 394 KB | 263 KB |
| Tabix, arranged by tile | the `tabix` command | 54 KB | 32 KB |
| | @gmod/tabix | 80 KB | 51 KB |
| | @gmod/tabix with a change | 50 KB | 27 KB |
| Walk file | @gmod/gfa-tabix | 49 KB | 26 KB |

The [scripts and results](walks-container/tabix-by-tile/README.md) are in this
repository. Index files are not counted, and neither are the walk file's notes on
paths that leave the reference in one tile and rejoin it in another, 3 KB at RHD,
which the Tabix files do not have.

- **At the stretch each row covers,** any Tabix query is correct. A Tabix index
  puts each row into the smallest bin that the whole row fits in: 16 kb, 128 kb,
  1 Mb and so on. Rows of up to 64 kb go into large bins. The `tabix` command stops
  at the first row past the region, but @gmod/tabix requests the whole of each bin
- **Arranged by tile,** each row is indexed under its tile's 64 kb square, and has
  its own start and end in two more columns. Compressed blocks end where tiles end,
  and a CSI index has bins of 64 kb
- **The change to @gmod/tabix:** the released reader fetches one compressed block
  after each tile that it doesn't need. The change is not in a release

**On this graph, download size is therefore no reason for a separate format.** On
a graph of chromosome Y made by pggb, with many repeats, [ADR
0010](adr/0010-walks-unit-table.md) measured a median of 121 KB for its Tabix design and 70 KB
for the walk file. The other differences are:

| | Tabix, arranged by tile | Walk file |
|---|---|---|
| **Position that a row is indexed under** | a 64 kb square | its tile's true start and end |
| **Finding every row of a region** | the query has to be widened, because tiles start at nodes, a few hundred bases off the squares. A plain query missed rows in 1 of the 100 regions, and one widened by 600 bases in none | a plain lookup of the tiles over the region |
| **Loaded before the first region** | the index of the whole genome | for chromosome 1 of the hosted file, a directory of 16 KB and a table of 181 KB |
| **Reader** | any Tabix reader, and a decoder for the rows | [@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js) |

## Limits of a walk file

- **Standard tools can't query it.** `tabix`, htslib and pysam don't read a walk
  file. It is gzipped text, so `zcat` prints it, and every row has its position
- **It downloads about as much as a Tabix file could,** on the graph measured above
- **Choosing a few haplotypes saves little download.** A tile is compressed with
  every haplotype in it. Choosing fewer makes decoding and drawing faster, and
  saves download only [in very complex regions](complex-regions.md#reading-some-of-the-haplotypes)

## Why we keep the walk file

With Tabix, the paths would be in a familiar container. But `tabix` would print
lists of route numbers, so a program would still need a decoder. The download would
be about the same, and the format, the hosted files and every viewer would have to
change.

[ADR 0010](adr/0010-walks-unit-table.md) compared these designs in November 2026,
on two chromosomes and at four sizes of region. One of its two independent
reviewers first chose a Tabix file arranged by tile, and accepted the walk file
after measuring both.

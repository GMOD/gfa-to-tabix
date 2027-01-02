# Why not just Tabix?

gfa-to-tabix writes a graph's nodes and links to a Tabix file, and its haplotype
paths to a [walk file](walks-format-in-brief.md), which has a format and an index
of its own. This page explains why the paths are not in a Tabix file too.

**In short:** one haplotype's row can't be read without the other rows of its
tile, so the file is indexed by tile. A Tabix file can be arranged by tile as
well, and then takes about the same download, but only with inexact positions
and a changed reader.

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
reference. In each tile it writes every detour from the reference once, as a
`route` row, and a haplotype's `walk` row lists the routes that it takes by number.
These rows are from a graph of six nodes, with some columns left out:

```
chr1  0  60000  ref    …  2,2,2,2,2  …     the reference: nodes 1 to 5
chr1  0  60000  route  4   .  4            route 0: from node 2 straight to node 4
chr1  0  60000  route  -2  6  -4           route 1: nodes 3, 6 and 4
chr1  0  60000  walk   H2#1#chr1  …  0     haplotype H2 takes route 0
```

A program that has only the `walk` row can't tell which nodes H2 visits: route 0 is
defined in the `route` row, as differences from the numbers before it. Writing
routes once saves a lot of space. In one tile at the RHD gene, 463 paths take
916 thousand steps, and their rows list 19 thousand numbers.

A reader therefore needs whole tiles. The index of a walk file lists the bytes of
each tile, as a CRAM file's `.crai` does for its containers.

## The same rows in a Tabix file, measured

We put the rows of a hosted walk file into Tabix files in two ways, and counted
the bytes that JBrowse's readers fetch. The region is the RHD gene, and the median
is over 100 random regions of 1 kb:

| File | RHD | Median for 1 kb |
|---|---|---|
| Tabix, each row at the stretch it covers | 394 KB | 263 KB |
| Tabix, arranged by tile | 80 KB | 51 KB |
| Tabix, arranged by tile, with a changed reader | 50 KB | 27 KB |
| Walk file | 49 KB | 26 KB |

Index files are not counted. The walk file also has notes on paths that skip a
whole tile, 3 KB at RHD, which the Tabix files do not have. The
[scripts and results](walks-container/tabix-by-tile/README.md) are in this
repository.

- **At the stretch each row covers,** a plain Tabix query is correct, but it
  fetches far too much. A Tabix index puts each row into the smallest bin that the
  whole row fits in: 16 kb, 128 kb, 1 Mb and so on. Rows of up to 64 kb go into
  large bins, and @gmod/tabix, the reader in JBrowse, requests the whole of each.
  The `tabix` command stops at the first row past the region, and reads 62 KB
- **Arranged by tile,** each row has its tile's 64 kb square as its position,
  compressed blocks end where tiles end, and a CSI index has bins of 64 kb
- **The changed reader** does not fetch a block that a chunk ends just before. We did
  not add this to @gmod/tabix, because it saved nothing on a BED file of short
  rows, with a `.tbi` or a `.csi`

**Download size is therefore no reason for a separate format.** The differences
that remain are:

| | Tabix, arranged by tile | Walk file |
|---|---|---|
| **A row's position** | its tile's square | the stretch it covers |
| **Finding every row of a region** | the query has to be widened, or it misses rows: 1 of the 100 regions above did | the index lists each tile's true start and end |
| **Loaded before the first region** | the index of the whole genome | a small directory, and the table of one chromosome |
| **Reader** | @gmod/tabix with a change, and a decoder for the rows | [@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js) |

## Limits of a walk file

- **Standard tools can't query it.** `tabix`, htslib and pysam don't read a walk
  file. It is gzipped text, so `zcat` prints it, and every row has its position
- **It downloads no less than Tabix could,** as the table above shows
- **Choosing a few haplotypes saves little download.** A tile is compressed with
  every haplotype in it. Choosing fewer makes decoding and drawing faster, and
  saves download only [in very complex regions](complex-regions.md#reading-some-of-the-haplotypes)

## Why we keep the walk file

With Tabix, the paths would be in a familiar container, but `tabix` would print lists of
route numbers, so a program would still need a decoder. The download would stay
the same, and the format, the hosted files and every viewer would have to change.

[ADR 0010](adr/0010-walks-unit-table.md) compared these designs in November 2026,
on two chromosomes and at four sizes of region. One of its two arbiters first
chose a Tabix file arranged by tile, and accepted the walk file after measuring
both.

# Why not just Tabix?

gfa-to-tabix writes a graph's nodes and links to a Tabix file, and its haplotype
paths to a [walk file](walks-format-in-brief.md), which has a format and an index
of its own. This page explains why the paths are not in a Tabix file too.

**In short:** a Tabix file could hold the same rows, in about as many bytes per
region. We use a walk file because:

1. **It opens with less to download.** For RHD, a first view takes 250 KB, against
   527 KB for the best Tabix file that we could make
2. **A plain lookup finds every row.** In that Tabix file, a plain query can miss rows
3. **It reads less where a graph has many repeats**
4. **`tabix` couldn't show a haplotype's path anyway.** It would print lists of numbers,
   which need a decoder

In return, `tabix`, htslib and pysam can't query a walk file.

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
repository. Two things are not in the table: index files, which are
[counted below](#1-it-opens-with-less-to-download), and the walk file's notes on paths
that leave the reference in one tile and rejoin it in another. The notes are 3 KB at
RHD, and the Tabix files do not have them.

- **At the stretch each row covers,** any Tabix query is correct. A Tabix index
  puts each row into the smallest bin that the whole row fits in: 16 kb, 128 kb,
  1 Mb and so on. Rows of up to 64 kb go into large bins. The `tabix` command stops
  at the first row past the region, but @gmod/tabix requests the whole of each bin
- **Arranged by tile,** each row is indexed under its tile's 64 kb square, and has
  its own start and end in two more columns. Compressed blocks end where tiles end,
  and a CSI index has bins of 64 kb
- **The change to @gmod/tabix:** the released reader fetches one compressed block
  after each tile that it doesn't need. The change is not in a release

So the rows of a region take about the same download either way, if the Tabix file is
arranged by tile. That file is the one compared below.

## Why we use a walk file

### 1. It opens with less to download

Before the first region, a Tabix reader loads the index of the whole genome. A walk
file's reader loads a short list of chromosomes, and then the index of only the
chromosome on the screen:

| Loaded before the first region | Tabix, arranged by tile | Walk file |
|---|---|---|
| chromosome 1 | 478 KB | 199 KB |
| chromosome 22 | 478 KB | 64 KB |

With the rows of RHD, on chromosome 1, the first view is 527 KB from the Tabix file,
with the changed reader, and 250 KB from the walk file. Someone who opens a link to one
gene downloads about half as much.

Later regions on the same chromosome need no more index. A reader who visits every
chromosome loads more index from the walk file, 2.2 MB in all.

### 2. A plain lookup finds every row

Tiles start at nodes, a few hundred bases off the 64 kb squares that Tabix would index
them under. So a plain Tabix query missed rows in 1 of 101 regions, with no error. A
query widened by 600 bases missed none, but every program would have to know to widen it.
A walk file lists each tile's true start and end, so a reader takes the tiles that
overlap the region.

### 3. It reads less where a graph has many repeats

On a graph of chromosome Y made by pggb, [ADR 0010](adr/0010-walks-unit-table.md)
measured the median bytes for a region, without the index:

| Region | Tabix design | Walk file |
|---|---|---|
| 1 kb | 121 KB | 70 KB |
| 1 Mb | 772 KB | 738 KB |

### 4. `tabix` couldn't show a haplotype's path anyway

The `tabix` command would print `walk` rows with route numbers, as in the example above.
A program would still need a decoder to get nodes from them. Rows that can each be read
alone took 3 to 4.5 times the bytes in the ADR's tests.

## Limits of a walk file

- **Standard tools can't query it.** `tabix`, htslib and pysam don't read a walk
  file, and only [@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js) does so in
  JavaScript. It is gzipped text, so `zcat` prints it, and every row has its position
- **After the first view, it downloads about as much as a Tabix file could,** on the
  HPRC graph measured above
- **Choosing a few haplotypes saves little download.** A tile is compressed with
  every haplotype in it. Choosing fewer makes decoding and drawing faster, and
  saves download only [in very complex regions](complex-regions.md#reading-some-of-the-haplotypes)

ADR 0010 compared these designs in November 2026, before the walk file had its present
form. One of its two independent reviewers first chose a Tabix file arranged by tile, and
accepted the walk file after measuring both.

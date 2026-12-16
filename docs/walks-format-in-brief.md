# Walk files in brief

A walk is one haplotype's path through a pangenome graph: the list of nodes it
visits. A walk file holds every haplotype's walk, cut into tiles along one
reference genome. To draw a region, a viewer fetches the tiles over it from a
static web host and leaves the rest of the file there:

![The walk file example.GRCh38.walks.gz, marked not Tabix, as three tiles in a row: tile 0, tile 30 and tile 60, over chr1:1-30, chr1:31-60 and chr1:61-90. GRCh38's nine nodes run along the top, three to a tile, with four haplotypes as lines under them. HG002#1 is solid throughout, HG003#1 is dashed over node 5, HG002#2 is dashed from node 2 to node 8, and CHM13#0 dips to node 10 in place of node 5. Tile 30 is lit and labelled fetched to draw chr1:31-60](figures/walks-example.svg)

A dashed line skips the nodes above it.

| | |
|---|---|
| **Holds** | the W and P lines of a GFA, as node ids, strands and lengths |
| **Files** | `<prefix>.GRCh38.walks.gz`, and a small `.idx`, which a viewer reads first to find its way in |
| **Coordinates** | one reference genome per file, here GRCh38 |
| **Encoding** | tab-separated text in gzip blocks, so `zcat` prints it |
| **Is it Tabix?** | No. The `tabix` command doesn't read it ([why](faq.md#why-is-a-walk-file-not-a-tabix-file)) |
| **Written by** | `gfa-to-tabix graph.gfa --walks --refs GRCh38` |
| **Read by** | [@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js), and the viewers built on it |

## The example: one reference and four haplotypes

The figure draws [walks-example.gfa](figures/walks-example.gfa). Each W line has
a sample, haplotype, contig, start, end and path, and `>4` is node 4, walked
forward. `HG002#2` is haplotype 2 of sample HG002:

```
W  GRCh38  0  chr1  0  90  >1>2>3>4>5>6>7>8>9
W  CHM13   0  chr1  0  87  >1>2>3>4>10>6>7>8>9
W  HG002   1  chr1  0  90  >1>2>3>4>5>6>7>8>9
W  HG002   2  chr1  0  40  >1>2>8>9
W  HG003   1  chr1  0  80  >1>2>3>4>6>7>8>9
```

The tiles here are 30 bp, set with `--tile 30`. The default is 65536 bp. A
tile's name is its 0-based start, as in BED, so tile 30 is chr1:31-60.

## A tile holds each detour once, and a short row per haplotype

Most haplotypes follow the reference and share their detours from it. So a tile
holds the reference once (`ref`) and each detour once (`route`). A haplotype's
own row (`walk`) lists the routes it takes:

![The rows of tile 30, in two columns. On the left, written once: ref, nodes 4, 5 and 6; nodes, node 10, 7 bp; route 0, from node 4 straight to node 6; and route 1, nodes 4, 10 and 6. On the right, a walk row per haplotype with an arrow to the row it uses: HG002#1 follows ref, HG003#1 takes route 0 and CHM13#0 takes route 1. HG002#2 has no node in tile 30. In a box below, departures, stored beside tile 30, holds a departure row: HG002#2, from node 2 to node 8](figures/walks-rows.svg)

| Row | Holds | Nearest thing in VCF or BEDPE |
|---|---|---|
| `ref` | the reference's nodes in this tile | REF |
| `route` | one detour, however many haplotypes take it | an ALT allele |
| `nodes` | the ids and lengths of the nodes on those detours | |
| `walk` | one haplotype, as the list of routes it takes | one haplotype's alleles |
| `departure` | a jump from one tile to another: where a haplotype leaves the reference and where it rejoins it | a BEDPE row, two breakpoints |

**Why `departure` rows exist:** `HG002#2` goes from node 2 straight to node 8, so
tile 30 has none of its nodes and no `walk` row for it. The `departure` row
tells a viewer of tile 30 that `HG002#2` passes over. Rows like it are in blocks
named `departures`, which a viewer fetches with the tiles. This jump touches all
three tiles, so the block beside each tile has a copy of its row.

[Walk files by example](walks-format-by-example.md#the-ten-lines-of-tile-30-and-its-departures-unit-gunzipped)
shows these rows as text.

## A viewer finds a region in three steps

1. The `.idx` says where chr1's table is in the data file
2. The table lists chr1's units, which are its tiles and `departures` blocks,
   with the bytes of each
3. The viewer fetches the units over its region, and gunzips them alone

![The walk file as a strip of blocks in file order: header, tile 0, departures, tile 30, departures, tile 60, departures, table and EOF. Step 1: the .idx points at chr1's table in the strip. Step 2: the table, opened out below, lists the region and bytes of each tile and departures block, and chr1:31-60 lights two of its rows. Step 3: those rows point back at tile 30 and the departures block after it, fetched in one request](figures/walks-read.svg)

The viewer reads the `.idx` once, and each chromosome's table the first time
it shows that chromosome.

## Left out: bases, unused links and paths off the reference

- **Bases,** unless `--sequences` adds them
- **Links that no path takes.** The
  [node and link index](index-format.md) has all links between its nodes
- **Paths with no node on the reference.** gfa-to-tabix prints how many it
  left out

## Read more

- [Walk files by example](walks-format-by-example.md): this example's file
  line by line, with every column explained
- [Complex regions](complex-regions.md): long jumps, inversions, repeats and
  satellite arrays
- [Walk format 8](walks-format.md): the specification
- [Writing](walks-writer.md) and [reading](walks-reading.md) walk files: the
  options, the reader programs and hosting
- [FAQ](faq.md): short answers about both of gfa-to-tabix's formats

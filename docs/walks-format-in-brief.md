# Walk files in brief

A walk is one haplotype's path through a pangenome graph, the list of nodes it
visits. A walk file holds every haplotype's walk, cut into tiles along one
reference genome. A viewer fetches the tiles over a region from a static web
host and draws each haplotype's path there.

| | |
|---|---|
| **Holds** | the W and P lines of a GFA, as node ids, strands and lengths |
| **Files** | `<prefix>.GRCh38.walks.gz`, and a small `.idx` used to find regions in it |
| **Coordinates** | one reference genome per file, here GRCh38 |
| **Encoding** | tab-separated text in gzip blocks, so `zcat` prints it |
| **Is it Tabix?** | No. The `tabix` command doesn't read it ([why](faq.md#why-is-a-walk-file-not-a-tabix-file)) |
| **Written by** | `gfa-to-tabix graph.gfa --walks --refs GRCh38` |
| **Read by** | [@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js), and the viewers built on it |

## The paths are cut into tiles along the reference

[walks-example.gfa](figures/walks-example.gfa) has a 90 bp reference of
nine 10 bp nodes, and four more haplotypes. `>4` is node 4, walked forward:

```
W  GRCh38  0  chr1  0  90  >1>2>3>4>5>6>7>8>9
W  CHM13   0  chr1  0  87  >1>2>3>4>10>6>7>8>9
W  HG002   1  chr1  0  90  >1>2>3>4>5>6>7>8>9
W  HG002   2  chr1  0  40  >1>2>8>9
W  HG003   1  chr1  0  80  >1>2>3>4>6>7>8>9
```

With `--tile 30`, gfa-to-tabix cuts these paths every 30 bp of the reference.
The default is 65536 bp. A tile's name is its 0-based start, as in BED, so
tile 30 is the region chr1:31-60, which counts from 1:

![The example's walk file, example.GRCh38.walks.gz, marked a walk file and not Tabix, as three tiles in a row, tile 0, tile 30 and tile 60, each with its region, chr1:1-30, chr1:31-60 and chr1:61-90, and its three reference nodes of GRCh38#0, 1 to 3, 4 to 6 and 7 to 9. Under the nodes the four haplotypes run as lanes on through all three tiles: HG002#1 a solid line, HG003#1 dashed over node 5, HG002#2 dashed from the end of node 2 to the start of node 8, right across tile 30, and CHM13#0 dipping to its own node 10 under node 5. Under each tile hangs its departures unit, outlined in HG002#2's colour and naming it, holding node 2, a dashed link and node 8. Tile 30 and its departures unit are lit yellow under chr1:31-60, labelled fetched to draw chr1:31-60](figures/walks-example.svg)

## A tile holds each detour once, and a row per haplotype

Haplotypes mostly follow the reference and share their detours from it. A tile
therefore holds the reference once and each detour once, and each haplotype's
row lists the detours it takes, or none where it follows the reference:

![Tile 30 of example.GRCh38.walks.gz, marked a walk file and not Tabix, chr1:31-60, in two columns. On the left, headed written once: the ref row, drawn as nodes 4, 5 and 6; the nodes row, node 10, 7 bp; route 0, node 4, a dashed link and node 6; and route 1, nodes 4, 10 and 6. On the right, headed a row per haplotype, the walk rows, level with the row they point at and joined to it by an arrow: HG002#1, follows ref; HG003#1, route 0; CHM13#0, route 1. A dashed empty row for HG002#2 says no node in tile 30: see departures, and under the tile sits its departures unit, outlined in HG002#2's colour and naming it](figures/walks-rows.svg)

| Row | Holds | Nearest thing in VCF |
|---|---|---|
| `ref` | the reference's nodes in this tile | REF |
| `route` | one detour off the reference, however many haplotypes take it | an ALT allele |
| `nodes` | the ids and lengths of the nodes on those detours | |
| `walk` | one haplotype, as the list of routes it takes | one haplotype's alleles |
| `departure` | where a haplotype leaves the reference in one tile and rejoins it in another | a BEDPE row: two breakpoints |

`HG002#2` needs the `departure` row. It goes from node 2 straight to node 8,
so it has no node in tile 30 and no `walk` row there. Its `departure` row is
stored beside each tile it leaves, crosses or rejoins, in a small block named
`departures`. A viewer fetches that block with tile 30 and still draws
`HG002#2` crossing.

## A viewer finds a region's bytes in two lookups

1. The `.idx` gives the bytes of chr1's table
2. The table gives the bytes of each tile and `departures` block on chr1
3. The viewer fetches the tiles and `departures` blocks over its region, and
   gunzips them alone

![example.GRCh38.walks.gz, marked a walk file and not Tabix, drawn as a strip of its units in file order, the width of a unit its size in bytes: header, tile 0, departures, tile 30, departures, tile 60, departures, table and EOF. Step 1: a box for example.GRCh38.walks.gz.idx, which says where chr1's table is in bytes, points at the table's segment of the strip. That segment opens out below into a table with the columns chr1, unit and bytes, and a row for tile 0, tile 30 and tile 60 and for the departures unit beside them. Step 2: the region chr1:31-60 points into the table and lights its two rows for 31-60, tile 30 and departures. Step 3: those rows point back at tile 30 and its departures unit in the strip, lit and labelled one request with their byte range](figures/walks-read.svg)

The viewer reads the `.idx` once, and each chromosome's table the first time
it shows that chromosome.

## Left out: bases, unused links and paths off the reference

- **Bases,** unless `--sequences` adds them
- **Links that no path takes.** The
  [node and link index](index-format.md) has all links between its nodes
- **Paths with no node on the reference.** gfa-to-tabix prints how many it
  left out

## Read more

- [Complex regions](complex-regions.md): departures, repeats, satellite
  arrays, and reading a region or some of its haplotypes
- [FAQ](faq.md): short answers about both of gfa-to-tabix's formats
- [Walk files by example](walks-format-by-example.md): this example's file
  line by line, with every column explained
- [Walk format 8](walks-format.md): the specification
- [Writing](walks-writer.md) and [reading](walks-reading.md) walk files: the
  options, the reader programs and hosting

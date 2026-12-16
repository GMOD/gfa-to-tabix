# Complex regions: how walk files store them and how they are read

A walk file is cut into tiles, each holding the paths through a fixed stretch of
the reference, 64 kb by default. In most tiles the haplotypes follow the
reference with small detours, and the tile lists each detour once, as a route
([walk files in brief](walks-format-in-brief.md)). This page covers the rest:
long jumps, inversions, repeats and satellite arrays, and what a program gets
back when it reads them.

## Each situation and how the file holds it

| A haplotype | In the walk file | On screen |
|---|---|---|
| follows the reference | a `walk` row with no routes | a line along the reference |
| takes a detour inside one tile | a [`route`](walks-format.md#route), shared by every haplotype that takes it | a bubble |
| leaves in one tile and comes back in another, or goes to another chromosome and back | a [`departure`](#departures-where-a-haplotype-leaves-the-reference-and-where-it-comes-back) row | a line that crosses the region, or leads out of it |
| runs backwards (an inversion) | where the graph reuses the reference's nodes, those nodes with their strands flipped; otherwise a detour. The two turns are routes inside a tile, or `departure` rows across tiles | the reference walked in reverse |
| goes round a repeat several times | where the graph has the copies as the same nodes, one route that the haplotype's row names once per turn; where it has them as new nodes, a longer detour | a loop, or a long bubble |
| has too many nodes to read at once | an [`abridged`](#abridged-tiles-regions-too-large-to-read-whole) row, with the nodes stored apart | every node if it fits, or a stretch marked "length only" |
| has a stretch of a contig that the graph lacks | a `departure` row across it, with the missing length in `missingBp` | a line that crosses the gap |
| has a break between two contigs | nothing: each contig is a path of its own | the haplotype stops, and may start again |
| never touches the reference | nothing. The header's `leftout` counts such W and P lines | |

## Departures: where a haplotype leaves the reference and where it comes back

A departure is one haplotype leaving the reference at one position and
rejoining it, usually at another. The word covers any such jump, whatever caused
it: skipped reference, sequence of the haplotype's own, an inversion or a hop
to another copy of a repeat.

It needs a row because tiles are read alone. `HG002#2` below goes from node 2
straight to node 8, so tile 30 has none of its nodes. Without the `departure`
row, a viewer of tile 30 could not tell a haplotype that jumps over the region
from one that is missing:

![Top: the reference nodes 1 to 9 of GRCh38#0 along chr1, 0 to 90, with chr1:31-60 shaded and nodes 2 and 8 outlined in HG002#2's colour. HG002#2's lane runs to a dot at 20, dashed to a dot at 70, and on. Under it, its departure row as a bar from 10 to 80, from the start of node 2 to the end of node 8, holding the row's text with 10 80, departure, HG002#2#chr1, 20 and 70 in bold. Lines run from the bar into the three departures units, outlined in HG002#2's colour and naming it, in a row of the file's units under their tiles, a tile and a departures unit under tile 0, tile 30 and tile 60; tile 30 and its departures unit are lit. Bottom: chr1:31-60 drawn twice, nodes 4, 5 and 6 with lanes for HG002#1, HG003#1, HG002#2 and CHM13#0. Headed without the departure row, HG002#2's lane is empty and says no row in tile 30. Headed with the departure row, it is a dashed line across the view, from 20 to 70, and an arrow runs to it from the lit departures unit](figures/walks-departure.svg)

The main columns of the row:

| Column | Meaning | Here |
|---|---|---|
| `leavePos`, `rejoinPos` | where on the reference it leaves and rejoins | 20 and 70 |
| `ownBp` | how much sequence of its own it has in between | 0, a direct jump |
| `leaveStrand`, `rejoinStrand` | its direction at each end. Two different strands mean it turned round | `+` and `+` |
| `ownTiles` | the tiles of this chromosome that hold its nodes in between, if any | none |

- **Long departures are still found.** The file holds the row under its whole
  span, so a viewer in the middle of a megabase jump gets it
- **A detour inside one tile has no `departure` row,** because the tile's
  routes already show it. A reader reports both as departures, so a program
  that uses the reader need not care which way one was stored
- **A haplotype that leaves for good has no `departure` row.** One that moves
  onto another chromosome and stays there stops on screen, though its contig
  goes on
- **A departure is not a variant call.** It gives what the path does in this
  graph against this reference. For calls, use the VCF made from the graph

[Every column](walks-format-by-example.md#departure-a-path-that-leaves-in-one-tile-and-rejoins-in-another)
and [the exact rules](walks-format.md#departure) are on the format's pages.

## Abridged tiles: regions too large to read whole

In a satellite array, each haplotype can have a path of its own through
thousands of tiny nodes. One such tile could hold hundreds of millions of steps,
more than a browser can load. gfa-to-tabix gives each tile a budget and moves
the largest paths out of a tile that is over it, until the rest fit:

![Top, chr1:31-60 in the walk file, as three boxes. Tile 30 has HG002#1 with every node, and HG00733#1 abridged: in blocks and detail. The blocks unit has HG00733#1, 55 bp off GRCh38. The detail unit has HG00733#1, 24 nodes off GRCh38. Bottom, the region drawn twice, under the reference nodes 4, 5 and 6 and a lane for HG002#1. Headed tile + blocks: length only, HG00733#1 leaves after node 4 into a dashed grey box that says 55 bp and returns at node 6. Headed tile + detail: read in full, the same detour is a row of 24 small nodes](figures/walks-abridged.svg)

A moved path is stored twice outside the tile, so a reader can choose:

- **`blocks`, the short form.** It has where the path runs along the reference,
  and the length of each stretch off it. Viewers label these stretches
  "length only"
- **`detail`, the full form.** It has every node, with each path's rows
  compressed apart, so a viewer can load one haplotype without the others

The short form lacks only which nodes the path visits off the reference. The
budgets are the `--abridge-steps` and
`--abridge-bytes` [options](walks-writer.md#options-of---walks).

## Repeats: when the reference passes the same node twice

Some graphs, pggb's above all, merge the copies of a repeat into shared nodes.
The reference then passes a node at two or more positions, and a haplotype's
step on that node could be drawn at any of them. The file has to pick one:

- gfa-to-tabix picks the position that best continues the haplotype's path
  ([rules](walks-writer.md#where-a-step-is-filed-its-tile-and-its-pass))
- The pick can be wrong about which copy the haplotype really has. A haplotype
  that follows one copy can then show as jumping between copies
- The file marks every such place with a pass count, the number of times the
  reference visits that node (`passes`, `leavePasses` and `rejoinPasses`). Above
  1, the position is a choice. At 1 it is a fact of the graph, because there is
  only one place to put it
- A header with `revisited:i:0` means the reference passes no node twice, so
  the whole file is fact. Minigraph-Cactus graphs read on their own reference
  are like this

[Exact and chosen](walks-format.md#exact-and-chosen) is the format's statement
of this.

## Reading a region with @gmod/gfa-tabix

```ts
import { WalkFile } from '@gmod/gfa-tabix'

const walks = new WalkFile({ walksUrl })
const cut = await walks.getCutForRange('chr6', 160_614_797, 160_647_758, {
  haplotypes: ['HG002', 'HG00733#1'], // leave out for every haplotype
  unabridged: ['HG002'], // read this one in full first
})
cut.fragments // each haplotype's path through the region
cut.departures // where each leaves the reference and rejoins it
cut.abridged // which haplotypes came back in full, and which as length only
```

1. **Find the units.** The [`.idx` and the chromosome's table](walks-format-in-brief.md#a-viewer-finds-a-regions-bytes-in-two-lookups)
   give the bytes of the tiles and `departures` units over the region
2. **Fetch and decode them.** Each unit is a separately compressed part of the
   file. The reader gunzips each one and rebuilds the paths of the haplotypes
   asked for
3. **Follow the departures.** For one that leaves or rejoins in the region, the
   reader also fetches the tiles with the nodes in between. Over 64 kb of
   sequence in between (`attachBp`), it returns the two ends and the length
4. **Fill in the abridged paths.** The reader loads the `detail` of as many as
   fit its limits, and the `blocks` of the rest

### Reading some of the haplotypes

`haplotypes` takes a sample (`HG002`), one haplotype (`HG002#1`) or a list. The
reference always comes back too.

- **It saves decoding, memory and drawing.** The result has only the
  haplotypes asked for, and the nodes and links they visit
- **It saves little download in an ordinary region.** A tile is compressed as a
  whole with every haplotype in it, so the reader fetches the whole tile to read
  one
- **It saves download where tiles are abridged,** because the moved paths are
  stored one by one and the reader skips those of other haplotypes. At the KIV-2 repeat
  in LPA, that is most of the bytes

### Regions over the reader's limits

The reader has limits on bytes, steps and nodes, so that one region cannot
freeze a browser:

| What happens | Why | What to do |
|---|---|---|
| some haplotypes come back as "length only" | their abridged paths did not all fit | name the ones you need in `unabridged`, or use **Load … in full** in the viewer |
| `RegionTooLargeError` | the region is over a limit even with the abridged paths left as lengths | use a narrower region, about the size in the error's `fitsBp`, or fewer haplotypes. Where the error's `zoomHelps` is false, no narrower region fits |
| `DepartureReadError` | very many departures cross the region, usually in a collapsed repeat | raise `departureByteBudget`; zooming in does not help |

The library's pages have every [option and default](https://github.com/GMOD/gfa-tabix-js/blob/main/docs/api.md#options) and
[how it chooses what to read in full](https://github.com/GMOD/gfa-tabix-js/blob/main/docs/reads.md#which-walks-a-cut-reads-in-full).

## Words used by the format, the reader and the viewers

Each row is one idea and its name in each place:

| In the file | In @gmod/gfa-tabix | In a viewer | Meaning |
|---|---|---|---|
| `path` | walk | a haplotype's contig | one contig's path, from one or more W or P lines |
| piece | fragment | | a stretch of one path. A piece is cut by tile, and a fragment by the region read |
| `route` | (merged into the steps) | bubble, loop | a detour off the reference inside one tile |
| `departure` row | `departures` | dashed line, departure | a leave and a rejoin on the reference. The library also returns those inside one tile, which have no row |
| `abridged` row | abridged walk | | a path moved out of its tile |
| `blocks` row | hollow walk, with placeholder steps | "length only" | that path with lengths in place of nodes |
| `detail` unit | walk read in full | **Load … in full** | that path with every node |
| | window, cut | region, view | the range asked for, and what came back |

The [node and link index](index-format.md) has no haplotype paths, and handles
large tangles with
[`--max-component`](index-format.md#giant-components---max-component-filed-under-their-own-coordinates).

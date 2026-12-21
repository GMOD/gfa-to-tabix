# The node and link index

The index is a Tabix file of a pangenome graph's nodes and links. Each row starts
with an interval on the reference genome, the one the row is filed under, so one
`tabix` query returns the part of the graph under a region. That includes the
nodes that are not on the reference.

| | |
|---|---|
| **Holds** | one row per node and one per link; no bases and no haplotype paths |
| **Files** | `<prefix>.graph.bed.gz` and its `.tbi` |
| **Coordinates** | the reference genome's, with [two exceptions](index-details.md#layouts-which-reference-interval-a-row-is-filed-under) |
| **Is it Tabix?** | Yes. `tabix`, htslib and any Tabix library read it |
| **Written from** | an rGFA, or a plain GFA with paths ([inputs](#inputs-an-rgfa-or-a-plain-gfa-with-paths)) |

```bash
gfa-to-tabix hprc-v2.1-mc-grch38.sv.gfa.gz -o hprc     # rGFA
gfa-to-tabix ecoli.gfa.gz --reference K12 -o ecoli     # plain GFA
```

## A node off the reference is filed under the points where its bubble meets the reference

A bubble is a place where paths part and meet again. In
[overview.gfa](figures/overview.gfa), node s5 comes from CHM13 and has no chr1
coordinate. Its bubble leaves the reference at the end of s2, chr1 20, and
rejoins it at the start of s4, chr1 30, so the tool files s5 under chr1 19-31:
from the first point to the last, with a base added on each side:

![Reference nodes s1 to s4 in a row along chr1, 0 to 40, and CHM13's node s5 above them, linked from s2 and into s4. A box labelled s5 filed under chr1 19-31 encloses s5 and s3, from where s5's link leaves s2 to where its link enters s4, and its foot on the chr1 axis is a thick line from 19 to 31. The region chr1:23-27 is a yellow band across s3. On the right, the node rows of example.graph.bed.gz, whole, under the column heads filed under, node, rank and own coordinate. The rows of s3 and s5, which the query returns, are lit yellow; s5's filed range, chr1 19 31, sits in a chip like the box, and its own coordinate is CHM13 10 25](figures/overview.svg)

A query of chr1:23-27, between the two points, therefore returns s5 beside
s3, with the links that leave the reference to s5 and come back:

```
$ tabix example.graph.bed.gz chr1:23-27
chr1  19  31  L  s2+  s5+  chr1   10  20  0  CHM13  10  25  1
chr1  19  31  L  s5+  s4+  CHM13  10  25  1  chr1   30  40  0
chr1  19  31  N  s5   1    CHM13  10  25
chr1  20  30  N  s3   0    chr1   20  30
```

A query of chr1:13-18 returns s2 alone: s5 meets chr1 at neither base.

| Columns | Node row | Link row |
|---|---|---|
| 1 to 3 | the interval the row is filed under | the same |
| 4 | `N` | `L` |
| 5 on | the node's name, its rank and its own coordinate, such as CHM13 10 to 25 for s5 | the two nodes with their strands, then each one's own coordinate and rank |

Rank is 0 for a node on the reference and higher for one off it. A link is
filed where its bubble is, and a link between two reference nodes under the
points where it leaves and rejoins the reference, so a query inside a bubble
returns every link of the bubble
([layouts](index-details.md#layouts-which-reference-interval-a-row-is-filed-under)).

## The header, node rows and link rows

`<prefix>.graph.bed.gz` is a bgzipped, tab-separated file with a Tabix
index: a header, then one row per node and one per link, each starting
with the reference interval it is filed under
([layouts](index-details.md#layouts-which-reference-interval-a-row-is-filed-under)).
The first rows of `paths.graph.bed.gz` from
`gfa-to-tabix tests/data/paths.gfa --reference ref -o paths`, with each tab
shown as two spaces:

```
#gfa-to-tabix  format:i:2  layout:Z:anchored  graph:Z:6f8a0816aa66e2d6
#samples  alt.1,ref.1
ref#1#chr  0  4  N  1  0  ref#1#chr  0  4  SB:H:3
ref#1#chr  0  9  L  1+  2+  ref#1#chr  0  4  0  ref#1#chr  4  6  0  SB:H:3  SB:H:2
ref#1#chr  0  9  L  1+  3+  ref#1#chr  0  4  0  alt#1#ctg  4  5  1  SB:H:3  SB:H:1
```

| Header line | Meaning |
|---|---|
| `#gfa-to-tabix` | The format, the layout, and `graph:Z:`, a hash of the graph's segments' ids and lengths that ignores their order |
| `#samples` | A plain GFA's assemblies, written `sample.haplotype`, comma-separated, in byte order. A file read by its rGFA tags has no such line |

| Node row | Meaning |
|---|---|
| `anchorSeq anchorStart anchorEnd` | the interval the row is filed under |
| `N` | marks a node row |
| `nodeId` | the segment's id |
| `rank` | 0 on the reference, higher off it |
| `sequence start end` | the node's own coordinate. With `--layout contig` a node is filed under its own coordinate, and these three are absent from the row |
| `SB:H:bits` | the assemblies whose paths visit the node, [one bit each](index-details.md#rows-in-detail-tags-assembly-bits-duplicate-links-and-order). Rows read from rGFA tags have none |

| Link row | Meaning |
|---|---|
| `anchorSeq anchorStart anchorEnd` | the interval the row is filed under |
| `L` | marks a link row |
| `srcId± tgtId±` | the two nodes, each with its strand |
| `srcSeq srcStart srcEnd srcRank` | the source node's coordinate and rank |
| `tgtSeq tgtStart tgtEnd tgtRank` | the target node's |
| `SB:H:bits SB:H:bits` | the source's assemblies, then the target's. Both are named `SB:H:`, so a reader takes them by position, never by name |

## Options

| Option                 | Effect                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------- |
| `--reference <name>`   | For a plain GFA: the PanSN sample, assembly or path to use as reference, or a comma-separated list of them. Needed when the paths name more than one assembly. |
| `-o`, `--out <prefix>` | Output prefix. Default the input name without `.gfa[.gz]`.                              |
| `--layout <layout>`    | `anchored` (default) or `contig`; see [layouts](index-details.md#layouts-which-reference-interval-a-row-is-filed-under). |
| `--max-component <n>`  | Anchored: the tool files a component of more than n nodes under its own coordinates, and a graph track draws it as stubs; `none` files every component under the reference. Default 10000; see [giant components](index-details.md#giant-components---max-component-filed-under-their-own-coordinates). |

## Inputs: an rGFA or a plain GFA with paths

The tool reads a GFA file, plain or gzipped, and recognizes gzip by the file's
first two bytes, whatever the name. `-` reads stdin, given `-o`. The tool takes
coordinates from rGFA tags or from a reference path, depending on which lines
the file has; see
[how the tool tells an rGFA from a plain GFA](index-details.md#how-the-tool-tells-an-rgfa-from-a-plain-gfa).

|                           | rGFA                                                          | Plain GFA                                      |
| ------------------------- | ------------------------------------------------------------- | ---------------------------------------------- |
| Written by                | minigraph, Minigraph-Cactus `*.sv.gfa.gz`                     | pggb, odgi, `vg convert -f`                    |
| Node coordinates from     | the `SN`, `SO` and `SR` tags                                  | the reference's P or W lines                   |
| Assemblies with each node | not in the index, whatever paths the file has                 | an `SB:H:` bitmask on every row                |
| `build`'s bubbles         | `gfatools bubble`, when on PATH                               | a `vg deconstruct -a` VCF, given as `--snarls` |
| `build --tier` default    | 10000 bp                                                      | 50 bp                                          |
| Walk files (`--walks`)    | from its P or W lines, where it has them; minigraph's has none | from a base-level graph with integer node ids  |

Each kind has its own rules for coordinates, path names and what the tool
refuses: [rGFA](index-details.md#rgfa),
[plain GFA](index-details.md#plain-gfa-with-paths) and
[errors](index-details.md#errors).

## Read more

[The index in detail](index-details.md) has:

- [Rows in detail](index-details.md#rows-in-detail-tags-assembly-bits-duplicate-links-and-order),
  for a program that reads them
- [Layouts](index-details.md#layouts-which-reference-interval-a-row-is-filed-under):
  how the tool picks the interval a row is filed under
- [Giant components](index-details.md#giant-components---max-component-filed-under-their-own-coordinates):
  bubbles too large to load, and when to change `--max-component`
- [Scale](index-details.md#scale-memory-index-size-and-coordinates-past-512-mb):
  memory, index size and chromosomes past 512 Mb
- [Wide intervals](index-details.md#wide-intervals-rows-read-by-every-overlapping-query):
  why some regions read more rows than others

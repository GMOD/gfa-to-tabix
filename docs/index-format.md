# The node and link index

The index is a Tabix file of a pangenome graph's nodes and links. Each row starts
with an interval on the reference genome, the one the row is filed under, so one
`tabix` query returns the part of the graph under a region. That includes the
nodes that are not on the reference.

| | |
|---|---|
| **Holds** | one row per node and one per link; no bases and no haplotype paths |
| **Files** | `<prefix>.graph.bed.gz` and its `.tbi` |
| **Coordinates** | the reference genome's, with [two exceptions](#layouts-which-reference-interval-a-row-is-filed-under) |
| **Is it Tabix?** | Yes. `tabix`, htslib and any Tabix library read it |
| **Written from** | an rGFA, or a plain GFA with paths ([inputs](#inputs-an-rgfa-or-a-plain-gfa-with-paths)) |

```bash
gfa-to-tabix hprc-v2.1-mc-grch38.sv.gfa.gz -o hprc     # rGFA
gfa-to-tabix ecoli.gfa.gz --reference K12 -o ecoli     # plain GFA
```

## A node off the reference is filed under the reference its bubble spans

A bubble is a place where paths part and meet again. In
[overview.gfa](figures/overview.gfa), node s5 comes from CHM13 and has no chr1
coordinate. Its bubble leaves the reference at s2 and rejoins it at s4, so the
tool files s5 under chr1 10-40, from the start of s2 to the end of s4:

![Reference nodes s1 to s4 in a row along chr1, 0 to 40, and CHM13's node s5 above them, linked from s2 and into s4. A box encloses s2, s3, s4 and s5, and its foot on the chr1 axis is a thick line from 10 to 40, labelled s5 filed under chr1 10-40. The region chr1:13-18 is a yellow band across s2. On the right, the node rows of example.graph.bed.gz, whole, under the column heads filed under, node, rank and own coordinate. The rows of s2 and s5, which the query returns, are lit yellow; s5's filed range, chr1 10 40, sits in a chip like the box, and its own coordinate is CHM13 10 25](figures/overview.svg)

A query of chr1:13-18 therefore returns s5 beside s2, with the links around them:

```
$ tabix example.graph.bed.gz chr1:13-18
chr1  0   40  L  s1+  s2+  chr1   0   10  0  chr1   10  20  0
chr1  0   40  L  s2+  s3+  chr1   10  20  0  chr1   20  30  0
chr1  0   40  L  s2+  s5+  chr1   10  20  0  CHM13  10  25  1
chr1  10  20  N  s2   0    chr1   10  20
chr1  10  40  L  s3+  s4+  chr1   20  30  0  chr1   30  40  0
chr1  10  40  L  s5+  s4+  CHM13  10  25  1  chr1   30  40  0
chr1  10  40  N  s5   1    CHM13  10  25
```

| Columns | Node row | Link row |
|---|---|---|
| 1 to 3 | the interval the row is filed under | the same |
| 4 | `N` | `L` |
| 5 on | the node's name, its rank and its own coordinate, such as CHM13 10 to 25 for s5 | the two nodes with their strands, then each one's own coordinate and rank |

Rank is 0 for a node on the reference and higher for one off it. A link's
interval can be wider than its two nodes, so that a query inside a bubble
returns every link of the bubble
([layouts](#layouts-which-reference-interval-a-row-is-filed-under)).

## The header, node rows and link rows

`<prefix>.graph.bed.gz` is a bgzipped, tab-separated file with a Tabix
index: a header, then one row per node and one per link, each starting
with the reference interval it is filed under
([layouts](#layouts-which-reference-interval-a-row-is-filed-under)). The
first rows for `tests/data/paths.gfa`, with their columns aligned by
spaces:

```
#gfa-to-tabix  format:i:2  layout:Z:anchored  graph:Z:6f8a0816aa66e2d6
#samples  alt.1,ref.1
ref#1#chr  0  4  N  1  0  ref#1#chr  0  4  SB:H:3
ref#1#chr  0  9  L  1+  3+  ref#1#chr  0  4  0  alt#1#ctg  4  5  1  SB:H:3  SB:H:1
ref#1#chr  0  9  N  3  1  alt#1#ctg  4  5  SB:H:1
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
| `SB:H:bits` | the assemblies whose paths visit the node. Rows read from rGFA tags have none |

| Link row | Meaning |
|---|---|
| `anchorSeq anchorStart anchorEnd` | the interval the row is filed under |
| `L` | marks a link row |
| `srcId± tgtId±` | the two nodes, each with its strand |
| `srcSeq srcStart srcEnd srcRank` | the source node's coordinate and rank |
| `tgtSeq tgtStart tgtEnd tgtRank` | the target node's |
| `SB:H:bits SB:H:bits` | the source's assemblies, then the target's. Both are named `SB:H:`, so a reader takes them by position, never by name |

### Details for a program that reads the rows

- **`graph:Z:`** is a hash of the segment set alone, so two graphs with the
  same segments and different links, paths or reference share it. A walk file
  built from the same GFA has the same `graph:Z:` as the full-resolution
  index; in the index of a graph that
  [fold](subcommands.md#fold-the-coarse-tier-with-small-variants-folded-into-the-reference)
  coarsened, `graph:Z:` is the hash of the graph it was folded to
  ([Header rules](walks-format.md#header-rules))
- **`#samples`:** PanSN haplotypes are integers, so a reader splits a
  name at its last dot, whatever dots the sample name contains, as in
  `GCF_000005845.2.1`. A path without a PanSN name is listed whole. The
  tool refuses a name with a comma
- **`SB:H:`** has one bit per assembly, in the order of `#samples`. Each hex
  digit covers four assemblies, and within a digit the first assembly is the
  lowest bit. With alt.1 and ref.1 as the first two:

  | Bits | Assemblies that visit the node |
  |---|---|
  | `1` | alt.1 |
  | `2` | ref.1 |
  | `3` | both |
  | `01` | the fifth alone |

  In general, assembly i, counted from 0, is bit i % 4 of hex digit i / 4,
  counted from the left. The digits are lowercase, and the tool drops trailing
  zero digits, so the field can have any number of them. SAM uses the type `H`
  for a byte array, so a SAM tag parser misreads or refuses this field
- In the anchored layout, a link has one row per reference sequence. In the
  contig layout, a link has two rows, one under each node's coordinate, so a
  link from a node to itself has two identical rows, as the JBrowse scripts
  wrote it
- A link stated by more than one L line, either way round, as
  `L 1 + 2 +` and `L 2 - 1 -` are, gets the rows of one, as the first
  L line wrote it
- The tool writes both nodes' bits on a link row, because a link can reach a
  node no node row of the query returns, such as a repeat copy megabases away
  on a pggb graph
- The tool sorts rows by sequence name in byte order, then by start, then
  by the whole line in byte order

## Options

| Option                 | Effect                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------- |
| `--reference <name>`   | For a plain GFA: the PanSN sample, assembly or path to use as reference, or a comma-separated list of them. Needed when the paths name more than one assembly. |
| `-o`, `--out <prefix>` | Output prefix. Default the input name without `.gfa[.gz]`.                              |
| `--layout <layout>`    | `anchored` (default) or `contig`; see [layouts](#layouts-which-reference-interval-a-row-is-filed-under). |
| `--max-component <n>`  | Anchored: the tool files a component of more than n nodes under its own coordinates, and a graph track draws it as stubs; `none` files every component under the reference. Default 10000; see [giant components](#giant-components---max-component-filed-under-their-own-coordinates). |

## Layouts: which reference interval a row is filed under

A reference query has to return the alternate alleles at a locus, though their
nodes lie off the reference. The tool files each row under an interval chosen
so that they come back, and `--layout` sets how it chooses. Rows have a node's
own coordinates in two cases: the `contig` layout, and
[components too large to file under the reference](#giant-components---max-component-filed-under-their-own-coordinates).

**`anchored`** (default):

- The tool files a reference node (rank 0) under its coordinate
- The tool files every other node under the reference interval its bubble
  hangs from. The nodes joined to it without passing through the reference form one
  component, whose interval runs from the first to the last reference node it
  links to
- The tool files a link under the interval that covers what both of its nodes
  reach. A node in a component reaches the component's interval, and a
  reference node reaches its coordinate, the components hanging from it and
  the reference nodes it links to
- One region query then returns the whole graph under a region, however
  deeply alleles nest. A window inside a large bubble returns every allele of
  that bubble
- The query returns every link with a node under the region and every link
  between the nodes those lead to. It also returns links of neither kind, so a
  reader keeps a link when one of its nodes came back as a node row, or when
  both are far ends of links it kept
- A link between two reference nodes on opposite sides of the region, such as a
  deletion that spans it, touches no node under the region. The query returns
  it all the same, and a reader that wants it drawn keeps it too
- A component that links to two reference sequences gets a row under each.
  The tool files a component that links to none under its own coordinates
- The tool files a zero-length node under one base, since htslib's `tabix`
  skips a row with an empty interval when the window starts at it; its
  coordinate in the later columns stays exact

**`contig`**: the tool files every node under its own coordinate. A reader has to follow links from the reference onto other contigs,
one round of queries per step, and the index covers every contig in the graph.
Use it to browse the graph from a non-reference assembly's coordinates. A
zero-length node keeps its empty interval, as the JBrowse scripts wrote it, so
a window that starts at the node misses it.

## Giant components (`--max-component`) filed under their own coordinates

pggb grows components of millions of nodes across reference gaps and repeat
arrays. Filed under the reference, such a component would come back whole with
every window over it, more rows than a browser can load.

- The tool files a component of more than `--max-component` nodes, default
  10,000, under its own coordinates instead. Each of its nodes sits at its
  position on the first haplotype path that reaches it
- At a locus under a moved component, the graph track draws the reference and
  a faded dead-end node at each place the component joins it, and hovering
  that node shows that the component is too large to draw there
- The tool lists each moved component on stderr with the reference interval
  it would have filed under:

```
3 of the graph's components are over --max-component 10000, so a graph track draws them as stubs; --max-component none files them under the reference:
  3506022 nodes under GRCh38#0#chrY:26640509-56821961
  202687 nodes under GRCh38#0#chrY:12508026-56887902
  31798 nodes under GRCh38#0#chrY:11531191-11650765
```

- Walk files (`--walks`) and `--layout contig` have no limit, so a haplotype
  view still draws every path through the region
- **Raise `--max-component`** to draw a moved bubble whole; every window under the bubble
  then reads all its nodes. `--max-component 50000` draws the third component
  above whole and leaves the two giants moved
- **`--max-component none`** files every component under the reference
- **Lower `--max-component`** when windows still load slowly, since a window
  reads about N node rows at most, plus their links
- `build` and `fold` take the same option and apply it to the coarse tier too
- A moved component's nodes spread over the contigs of the assemblies whose
  paths reach them first, and a link between two contigs gets a row on each
- Readers cannot yet expand a stub into the moved component.
  [ADR 0005](adr/0005-giant-components.md) has the measurements

## Inputs: an rGFA or a plain GFA with paths

The tool reads a GFA file, plain or gzipped, and recognizes gzip by the file's
first two bytes, whatever the name. `-` reads stdin, given `-o`. The tool takes
coordinates from rGFA tags or from a reference path, depending on which lines
the file has; see
[how the tool tells an rGFA from a plain GFA](#how-the-tool-tells-an-rgfa-from-a-plain-gfa).

|                           | rGFA                                                          | Plain GFA                                      |
| ------------------------- | ------------------------------------------------------------- | ---------------------------------------------- |
| Written by                | minigraph, Minigraph-Cactus `*.sv.gfa.gz`                     | pggb, odgi, `vg convert -f`                    |
| Node coordinates from     | the `SN`, `SO` and `SR` tags                                  | the reference's P or W lines                   |
| Assemblies with each node | not in the index, whatever paths the file has                 | an `SB:H:` bitmask on every row                |
| `build`'s bubbles         | `gfatools bubble`, when on PATH                               | a `vg deconstruct -a` VCF, given as `--snarls` |
| `build --tier` default    | 10000 bp                                                      | 50 bp                                          |
| Walk files (`--walks`)    | from its P or W lines, where it has them; minigraph's has none | from a base-level graph with integer node ids  |

### rGFA

- An rGFA has `SN`, `SO` and `SR` tags on every S line. The tool copies each
  S line's `SN` (sequence), `SO` (offset) and `SR` (rank: 0 for the reference,
  higher for a node another assembly contributed)
- Written by: minigraph (`-cxggs`), and the minigraph stage of
  Minigraph-Cactus (`*.sv.gfa.gz`)
- Command: `gfa-to-tabix graph.gfa.gz -o prefix`
- **Paths:** rGFA is GFA with those tags on every segment and no overlaps
  between segments. The rGFA specification neither requires nor forbids P and
  W lines. minigraph writes none and names its nodes `s1`, `s2`, so from its
  graphs gfa-to-tabix writes an index and no walk files
- **An rGFA with paths:** `vg convert -f --rgfa-path <path>` writes the named
  path as tags on its segments in place of its line, and keeps the other
  paths as W lines. gfa-to-tabix reads a reference from a line, so add
  `--rgfa-pline`, which writes that path as a line too, and name it with
  `--reference`, or with `--refs` for walk files
- **Orientation:** where the line a segment's `SN` names reads the
  segment reversed, at the pass that starts at its `SO`, or else at its
  first, the tool turns the segment to read forward, as it turns a plain
  GFA's. `fold` then folds such a graph as bandage-core's `foldVariants`
  does
- Bubbles need `gfatools` on PATH; see
  [build](subcommands.md#build)

### Plain GFA with paths

- Written by: pggb (`*.smooth.final.gfa`), `odgi view -i graph.og -g`,
  `vg convert -f graph.gbz`, and base-level Minigraph-Cactus (`*.gfa.gz`, or
  the GBZ through `vg convert -f`)
- Paths are P lines or W lines, named `sample#haplotype#contig` (PanSN) where
  possible
- Command: `gfa-to-tabix graph.gfa.gz --reference K12 -o prefix`
- `--reference` takes a PanSN sample, an assembly or a path name. A path
  name is the sequence name its line reads as (below) or the name as the P
  line writes it, suffix and all; the tool reads no suffix out of the
  option's own text. A sample with several
  haplotypes anchors on the first in byte order, `HG002#1` before `HG002#2`
- `--reference` also takes a comma-separated list, and every assembly an item
  names is reference, at rank 0. In a genome whose paths have no PanSN names,
  the tool counts each path as an assembly, so `--reference chr1,chr2` anchors
  on both. A list that names two PanSN assemblies, such as `GRCh38,CHM13` or
  `HG002#1,HG002#2`, stops with an error, because a list names the paths of
  one genome
- Without `--reference`, the reference is the one assembly the paths name. A
  graph with more than one stops with an error, since no line in a plain GFA
  marks the reference
- **Coordinates:** the tool walks every path of the reference first, then every
  other path, each group in byte order of name and then start, summing node
  lengths. A node takes the path name and position of the first path to reach
  it, at rank 0 on the reference and rank 1 elsewhere. The rows are the same
  for any order of the P and W lines, which `vg convert` changes from run to
  run
- **Where a path starts:** a W line starts at its start column. A P line
  starts at the position its name gives, read by the same rule
  [walk files](walks-writer.md#path-names) use, and the rest of the name is
  the sequence name; a P line with no suffix starts at 0. So
  `P REF#0#chr:100-109` over 9 bp puts its first node at `REF#0#chr` 100,
  and over any other length it is the sequence `REF#0#chr:100-109` from 0
- **Refused, as by `--walks`:** a P line whose name states an end
  its steps don't reach or is a suffix alone, a W line whose end column is
  not its start plus its nodes' lengths, and two lines of one sequence that
  overlap or start at the same base
- **A W line with no steps** is left out once its end column is checked,
  as `--walks` leaves it out
- **Segments no path visits** have no row, nor do their links; the tool
  counts them on stderr
- **Blunt graphs only:** summing node lengths gives the path coordinate only
  when nodes abut, so a plain GFA needs overlaps `*` or `0M`
- **Orientation:** when the first path to reach a node reads it reversed, the
  tool turns the node to read forward before writing anything, and every link
  end on it takes the other strand. The reference then runs forward in the
  index, as in an rGFA's index, and only a haplotype that reads against the
  reference shows as an inversion
- **Collapsed repeats:** pggb merges the copies of a repeat into shared nodes
  the reference passes more than once. Such a node has one row, at its first
  pass. A window over a later pass returns no row for the node, only its links,
  which the tool files under an interval covering both passes, so they can span
  megabases
  ([wide intervals](#wide-intervals-rows-read-by-every-overlapping-query)).
  [Walk files](walks-writer.md#repeats-in-pggb-graphs) place each
  haplotype step at the nearest pass instead
- Bubbles come from a `vg deconstruct -a` VCF; see
  [bubbles](subcommands.md#bubbles-a-plain-gfas-bubble-file-from-a-snarl-vcf)

### How the tool tells an rGFA from a plain GFA

- Every S line has an `SN` tag, and no `--reference`: rGFA
- Some S lines have `SN` tags and the graph has no P or W lines: rGFA, which
  leaves out the untagged segments
- Anything else: plain GFA

### Errors

The tool stops before writing anything on these:

- `the paths name 5 assemblies; pick the reference with --reference, ...`:
  a plain GFA with more than one assembly and no `--reference`. The message
  lists the assemblies, the first 20 and a count of the rest
- `--reference NOPE matches no path; have: K12#0#chr`: the name, or one item
  of the list, matches no path. The message lists the paths the graph has
- `link 1->2 has a non-blunt overlap (5M)`: the graph's nodes overlap. The
  message says to blunt the graph first, or use an rGFA
- `no P or W lines, and the S lines carry no rGFA tags`: the file has neither
  coordinate source
- `path a,b#1#ctg names the assembly a,b.1, which holds a comma`: `#samples`
  lists assemblies comma-separated, so a comma in one would misnumber every
  `SB:H:` bit after it. SAM's reference names forbid commas too

## Scale: memory, index size and coordinates past 512 Mb

- The tool holds the whole graph in memory, and memory grows with total
  path length. HPRC's whole-genome SV rGFA indexes in seconds on a laptop.
  A pggb chromosome needs memory on the order of its GFA's size, so for
  a larger graph use [`--walks`](walks-format.md)
- The `contig` indexes are much larger than the `anchored` ones, because a
  Tabix index holds 8 bytes per 16 kb of every contig
- A Tabix index holds coordinates up to 512 Mb. A file with a row past that
  gets a `.csi` index instead, which holds up to 34 Gb, and every other file
  keeps its `.tbi`. htslib and JBrowse read both; JBrowse needs `"csi": true`
  in the track's adapter
- [Measurements](placement/index-measurements.md) has the times, memory
  and row counts

## Wide intervals: rows read by every overlapping query

A row with a wide interval overlaps every window inside it, so every query
there reads it. Rows sort by start, so wide rows lie scattered through the file
and a reader reads a separate compressed block for each.

- **Minigraph-Cactus and rGFA graphs:** the reference passes each node once,
  so no interval spans megabases for a repeat's sake. An interval still runs
  from the start of the first reference node its component links to to the
  end of the last, so a small bubble between two long reference nodes is
  filed under both of them whole, and every window on either returns it
- **Giant components:** without `--max-component`, a window under a pggb
  component of millions of nodes returns all of it. The default limit caps
  a window's node rows, though its link rows can still run to tens of
  thousands in a repeat ([ADR 0005](adr/0005-giant-components.md))
- **pggb graphs:** a node the reference passes several times has one
  coordinate, its first pass, so its links and the alleles beside it span
  every pass, and a window in a repeat reads megabytes of rows, most of them
  from far outside it. The tool keeps this placement
  ([ADR 0008](adr/0008-index-keeps-its-placement.md))
- **@gmod/tabix** reads about ten times the bytes htslib's `tabix` reads for
  a small window, because it reads a whole index chunk where htslib stops at
  the first row past the window
- [Measurements](placement/index-measurements.md#wide-intervals) has the
  cause in the code and the numbers behind each of these

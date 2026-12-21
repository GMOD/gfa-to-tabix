# The node and link index in detail

[The node and link index](index-format.md) has the file's purpose, an example
and every column. This page has the rules behind them.

## Rows in detail: tags, assembly bits, duplicate links and order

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

## Layouts: which reference interval a row is filed under

A reference query has to return the alternate alleles at a locus, though their
nodes lie off the reference. The tool files each row under an interval chosen
so that they come back, and `--layout` sets how it chooses. Rows have a node's
own coordinates in two cases: the `contig` layout, and
[components too large to file under the reference](#giant-components---max-component-filed-under-their-own-coordinates).

**`anchored`** (default):

- The tool files a reference node (rank 0) under its coordinate
- The tool files every other node under the points where its bubble meets
  the reference. The nodes joined to it without passing through the
  reference form one component, and each link from the component to a
  reference node meets the reference at one point: the end of that node the
  link leaves or enters, as the link's strand on it says. The component's
  interval runs from its first point to its last, a base wider on each side,
  so a window that starts or ends at a point returns it
- The tool files a link with a node off the reference where that node's
  component is, and a link between two reference nodes under the points where
  it leaves and enters them, so a deletion is filed from where it leaves the
  reference to where it rejoins it
- The points where a row's component meets a reference sequence set the
  interval it is filed under, and nothing else does: a small bubble between
  two long reference nodes is filed under a few bases, not under either node
- One region query then returns the whole graph under a region, however
  deeply alleles nest: every reference node in it, every component that
  meets the reference in it or on both sides of it, and their links. A window
  inside a large bubble returns every allele of that bubble
- Every link the query returns has a node off the reference that the query
  returns, or meets the reference in the region or on both sides of it. Its
  other node can be a reference node beside the region, which no node row of
  the query returns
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

## Input rules: rGFA, plain GFA and errors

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
- **Orientation:** an rGFA with paths can have a segment that its own path,
  the one `SN` names, reads reversed. The tool turns that segment to read
  forward, as it turns a plain GFA's. Where the path passes the segment more
  than once, the pass that starts at `SO` decides, or the first pass where
  none starts there. `fold` then folds such a graph as bandage-core's
  `foldVariants` does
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
  so no interval spans megabases for a repeat's sake. An interval runs from
  where a component leaves the reference to where it rejoins it, so only an
  allele that rejoins far from where it left is filed wide: on HPRC v2.1's SV
  rGFA, at most 1.04 Mb, and a median 201 bp for a node off the reference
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

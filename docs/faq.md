# FAQ

gfa-to-tabix writes two kinds of file. Most questions start with which one you
have:

| | Node and link index | Walk file |
|---|---|---|
| File name | `out.graph.bed.gz` + `.tbi` | `out.GRCh38.walks.gz` + `.idx` |
| Holds | the graph's nodes and links | every haplotype's path |
| Is it Tabix? | yes | no, it is gfa-to-tabix's own format |
| Query it with | `tabix`, or any Tabix library | [@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js) |
| Command | `gfa-to-tabix graph.gfa -o out` | `gfa-to-tabix graph.gfa --walks --refs GRCh38 -o out` |
| Described in | [The node and link index](index-format.md) | [Walk files in brief](walks-format-in-brief.md) |

## The formats

### Do I need both files?

The index is enough to draw the graph: its nodes, its links and, from a plain
GFA, which assemblies visit each node. To draw the path of each haplotype, you
need a walk file.

### Why is a walk file not a Tabix file?

It could be one, and earlier versions were, but reading a region then took
more bytes or more requests. A Tabix query picks out single rows, but a
haplotype's row in a walk file means nothing without the reference and detour
rows of its tile. A reader therefore needs whole tiles, and finds them in a
table of each tile's bytes. CRAM files work the same way, with a `.crai` that
lists the bytes of each container.

[ADR 0010](adr/0010-walks-unit-table.md) measured three ways of filing the
rows in a Tabix file:

| Rows filed under | Result |
|---|---|
| each row's own position | `tabix` queries work, but a region takes several times the bytes |
| the tile's stretch | close to the table's bytes, but with more requests, made-up coordinates for some rows, a patched reader, and an index that re-running `tabix` degrades |
| the first base of the tile | a plain `tabix` query returns nothing for most regions |

### Can I read a walk file without JavaScript?

Yes. It is gzipped text, so `zcat` prints it.
[walks-brief.py](../scripts/walks-brief.py) is a short Python reader that
prints the whole file's W and P lines back. gfa-to-tabix has no command that
prints one region the way `tabix` does, but the
[specification](walks-format.md) has what you need to write a reader.

### Are coordinates 0-based or 1-based?

Both files store 0-based, half-open coordinates, as BED does. Regions written
`chr1:31-60`, as `tabix` and these pages write them, are 1-based, so that one
is `30 60` in a file.

### What does "format 8" mean?

It is the version of the walk format, written as `format:i:8` on the file's
first line. @gmod/gfa-tabix refuses any other version, so rebuild an older
file from its GFA. The node and link index has its own version number,
currently `format:i:2`.

### Can I rebuild my GFA from these files?

No, so keep the GFA. A walk file gives back the path of each W and P line that
touches the reference, but the index leaves out the bases, the GFA's other tags
and, for a plain GFA, the segments no path visits.

## Making the files

### Which graphs work?

| Graph from | Index | Walk file |
|---|---|---|
| Minigraph-Cactus, base-level GFA or GBZ through `vg convert -f` | yes | yes |
| pggb | yes | yes, with [a caveat for repeats](#why-is-a-haplotype-missing-or-in-pieces-in-my-region) |
| minigraph, or Minigraph-Cactus `*.sv.gfa.gz` | yes | only after [from-gaf](subcommands.md#from-gaf) adds the paths |
| an assembly graph with no paths and no rGFA tags | no | no |

[Inputs](index-format.md#inputs-an-rgfa-or-a-plain-gfa-with-paths) has the
rules for the index, and
[Writing walk files](walks-writer.md#reading-the-gfa-the-reference-lines-left-out-and-errors)
those for walk files.

### Can I use coordinates other than GRCh38's?

- **Walk files:** yes, those of any sample with paths in the graph.
  `--refs GRCh38,CHM13` writes one file per sample, and each answers regions on
  that sample
- **The index of a plain GFA:** yes, `--reference` picks the sample
- **The index of an rGFA:** it uses the reference the graph was built on

### Do I need a server?

No. Put the files on any web host that answers HTTP range requests, such as
an S3 bucket. [Hosting](walks-reading.md#hosting-a-walk-file-on-a-static-web-host)
says what the host must support.

### Are there files I can try?

jbrowse.org hosts walk files of the HPRC v2.1 graphs
([URLs](walks-reading.md#readers-and-hosted-hprc-files)).

## Reading the results

### Which viewers open these files?

- [JBrowse 2's graph plugin](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer)
  reads both, and [`build`](subcommands.md#build) writes its track config
- [ggbandage](https://github.com/GMOD/ggbandage), an R package, reads both
- [panbandage](https://github.com/GMOD/panbandage), in a web browser, reads walk
  files

### Why does a query return nodes from outside my region?

The index files a node that is off the reference under the whole stretch of
reference its bubble spans. A region inside a large bubble therefore returns
all of that bubble's alleles
([layouts](index-format.md#layouts-which-reference-interval-a-row-is-filed-under)).

### Why is a haplotype missing or in pieces in my region?

- **It skips the region.** It has no `walk` row in the tile, and its
  `departure` row gives where it left the reference and where it rejoined
- **The region is in a repeat.** pggb merges the copies of a repeat into shared
  nodes, and gfa-to-tabix stores each haplotype's steps on them at one copy.
  A haplotype can also step onto a distant paralog and back, and those steps
  are stored at the paralog. Minigraph-Cactus graphs rarely have either
  ([repeats in pggb graphs](walks-writer.md#repeats-in-pggb-graphs))
- **The tile was too large.** In satellite arrays some paths are drawn as plain
  blocks until you open them
  ([abridged tiles](walks-format.md#abridged-tiles))
- **It never touches the reference.** A path with no node on the reference
  is not in the file

### How does this compare with gbz-base and gfaidx?

gfa-to-tabix is built for a browser reading from a static web host, and
gbz-base and gfaidx for a local disk. A gbz-base database grows far more slowly
with the number of haplotypes than a walk file does.
[Comparison](comparison.md) has the measurements and which to pick.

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

[Input rules](index-details.md#input-rules-rgfa-plain-gfa-and-errors) has the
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

## Complex regions

[Complex regions](complex-regions.md) explains these in full, with figures.

### What is a departure?

One haplotype leaving the reference at one position and rejoining it at
another, such as a jump over 50 kb. The file has a row for each one that a
single tile cannot show, so a viewer in the middle of the jump still knows
the haplotype passes
([more](complex-regions.md#departures-where-a-haplotype-leaves-the-reference-and-where-it-comes-back)).

### How are very complex regions stored, such as satellite arrays?

A tile has a size budget. Over it, gfa-to-tabix moves the largest paths out of
the tile and leaves each in two forms: a short one with lengths alone, and a
full one that a viewer loads per haplotype
([more](complex-regions.md#abridged-tiles-regions-too-large-to-read-whole)).

### Can I trust where a haplotype is placed in a repeat?

Where the reference passes each node once, yes. Where the graph merges the
copies of a repeat, gfa-to-tabix picks a copy for each step, and the file marks
those places as a choice
([more](complex-regions.md#repeats-when-the-reference-passes-the-same-node-twice)).

### Can I fetch only some haplotypes?

Yes, by sample or haplotype name. It makes a region faster to decode and draw,
but saves little download outside the most complex regions, because a tile holds every
haplotype
([more](complex-regions.md#reading-some-of-the-haplotypes)).

### Why does the viewer ask me to zoom in?

The region holds more bytes, steps or nodes than the reader's limits allow, and
a narrower one usually fits
([more](complex-regions.md#regions-over-the-readers-limits)).

## Reading the results

### Which viewers open these files?

- [JBrowse 2's graph plugin](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer)
  reads both, and [`build`](subcommands.md#build) writes its track config
- [ggbandage](https://github.com/GMOD/ggbandage), an R package, reads both
- [panbandage](https://github.com/GMOD/panbandage), in a web browser, reads walk
  files

### Why does a query return nodes from outside my region?

The index files a node that is off the reference under the stretch from where
its bubble leaves the reference to where it rejoins it. A region inside a
large bubble therefore returns all of that bubble's alleles
([layouts](index-details.md#layouts-which-reference-interval-a-row-is-filed-under)).

### Why is a haplotype missing or in pieces in my region?

| What you see | Why |
|---|---|
| it crosses the region without any nodes | it jumps over the region, and its [departure](complex-regions.md#departures-where-a-haplotype-leaves-the-reference-and-where-it-comes-back) says from where to where |
| it is in several pieces | it goes somewhere else and comes back, often to [another copy of a repeat](complex-regions.md#repeats-when-the-reference-passes-the-same-node-twice) |
| part of it says "length only" | its nodes there were [too many to load](complex-regions.md#abridged-tiles-regions-too-large-to-read-whole) with the region |
| it is not there | its assembly has a gap, its steps are filed at another copy of a repeat, or its path never touches the reference |

### How does this compare with gbz-base and gfaidx?

gfa-to-tabix is built for a browser reading from a static web host, and
gbz-base and gfaidx for a local disk. A gbz-base database grows far more slowly
with the number of haplotypes than a walk file does.
[Comparison](comparison.md) has the measurements and which to pick.

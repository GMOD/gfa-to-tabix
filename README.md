# gfa-to-tabix

gfa-to-tabix indexes a pangenome graph by genome coordinate, so a browser can
fetch any region of it from a static web host without downloading the whole
graph. In JavaScript, [@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js)
reads the files gfa-to-tabix writes, as
[@gmod/bam](https://github.com/GMOD/bam-js) reads BAM.

- **In:** a GFA file (`.gfa` or `.gfa.gz`): an rGFA from minigraph or
  Minigraph-Cactus (`*.sv.gfa.gz`), or a plain GFA with P or W lines from pggb,
  odgi or `vg convert -f`
- **Out:** a node and link index, `<prefix>.graph.bed.gz` and its `.tbi`: a
  Tabix-indexed BED file that a graph track reads at any locus, through
  @gmod/gfa-tabix's `GfaTabixFile`
- **Out, with `--walks`:** walk files, `<prefix>.GRCh38.walks.gz` and its
  `.idx`, holding every haplotype's path through the graph. They are
  gfa-to-tabix's own format, not Tabix, read by @gmod/gfa-tabix's `WalkFile`
- The tool is one static binary and needs no bgzip or tabix

## Quick start

```bash
curl -fL https://github.com/GMOD/gfa-to-tabix/releases/latest/download/gfa-to-tabix-x86_64-unknown-linux-musl.tar.gz \
  | tar xz --strip-components=1 gfa-to-tabix-x86_64-unknown-linux-musl/gfa-to-tabix

# rGFA: coordinates come from its SN/SO/SR tags
./gfa-to-tabix build hprc-v2.1-mc-grch38.sv.gfa.gz -o hprc --assembly hg38

# plain GFA: coordinates come from the reference's path
./gfa-to-tabix build ecoli.gfa.gz --reference K12 -o ecoli
```

- `build` writes the index, which @gmod/gfa-tabix reads, and everything else a
  JBrowse graph track reads, including a
  [track config](docs/subcommands.md#the-jbrowse-config)
- [Releases](https://github.com/GMOD/gfa-to-tabix/releases) also has a macOS
  binary for Apple silicon, and `cargo install gfa-to-tabix` builds one with
  Rust 1.91 or later

## Haplotype paths

```bash
vg convert -f chr22.gbz > chr22.gfa
./gfa-to-tabix chr22.gfa --walks --refs GRCh38 -o chr22
```

`--walks` reads a base-level GFA with integer node ids and W or P lines, as `vg
convert -f` writes from a GBZ. The command writes `chr22.GRCh38.walks.gz` in
walk format 8, gfa-to-tabix's own format, and the small
`chr22.GRCh38.walks.gz.idx` beside it.

A walk file cuts the paths into tiles along GRCh38. In each tile it writes the
reference's path once, each detour once, and each haplotype as the detours it
takes, so a haplotype's row means nothing without the rest of its tile, and a
viewer needs whole tiles. Each tile is compressed on its own, a table at the end
of the file gives each tile's bytes, and the `.idx` says where the table is:

![chr22.GRCh38.walks.gz, marked a walk file and not Tabix, as a strip of its parts in byte order: the header, tile 0, tile 30, tile 60, the table and the end-of-file block. Step 1: a box for chr22.GRCh38.walks.gz.idx says where chr22's table is and points at the table. The table is opened out below it as three rows, a stretch of chr22, the tile and its byte range. Step 2: the region chr22:31-60 points into the table and lights the row of tile 30. Step 3: that row points back at tile 30 in the strip, lit as one request for its byte range](docs/figures/walks-readme.svg)

Why not Tabix, when tiles are genomic ranges? It could be, and earlier versions
were. Getting a tile's rows back together meant filing each row under a made-up
coordinate, a plain `tabix` query returned nothing for most regions, and a
region cost more bytes and requests than the table does ([ADR
0010](docs/adr/0010-walks-unit-table.md)). The table is what a CRAM file's
`.crai` is to its containers. The node and link index is a Tabix file, because
its rows are complete records at their own ranges.

The file is BGZF text, so `zcat` prints it. @gmod/gfa-tabix's `WalkFile` reads
the `.idx` and the table, fetches the tiles over a region by range request, and
rebuilds every haplotype's path through the region. Where a path crosses a tile
without a node in it, a small unit beside the tile records where it went, and
the same request fetches it ([Walk files in
brief](docs/walks-format-in-brief.md), [how a read
works](docs/walks-reading.md#reading-a-window)).

## Gallery

Drawn from gfa-to-tabix's files of the HPRC v2.1 graph by the
[JBrowse graph plugin](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer)
and [ggbandage](https://github.com/GMOD/ggbandage).

<table>
<tr>
<td width="33%"><a href="https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer/blob/main/docs/haplotypes.md#walk-rows"><img src="https://raw.githubusercontent.com/GMOD/jbrowse-plugin-graphgenomeviewer/main/img/walk_rows_kiv2.png" width="100%" alt="A JBrowse view of LPA's KIV-2 repeat with one bar per haplotype, its length in kb and in repeat units"></a><br>LPA's KIV-2 repeat length, a row per haplotype</td>
<td width="33%"><a href="https://github.com/GMOD/ggbandage/blob/main/docs/gallery.md#amylase-haplotypes-from-146-to-474-kb"><img src="https://raw.githubusercontent.com/GMOD/ggbandage/main/gallery/amylase_rows.png" width="100%" alt="Walk rows over the amylase genes for GRCh38 and seven haplotypes, from 146 kb to 474 kb long"></a><br>Amylase haplotypes from 146 to 474 kb</td>
<td width="33%"><a href="https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer/blob/main/docs/tube-maps.md#routes-and-tube-colour"><img src="https://raw.githubusercontent.com/GMOD/jbrowse-plugin-graphgenomeviewer/main/img/tube_map_c4_routes_by_population.png" width="100%" alt="A tube map of C4 in JBrowse, one tube per route, coloured by superpopulation"></a><br>C4 routes by superpopulation</td>
</tr>
<tr>
<td width="33%"><a href="https://github.com/GMOD/ggbandage/blob/main/docs/gallery.md#cyp2d6-deletion-as-a-dashed-edge-past-the-gene"><img src="https://raw.githubusercontent.com/GMOD/ggbandage/main/gallery/cyp2d6_deletion.png" width="100%" alt="The CYP2D6 graph drawn force-directed, with a dashed link crossing from before CYP2D6 to after it"></a><br>CYP2D6 and the link that skips it</td>
<td width="33%"><a href="https://github.com/GMOD/ggbandage/blob/main/docs/gallery.md#core-shell-and-cloud-at-gstm1"><img src="https://raw.githubusercontent.com/GMOD/ggbandage/main/gallery/gstm1_core.png" width="100%" alt="The GSTM1 graph, each node coloured by the share of HPRC haplotypes through it"></a><br>GSTM1's nodes by share of haplotypes</td>
<td width="33%"><a href="https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer/blob/main/docs/haplotypes.md#facets"><img src="https://raw.githubusercontent.com/GMOD/jbrowse-plugin-graphgenomeviewer/main/img/force_kiv2_facet.png" width="100%" alt="KIV-2 in a JBrowse graph track, one panel per haplotype showing its own loops"></a><br>KIV-2, a panel per haplotype</td>
</tr>
</table>

## Docs

- [The node and link index](docs/index-format.md): inputs, reference choice,
  layouts, giant components, columns and scale
- [Walk files in brief](docs/walks-format-in-brief.md): the ideas of the
  walk format in short, on one small example
- [Walk files by example](docs/walks-format-by-example.md): the example's
  walk file read line by line, with every column explained
- [Walk format 8](docs/walks-format.md): the specification, with every
  unit, row and rule
- [Writing walk files](docs/walks-writer.md): the `--walks` options, where
  gfa-to-tabix files a step and how it reads path names
- [Reading walk files](docs/walks-reading.md): the reader programs,
  hosting and how a reader reads a region
- [Subcommands](docs/subcommands.md): `build` and its JBrowse config, `bubbles`,
  `fold` and `paths`
- [Comparison with gbz-base and gfaidx](docs/comparison.md): how the three
  formats differ and which to pick
- [Developing](docs/developing.md): the checks CI runs and the design
  decisions

## See also

- [jbrowse-plugin-graphgenomeviewer](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer):
  draws these graphs as a JBrowse 2 track
- [BandageJS](https://github.com/GMOD/BandageJS): draws a region of a walk file
  in a web browser
- [ggbandage](https://github.com/GMOD/ggbandage) (R): Bandage-style figures as
  ggplot2 layers
- [JBrowse's guide to hosting your own graph](https://jbrowse.org/jb2/docs/tutorials/pangenome_prepare_graph/)

## License

Apache-2.0

# gfa-to-tabix

gfa-to-tabix indexes a pangenome graph by genome coordinate, so a browser can
fetch any region of it from a static web host without downloading the whole
graph. It reads a GFA and writes two kinds of file:

| | Node and link index | Walk file |
|---|---|---|
| **Holds** | the graph's nodes and links | every haplotype's path |
| **Files** | `out.graph.bed.gz` + `.tbi` | `out.GRCh38.walks.gz` + `.idx` |
| **Format** | Tabix | gfa-to-tabix's own, not Tabix ([why](docs/faq.md#why-is-a-walk-file-not-a-tabix-file)) |
| **Command** | `gfa-to-tabix graph.gfa -o out` | `gfa-to-tabix graph.gfa --walks --refs GRCh38 -o out` |
| **Input** | an rGFA from minigraph or Minigraph-Cactus, or a plain GFA with P or W lines | a base-level GFA with P or W lines |
| **How it works** | [The node and link index](docs/index-format.md) | [Walk files in brief](docs/walks-format-in-brief.md) |

In JavaScript, [@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js) reads
both, as [@gmod/bam](https://github.com/GMOD/bam-js) reads BAM. The tool is one
static binary and needs no bgzip or tabix.

## Quick start: download the binary and index a graph

```bash
curl -fL https://github.com/GMOD/gfa-to-tabix/releases/latest/download/gfa-to-tabix-x86_64-unknown-linux-musl.tar.gz \
  | tar xz --strip-components=1 gfa-to-tabix-x86_64-unknown-linux-musl/gfa-to-tabix

# rGFA: coordinates come from its SN/SO/SR tags
./gfa-to-tabix build hprc-v2.1-mc-grch38.sv.gfa.gz -o hprc --assembly hg38

# plain GFA: coordinates come from the reference's path
./gfa-to-tabix build ecoli.gfa.gz --reference K12 -o ecoli
```

- Without a subcommand, `gfa-to-tabix graph.gfa` writes the index alone.
  [`build`](docs/subcommands.md#build) writes it with the other files a
  JBrowse graph track reads, a
  [track config](docs/subcommands.md#the-jbrowse-config) among them
- ggbandage and panbandage also draw haplotypes from a walk file, which
  [`--walks`](#haplotype-paths-in-walk-files) writes
- [Releases](https://github.com/GMOD/gfa-to-tabix/releases) also has a macOS
  binary for Apple silicon, and `cargo install gfa-to-tabix` builds one with
  Rust 1.91 or later

## Haplotype paths in walk files

```bash
vg convert -f chr22.gbz > chr22.gfa
./gfa-to-tabix chr22.gfa --walks --refs GRCh38 -o chr22
```

`--walks` reads a base-level GFA with integer node ids and W or P lines, as `vg
convert -f` writes from a GBZ. The command writes `chr22.GRCh38.walks.gz` in
walk format 8, and the small `chr22.GRCh38.walks.gz.idx` beside it. The paths
are split into tiles along the reference, so a reader fetches only the tiles
over a region ([walk files in brief](docs/walks-format-in-brief.md)).

A minigraph rGFA has no W or P lines, so `gfa-to-tabix from-gaf` writes them
from each assembly mapped back onto the graph
([from-gaf](docs/subcommands.md#from-gaf)). A graph built with
Minigraph-Cactus instead has base-level walks, and the build also writes a VCF ([two routes](docs/walks-from-assemblies.md)).

## Gallery: HPRC loci drawn from gfa-to-tabix's files

The [JBrowse graph plugin](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer)
and [ggbandage](https://github.com/GMOD/ggbandage) drew these figures from
gfa-to-tabix's files of the HPRC v2.1 graph.

<table>
<tr>
<td width="50%"><a href="https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer/blob/main/docs/tube-maps.md#routes-and-tube-colour"><img src="https://raw.githubusercontent.com/GMOD/jbrowse-plugin-graphgenomeviewer/main/img/tube_map_c4_routes_by_population.png" width="100%" alt="A tube map of C4 in JBrowse, one tube per route, coloured by superpopulation"></a><br>C4 routes by superpopulation</td>
<td width="50%"><a href="https://github.com/GMOD/ggbandage/blob/main/docs/gallery.md#cyp2d6-deletion-as-a-dashed-edge-past-the-gene"><img src="https://raw.githubusercontent.com/GMOD/ggbandage/main/gallery/cyp2d6_deletion.png" width="100%" alt="The CYP2D6 graph drawn force-directed, with a dashed link crossing from before CYP2D6 to after it"></a><br>CYP2D6 and the link that skips it</td>
</tr>
<tr>
<td width="50%"><a href="https://github.com/GMOD/ggbandage/blob/main/docs/gallery.md#core-shell-and-cloud-at-gstm1"><img src="https://raw.githubusercontent.com/GMOD/ggbandage/main/gallery/gstm1_core.png" width="100%" alt="The GSTM1 graph, each node coloured by the share of HPRC haplotypes through it"></a><br>GSTM1's nodes by share of haplotypes</td>
<td width="50%"><a href="https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer/blob/main/docs/haplotypes.md#facets"><img src="https://raw.githubusercontent.com/GMOD/jbrowse-plugin-graphgenomeviewer/main/img/force_kiv2_facet.png" width="100%" alt="KIV-2 in a JBrowse graph track, one panel per haplotype showing its own loops"></a><br>KIV-2, a panel per haplotype</td>
</tr>
</table>

## Documentation

- [FAQ](docs/faq.md): short answers, such as which graphs work and why a
  haplotype can be missing from a region
- [The node and link index](docs/index-format.md): the Tabix file, its inputs
  and columns
- [Walk files in brief](docs/walks-format-in-brief.md): the walk format on
  one page, with figures
- [Complex regions](docs/complex-regions.md): how departures, repeats and
  satellite arrays are stored, and reading some of the haplotypes
- [Walk files by example](docs/walks-format-by-example.md): the brief's
  example file, line by line
- [Walk format 8](docs/walks-format.md): the specification
- [Writing walk files](docs/walks-writer.md): the `--walks` options
- [Reading walk files](docs/walks-reading.md): readers and hosting
- [Subcommands](docs/subcommands.md): `build`, `bubbles`, `fold`, `paths` and
  `from-gaf`
- [Comparison with gbz-base and gfaidx](docs/comparison.md): which to pick
- [Developing](docs/developing.md): CI and design decisions

## Related viewers and guides

- [jbrowse-plugin-graphgenomeviewer](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer):
  these graphs in JBrowse 2
- [panbandage](https://github.com/GMOD/panbandage): these graphs in a web browser
- [ggbandage](https://github.com/GMOD/ggbandage) (R): Bandage-style figures in
  ggplot2
- [Hosting your own graph](https://jbrowse.org/jb2/docs/tutorials/pangenome_prepare_graph/):
  JBrowse's guide

## Citation

If you use this in published work, please cite the JBrowse 2 paper:

Diesh C, Stevens G, Hogue G, Stein L, Holmes I. Scaling interactive genome
visualization in JBrowse 2. _Frontiers in Bioinformatics_ 6 (2026).
[doi:10.3389/fbinf.2026.2021678](https://www.frontiersin.org/journals/bioinformatics/articles/10.3389/fbinf.2026.2021678/abstract)

## License

Apache-2.0

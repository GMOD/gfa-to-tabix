# gfa-to-tabix

gfa-to-tabix indexes a pangenome graph by genome coordinate, so a genome browser
can fetch any region of it from a static web host without downloading the whole
graph.

A node off the reference has no reference position, so gfa-to-tabix files it
under the stretch of reference between where paths leave to reach it and where
they rejoin, with the nodes at both ends. A `tabix` query of chr1:13-18 then
returns the reference node s2 and the CHM13 node s5, with the links around them:

![Reference nodes s1 to s4 in a row along chr1, 0 to 40, and CHM13's node s5 above them, linked from s2 and into s4. A box encloses s2, s3, s4 and s5, and its foot on the chr1 axis is a thick line from 10 to 40, labelled s5 filed under chr1 10-40. The region chr1:13-18 is a yellow band across s2. On the right, the node rows of example.graph.bed.gz, whole, under the column heads filed under, node, rank and own coordinate. The rows of s2 and s5, which the query returns, are lit yellow; s5's filed range, chr1 10 40, sits in a chip like the box, and its own coordinate is CHM13 10 25](https://raw.githubusercontent.com/GMOD/gfa-to-tabix/main/docs/figures/overview.svg)

The tool reads a GFA and writes two kinds of file:

| | Node and link index | Walk file |
|---|---|---|
| **Holds** | the graph's nodes and links | every haplotype's walk, its path through the graph |
| **Files** | `out.graph.bed.gz` + `.tbi` | `out.GRCh38.walks.gz` + `.idx` |
| **Format** | Tabix | gfa-to-tabix's own, not Tabix ([why](docs/faq.md#why-is-a-walk-file-not-a-tabix-file)) |
| **Command** | `gfa-to-tabix graph.gfa -o out` | `gfa-to-tabix graph.gfa --walks --refs GRCh38 -o out` |
| **Input** | an rGFA from minigraph or Minigraph-Cactus, or a plain GFA with P or W lines | a GFA with P or W lines and integer node ids, as `vg convert -f` or pggb writes |
| **How it works** | [The node and link index](docs/index-format.md) | [Walk files in brief](docs/walks-format-in-brief.md) |

In JavaScript, [@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js) reads
both, as [@gmod/bam](https://github.com/GMOD/bam-js) reads BAM. The tool is one
static binary and needs no bgzip or tabix.

## Quick start: download the binary and index a graph

```bash
curl -fL https://github.com/GMOD/gfa-to-tabix/releases/latest/download/gfa-to-tabix-x86_64-unknown-linux-musl.tar.gz \
  | tar xz --strip-components=1 gfa-to-tabix-x86_64-unknown-linux-musl/gfa-to-tabix

# nodes and links
./gfa-to-tabix chr22.gfa --reference GRCh38 -o chr22

# haplotype paths
./gfa-to-tabix chr22.gfa --walks --refs GRCh38 -o chr22
```

These write `chr22.graph.bed.gz` and `chr22.GRCh38.walks.gz`, each with its
index beside it.

- **The reference:** `--reference` names the one the index uses. `--refs` takes
  several, and writes a walk file for each
- **To make `chr22.gfa`** from a GBZ, run `vg convert -f chr22.gbz > chr22.gfa`
- **An rGFA** has its coordinates in its tags, so leave out `--reference`
- **A minigraph rGFA** has no paths, so make them from the assemblies with
  [`from-gaf`](docs/subcommands.md#from-gaf) before running `--walks`
  ([two routes](docs/walks-from-assemblies.md))
- [Releases](https://github.com/GMOD/gfa-to-tabix/releases) also has a macOS
  binary for Apple silicon, and `cargo install gfa-to-tabix` builds one with
  Rust 1.91 or later

## Files for a JBrowse graph track

[`build`](docs/subcommands.md#build) writes the index with the other files a
JBrowse graph track reads, a
[track config](docs/subcommands.md#the-jbrowse-config) among them:

```bash
./gfa-to-tabix build hprc-v2.1-mc-grch38.sv.gfa.gz -o hprc --assembly hg38
```

## Gallery: HPRC loci drawn from gfa-to-tabix's files

The [JBrowse graph plugin](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer)
and [ggbandage](https://github.com/GMOD/ggbandage) drew these figures from
gfa-to-tabix's files of the HPRC v2.1 graph.

<table>
<tr>
<td width="50%"><a href="https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer/blob/main/docs/layouts.md#routes-and-tube-colour"><img src="https://raw.githubusercontent.com/GMOD/jbrowse-plugin-graphgenomeviewer/main/img/tube_map_c4_routes_by_population.png" width="100%" alt="A tube map of C4 in JBrowse, one tube per route, coloured by superpopulation"></a><br>C4 routes by superpopulation</td>
<td width="50%"><a href="https://github.com/GMOD/ggbandage/blob/main/docs/gallery.md#cyp2d6-deletion-as-a-dashed-edge-past-the-gene"><img src="https://raw.githubusercontent.com/GMOD/ggbandage/main/gallery/cyp2d6_deletion.png" width="100%" alt="The CYP2D6 graph drawn force-directed, with a dashed link crossing from before CYP2D6 to after it"></a><br>CYP2D6 and the link that skips it</td>
</tr>
<tr>
<td width="50%"><a href="https://github.com/GMOD/ggbandage/blob/main/docs/gallery.md#core-shell-and-cloud-at-gstm1"><img src="https://raw.githubusercontent.com/GMOD/ggbandage/main/gallery/gstm1_core.png" width="100%" alt="The GSTM1 graph, each node coloured by the share of HPRC haplotypes through it"></a><br>GSTM1's nodes by share of haplotypes</td>
<td width="50%"><a href="https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer/blob/main/docs/haplotypes.md#facets"><img src="https://raw.githubusercontent.com/GMOD/jbrowse-plugin-graphgenomeviewer/main/img/force_kiv2_facet.png" width="100%" alt="KIV-2 in a JBrowse graph track, one panel per haplotype showing its own loops"></a><br>KIV-2, a panel per haplotype</td>
</tr>
</table>

## Documentation

| I want to | Read |
|---|---|
| understand walk files | [Walk files in brief](docs/walks-format-in-brief.md), one page with figures |
| understand the Tabix file | [The node and link index](docs/index-format.md) |
| get a short answer, such as which graphs work | [FAQ](docs/faq.md) |
| write a reader | [Walk files by example](docs/walks-format-by-example.md), then the [specification](docs/walks-format.md) |
| choose between this, gbz-base and gfaidx | [Comparison](docs/comparison.md) |
| find anything else | [All documentation](docs/README.md) |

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

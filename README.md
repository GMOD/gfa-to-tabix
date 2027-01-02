# gfa-to-tabix

gfa-to-tabix turns a pangenome graph (GFA) into indexed files. A genome browser
can then show any region from a static web host, without downloading the whole
graph.

![A pangenome graph drawn along a rainbow-coloured genome and cut into six parts, with small grey loops where some genomes differ and a red arc where some skip a stretch. The two parts under the arc are lit, and a browser window below shows only those two, labelled loads only the part on the screen](https://raw.githubusercontent.com/GMOD/gfa-to-tabix/main/docs/hero.svg)

## Quick start: download the binary and index a graph

```bash
curl -fL https://github.com/GMOD/gfa-to-tabix/releases/latest/download/gfa-to-tabix-x86_64-unknown-linux-musl.tar.gz \
  | tar xz --strip-components=1 gfa-to-tabix-x86_64-unknown-linux-musl/gfa-to-tabix

# nodes and links
./gfa-to-tabix chr22.gfa --reference GRCh38 -o chr22

# haplotype paths
./gfa-to-tabix chr22.gfa --walks --refs GRCh38 -o chr22
```

These write `chr22.graph.bed.gz` and `chr22.GRCh38.walks.gz`, each with a small
index file beside it.

- **From a GBZ,** make the GFA first: `vg convert -f chr22.gbz > chr22.gfa`
- **A minigraph graph** needs no `--reference`, and has no haplotype paths until
  you add them ([which graphs work](docs/faq.md#which-graphs-work))
- **On a Mac,** or to build it yourself, see
  [releases](https://github.com/GMOD/gfa-to-tabix/releases) (Apple silicon) or run
  `cargo install gfa-to-tabix` (Rust 1.91 or later)

## The two files: the graph, and the haplotypes' paths

| | Node and link index | Walk file |
|---|---|---|
| **Holds** | the graph's nodes and links | the path of every haplotype through the graph, called a walk |
| **A query for a region returns** | the nodes there, and the links between them | the path of each haplotype there, node by node |
| **Enough to draw** | the graph, with links that no haplotype takes too | the haplotypes, and the graph they make |
| **Files** | `chr22.graph.bed.gz` + `.tbi` | `chr22.GRCh38.walks.gz` + `.idx` |
| **Format** | Tabix | gfa-to-tabix's own, not Tabix ([why](docs/faq.md#why-is-a-walk-file-not-a-tabix-file)) |
| **How it works** | [The node and link index](docs/index-format.md) | [Walk files in brief](docs/walks-format-in-brief.md) |

Both files are made from the GFA, and neither is made from the other. A viewer
needs only one of them: the walk file to draw haplotypes, or the Tabix file for
a graph that has no haplotype paths.

In JavaScript, [@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js) reads
both, as [@gmod/bam](https://github.com/GMOD/bam-js) reads BAM. The tool is one
static binary and needs no bgzip or tabix.

## How a walk file works, at the RHD blood type gene

**A graph stores shared DNA once.** A person has two copies of each chromosome, called
haplotypes, and each haplotype is a path through the graph. Three of these six haplotypes have no RHD,
so their paths, in red, skip it. The rainbow is
position on the reference genome.

![Left, six haplotypes of three people, three of them without the middle stretch. Right, one graph of three pieces, with a red arc over the middle piece, labelled 3 of 6 skip RHD](https://raw.githubusercontent.com/GMOD/gfa-to-tabix/main/docs/figures/rhd-graph.svg)

**gfa-to-tabix cuts the walk file into tiles along the reference.** The Tabix file has no tiles, only
Tabix's own compressed blocks. A skip
can start in one tile and end in another. gfa-to-tabix then writes the coordinates of the skip
in both tiles, so either tile is enough to draw it. The file holds no genes:
RHD, in gold, comes from a gene track.

![The graph at RHD in two tiles, side by side. A red arc over RHD starts in tile 1 and ends in tile 2, and each tile has a note with the coordinates of the skip](https://raw.githubusercontent.com/GMOD/gfa-to-tabix/main/docs/figures/rhd-tiles.svg)

**A browser loads only the walk file's tiles for the region on the screen.** For RHD in HPRC's v2.1
graph of 231 people ([Lucas et al. 2026](https://doi.org/10.64898/2026.07.21.739710)),
that is two tiles. The first view of a chromosome also loads a small index.

![A long bar, the file of 1.6 GB, with one thin sliver lit near its start. The sliver opens into a browser window that shows RHD and the arc over it, labelled tiles 1 and 2, 51 KB](https://raw.githubusercontent.com/GMOD/gfa-to-tabix/main/docs/figures/rhd-fetch.svg)

**The JBrowse graph plugin draws a region from its tiles.** The dotted arc is the skip over RHD, which
86 haplotypes (hap.) take. The large loop is extra DNA in one haplotype, with a second RHD, and gold
boxes are exons.

![RHD in a JBrowse graph track: the reference as a bar coloured by position, a dotted arc over RHD labelled skips 70.3 kb, 86 hap., and below the bar a loop labelled RHD, 1 hap.](https://raw.githubusercontent.com/GMOD/gfa-to-tabix/main/docs/figures/rhd-jbrowse.png)

**The plugin also draws a single haplotype as a colored thread.** Here are three
haplotypes, from HG00097 (blue), HG00099 (red) and HG01106 (purple).

![The same place with three haplotypes as colored threads. The blue one goes through RHD, the red one arcs over it, and the purple one goes through RHD and then round a loop with a second RHD](https://raw.githubusercontent.com/GMOD/gfa-to-tabix/main/docs/figures/rhd-threads.png)

## Files for a JBrowse graph track

[`build`](docs/subcommands.md#build) writes the index with the other files a
JBrowse graph track reads, a
[track config](docs/subcommands.md#the-jbrowse-config) among them:

```bash
./gfa-to-tabix build hprc-v2.1-mc-grch38.sv.gfa.gz -o hprc --assembly hg38
```

## Gallery: HPRC loci drawn from gfa-to-tabix's files

[ggbandage](https://github.com/GMOD/ggbandage) drew these figures from
gfa-to-tabix's files of the HPRC v2.1 graph. The JBrowse graph plugin's docs have
[tube maps](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer/blob/main/docs/layouts.md)
and [haplotypes side by side](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer/blob/main/docs/haplotypes.md).

<table>
<tr>
<td width="50%"><a href="https://gmod.org/ggbandage/articles/gallery.html#cyp2d6-deletion-as-a-black-edge-past-the-gene"><img src="https://raw.githubusercontent.com/GMOD/ggbandage/main/vignettes/articles/gallery/cyp2d6_deletion.png" width="100%" alt="The CYP2D6 graph drawn force-directed, with a black arc from before CYP2D6 to after it"></a><br>CYP2D6 and the link that skips it</td>
<td width="50%"><a href="https://gmod.org/ggbandage/articles/gallery.html#core-shell-and-cloud-at-gstm1"><img src="https://raw.githubusercontent.com/GMOD/ggbandage/main/vignettes/articles/gallery/gstm1_core.png" width="100%" alt="The GSTM1 graph, each node coloured by the share of HPRC haplotypes through it"></a><br>GSTM1's nodes by share of haplotypes</td>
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
- [BandageJS](https://github.com/GMOD/BandageJS): these graphs in a web browser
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

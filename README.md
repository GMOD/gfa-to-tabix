# gfa-to-tabix

gfa-to-tabix turns a pangenome graph (GFA) into indexed files. A genome browser
can then show any region from a static web host, without downloading the whole
graph.

![A pangenome graph drawn as grey boxes with three genomes as coloured lines through them, one detouring through an extra piece and one skipping a piece. Under it, a file drawn as four blocks, one for each stretch of the graph. One stretch and its block are lit, labelled fetch only this part](https://raw.githubusercontent.com/GMOD/gfa-to-tabix/main/docs/hero.svg)

## Quick start

```bash
curl -fL https://github.com/GMOD/gfa-to-tabix/releases/latest/download/gfa-to-tabix-x86_64-unknown-linux-musl.tar.gz \
  | tar xz --strip-components=1 gfa-to-tabix-x86_64-unknown-linux-musl/gfa-to-tabix

# nodes and links: writes chr22.graph.bed.gz
./gfa-to-tabix chr22.gfa --reference GRCh38 -o chr22

# haplotype paths: writes chr22.GRCh38.walks.gz
./gfa-to-tabix chr22.gfa --walks --refs GRCh38 -o chr22
```

- **From a GBZ,** make the GFA first: `vg convert -f chr22.gbz > chr22.gfa`
- **From minigraph,** leave out `--reference`. Its graphs have no haplotype paths
  until you add them ([which graphs work](docs/faq.md#which-graphs-work))
- **On a Mac,** use the [release](https://github.com/GMOD/gfa-to-tabix/releases)
  for Apple silicon, or `cargo install gfa-to-tabix`

## The two files

| | To draw | Format |
|---|---|---|
| `chr22.graph.bed.gz` | the graph | [Tabix](docs/index-format.md) |
| `chr22.GRCh38.walks.gz` | each haplotype's path, and the graph they make | [walk file](docs/walks-format-in-brief.md) ([why not Tabix?](docs/why-not-tabix.md)) |

Each has a small index file beside it.

## View the files

- **[JBrowse graph plugin](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer):**
  a graph track in JBrowse 2. [`gfa-to-tabix build`](docs/subcommands.md#build)
  writes the track's files and config
- **[BandageJS](https://github.com/GMOD/BandageJS):** graphs in a web browser
- **[ggbandage](https://github.com/GMOD/ggbandage):** figures in R
- **[@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js):** read both files in
  JavaScript

![The gene RHD in a JBrowse graph track: the reference as a bar coloured by position, a dotted arc over RHD labelled skips 70.3 kb, 86 hap., and below the bar a loop labelled RHD, 1 hap.](https://raw.githubusercontent.com/GMOD/gfa-to-tabix/main/docs/figures/rhd-jbrowse.png)

The blood type gene RHD in JBrowse: 86 haplotypes skip it, and one has a second copy
([how this picture is made](docs/walk-file-at-rhd.md)).

## Documentation

- [FAQ](docs/faq.md)
- [Hosting your own graph](https://jbrowse.org/jb2/docs/tutorials/pangenome_prepare_graph/)
- [Comparison with gbz-base and gfaidx](docs/comparison.md)
- [All documentation](docs/README.md), with the format specifications

## Citation

If you use this in published work, please cite the JBrowse 2 paper:

Diesh C, Stevens G, Hogue G, Stein L, Holmes I. Scaling interactive genome
visualization in JBrowse 2. _Frontiers in Bioinformatics_ 6 (2026).
[doi:10.3389/fbinf.2026.2021678](https://www.frontiersin.org/journals/bioinformatics/articles/10.3389/fbinf.2026.2021678/abstract)

## License

Apache-2.0

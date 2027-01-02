# A walk file at the RHD blood type gene, in pictures

This page follows one gene from the graph, through the walk file, to JBrowse.
[Walk files in brief](walks-format-in-brief.md) has the format itself.

**A graph stores shared DNA once.** A person has two copies of each chromosome, called
haplotypes, and each haplotype is a path through the graph. Three of these six haplotypes have no RHD,
so their paths, in red, skip it. The rainbow is
position on the reference genome.

![Left, six haplotypes of three people, three of them without the middle stretch. Right, one graph of three pieces, with a red arc over the middle piece, labelled 3 of 6 skip RHD](figures/rhd-graph.svg)

**gfa-to-tabix cuts the walk file into tiles along the reference.** The Tabix
file has Tabix's compressed blocks in place of tiles. A skip can start in one
tile and end in another. gfa-to-tabix then writes the coordinates of the skip in
both tiles, so either tile is enough to draw it. The gene RHD, in gold, comes
from a separate gene track.

![The graph at RHD in two tiles, side by side. A red arc over RHD starts in tile 1 and ends in tile 2, and each tile has a note with the coordinates of the skip](figures/rhd-tiles.svg)

**A browser loads only the walk file's tiles for the region on the screen.** For RHD in HPRC's v2.1
graph of 231 people ([Lucas et al. 2026](https://doi.org/10.64898/2026.07.21.739710)),
that is two tiles. The first view of a chromosome also loads a small index.

![A long bar, the file of 1.6 GB, with one thin sliver lit near its start. The sliver opens into a browser window that shows RHD and the arc over it, labelled tiles 1 and 2, 51 KB](figures/rhd-fetch.svg)

**The JBrowse graph plugin draws a region from its tiles.** The dotted arc is the skip over RHD, which
86 haplotypes (hap.) take. The large loop is extra DNA in one haplotype, with a second RHD, and gold
boxes are exons.

![RHD in a JBrowse graph track: the reference as a bar coloured by position, a dotted arc over RHD labelled skips 70.3 kb, 86 hap., and below the bar a loop labelled RHD, 1 hap.](figures/rhd-jbrowse.png)

**The plugin also draws a single haplotype as a colored thread.** Here are three
haplotypes, from HG00097 (blue), HG00099 (red) and HG01106 (purple).

![The same place with three haplotypes as colored threads. The blue one goes through RHD, the red one arcs over it, and the purple one goes through RHD and then round a loop with a second RHD](figures/rhd-threads.png)

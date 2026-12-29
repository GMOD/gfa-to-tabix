# Comparison with gbz-base and gfaidx

gfa-to-tabix, gbz-base and gfaidx each let a program fetch one region of a
pangenome graph, with the haplotypes that pass through it, without loading
the whole graph.

| You have | You want | Use |
|---|---|---|
| a GFA | a browser to show the graph and its named haplotypes from a static web host | gfa-to-tabix |
| a GBZ, or a gbz-base database someone hosts | to query it as it is, or to store a cohort of thousands of haplotypes | gbz-base |
| a GFA on the machine you work on | a region, a node's neighbours or a whole path as GFA, in a script | gfaidx |

[Which tool to use](#which-tool-to-use-gfa-to-tabix-gbz-base-or-gfaidx) has the
finer points.

The UCSD Pangenome Browser is a website built on gbz-base and gfabase, not a
file format. It is compared with JBrowse's graph plugin
[at the end](#the-ucsd-pangenome-browser-and-jbrowses-graph-plugin).

The main difference is where the files are read from. gfa-to-tabix is built for
a browser reading a static web host by HTTP range request, so its formats are
laid out to answer a region in a few requests and few bytes. gbz-base and gfaidx
are built for a local disk: the GBZ-base paper recommends a local SSD and
measures no remote access, and gfaidx reads local files.

## What each tool writes and what reads it

- **gfa-to-tabix** converts a GFA into compressed files on a static web
  host, such as an S3 bucket, from which a viewer in a web browser fetches
  only the bytes for the region in view. It writes two kinds of file:
  - a [node and link index](index-format.md) (`gfa-to-tabix build`): the
    graph's nodes and links in a bgzipped BED file with a Tabix index. A
    node on the reference genome is stored at its position there, and a
    node off it at the reference interval of the bubble it sits in
  - [walk files](walks-format.md)
    (`gfa-to-tabix graph.gfa --walks --refs GRCh38`): each haplotype's path,
    split into pieces by the 64 kb stretch of one reference genome they fall
    in, with a `.idx` file that a reader uses to find the bytes of each
    stretch. The JavaScript library
    [@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js) reads them

  JBrowse's graph plugin
  ([jbrowse-plugin-graphgenomeviewer](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer))
  reads both kinds of file, and
  [panbandage](https://gmod.org/panbandage/) reads walk files
- **[gbz-base](https://github.com/jltsiren/gbz-base)** converts a GBZ, the
  vg toolkit's compressed format for a graph and its haplotypes, into a
  SQLite database. [@gmod/gbz-base](https://github.com/GMOD/gbz-base-js)
  reads the database in a browser by fetching parts of it with HTTP range
  requests, and JBrowse's graph plugin uses it. With the database alone,
  @gmod/gbz-base names the queried path and labels every other haplotype
  `unknown#N`.
  [gbz-haplotype-index](https://github.com/GMOD/gbz-haplotype-index) builds
  an optional second database, kept beside the first, from which
  @gmod/gbz-base names each haplotype and gives its coordinates
- **[gfaidx](https://github.com/fawaz-dabbaghieh/gfaidx)** indexes a GFA for
  programs on the machine that holds it. Its command line, C++ library and
  Python package return a region, a node and its neighbours, or a whole
  path, as GFA. [gfaidx-viz](https://github.com/fawaz-dabbaghieh/gfaidx-viz)
  runs gfaidx on a server: a browser asks the server for a region and
  receives that region's GFA

## Which tool to use: gfa-to-tabix, gbz-base or gfaidx

- Use **gfa-to-tabix** when you start from a GFA and want a browser to show
  the graph and its named haplotypes with the fewest requests and the
  smallest files. A browser reads a window of a walk file in a few range
  requests, and on HPRC release 2 (v2.1) the walk files are a fraction
  of the size of gbz-base's database and its haplotype index.
  - From minigraph's rGFA, which has no haplotype paths, gfa-to-tabix writes
    only the node and link index. Walk files need a GFA with P or W lines
    and integer node ids, such as Minigraph-Cactus and pggb write
  - You need not run gfa-to-tabix for HPRC v2.1. jbrowse.org hosts walk
    files for its Minigraph-Cactus graphs, where `f8` marks walk format 8.
    The `.idx` file of each is at the same URL plus `.idx`, and a JBrowse
    track configuration for them is in
    [Reading walk files](walks-reading.md#readers-and-hosted-hprc-files):
    - GRCh38 coordinates:
      `https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz`
    - CHM13 coordinates:
      `https://jbrowse.org/demos/hprc/hprc-v2.1-mc-chm13-f8.CHM13.walks.gz`
- Use **gbz-base** when your graph is already a GBZ, or when you want to use
  a gbz-base database that you or someone else already hosts, such as
  HPRC's. It also does what walk files do not:
  - a query around a node
  - with gbz-haplotype-index, an overview of every haplotype across a whole
    chromosome
  - each haplotype kept whole where it jumps to a paralog (see the table
    below)
  - a database that grows far more slowly than the number of haplotypes,
    where a walk file grows about in step with them
    ([growth](#growth-with-the-number-of-haplotypes-walk-files-grow-about-in-step-with-them-gbz-base-more-slowly)).
    gbz-haplotype-index, which names the haplotypes, stores a sample every
    `--interval` bp along every path, so it grows with them
- Use **gfaidx** in a script or pipeline on the machine that holds the
  graph, to get a region, a node's neighbourhood or a whole path as GFA.
  gfaidx also reads graphs that gfa-to-tabix cannot: an assembly graph, or
  any graph with neither paths nor rGFA position tags, because gfa-to-tabix
  stores everything by its position on a reference genome. gfaidx returns
  the nodes, links and paths with their GFA tags
- To look up a region by its coordinates on any haplotype, such as HG002's,
  use gfaidx. gbz-base looks up regions on the GBZ's reference and generic
  paths, GRCh38 and CHM13 in HPRC v2.1. gfa-to-tabix looks up regions on the
  reference genomes chosen with `--refs` when it writes the walk files, one
  walk file per genome

## Measurements: time and requests per window, file size and building

We indexed two HPRC chromosomes with gfa-to-tabix and gfaidx: chr22 from
the v2.1 Minigraph-Cactus graph and chrY from the release 2 pggb graph, with
GRCh38 as the reference. We compared gfa-to-tabix with gbz-base on the whole
v2.1 Minigraph-Cactus graph. The tables, methods and scripts are in
[Comparison details](comparison-details.md).

- **Time per window,** with both tools reading from local disk. The walk
  reader timed is @gmod/gfa-tabix:
  - **chr22:** gfaidx returns most 64 kb windows faster than gfa-tabix
    reads them from a walk file, the median in about three fifths of
    gfa-tabix's time
  - **chrY:** gfa-tabix is faster in nearly every window. In chrY's
    repeats, gfaidx returns each haplotype from its first to its last
    visit to the window, with everything it visits between distant copies,
    where gfa-tabix returns from a walk file only the haplotype's pieces
    in the window
  - **With the options JBrowse's graph plugin and panbandage cut with,**
    gfa-tabix takes about as long on most windows, and refuses the few
    windows of millions of steps with a notice to zoom in, though only
    after about as long as cutting them takes
  - **gbz-base:** we have not timed it against walk files. Its paper
    reports queries on a local SSD, which it recommends: milliseconds for
    intervals of 100 bp and 1 kbp, rising to seconds for 1 Mbp
- **Requests per window:** after reading the `.idx` file once on opening, a
  browser reads a 64 kb window from a walk file in a few range requests.
  gbz-base with its haplotype index takes tens of round trips. gfaidx,
  which reads local files, reads hundreds of byte ranges from five files
- **Size:** a walk file is about an order of magnitude smaller than gfaidx's
  index, because gfaidx stores every step of every path and the walk file
  stores each distinct route a haplotype takes off the reference once per
  64 kb stretch. gfa-to-tabix also leaves out of a walk file the paths that
  share no node with its reference genome. On the whole v2.1 graph, the
  GRCh38 and CHM13 walk files, written without bases, are together a third
  of the size of the gbz-base database, which holds the bases, and smaller
  than its haplotype index
- **Building:** without `--sequences`, so with no bases, gfa-to-tabix
  writes a walk file faster than gfaidx builds its index on both
  chromosomes, but takes several times gfaidx's memory on chrY. We did not build the gbz-base database,
  which HPRC hosts

## Growth with the number of haplotypes: walk files grow about in step with them, gbz-base more slowly

A walk file does not have the sublinear growth of a GBWT. For a cohort of
thousands of haplotypes, expect gbz-base's database to grow far more slowly
than a walk file. The GBZ-base paper
([Sirén and Paten 2026](https://doi.org/10.1093/bioinformatics/btag796))
says of GFA that "because GFA represents each path explicitly, it scales
poorly to graphs based on a large number of haplotypes", and of GBZ that it
"can handle graphs with a large number of haplotypes space-efficiently". A
walk file also writes each path explicitly, as a list of routes per tile, so
the first sentence applies to walk files too.

- **gbz-base** stores the haplotypes in a GBWT, which run-length encodes
  the haplotypes that take the same way through a node. A haplotype like
  those already stored lengthens runs and adds little, so the database
  grows far more slowly than the number of haplotypes
  ([Sirén and Paten 2022](https://doi.org/10.1093/bioinformatics/btac656)).
  The 2026 paper puts a GBZ-base at almost twice the size of its GBZ.
  The names and coordinates of the haplotypes are another matter: the paper
  says a query "cannot identify the other haplotypes or determine their
  coordinates", and gbz-haplotype-index, which adds them, grows with every
  path
- **A walk file** has a `walk` row for every piece of every haplotype. It
  writes each distinct route once per tile, and the routes grow much more
  slowly than the haplotypes, but each row's list of the routes it takes
  grows nearly in step with them
  ([details](comparison-details.md#storage-paralogs-and-known-limits)).
  gzip is the only sharing between the rows of similar haplotypes
- **Measured on chr22 up to 5,000 synthetic haplotypes**
  ([Walk files past 464 haplotypes](placement/scale-past-464.md)):
  - with abridging off, the file grew more slowly than the haplotype count
  - with the writer's default abridge budgets, the file grew faster than
    the haplotype count from 2,000 haplotypes on, and so did the table a
    reader fetches when it opens the file. The budgets are fixed numbers of
    steps and bytes per tile, so with more haplotypes the writer moves
    paths out of most tiles
  - a view of four haplotypes over 100 kb read several times the bytes at
    5,000 haplotypes that it read at 464
  - the synthetic haplotypes are recombined from the real ones and repeat
    their rows, so a real cohort would grow faster
- **Not measured:** walk files of a real cohort larger than HPRC v2.1's 464
  haplotypes, and gbz-base's own growth, for which we rely on its papers

## Differences between gfa-to-tabix, gbz-base and gfaidx, feature by feature

|                 | gfa-to-tabix | gbz-base, with gbz-haplotype-index | gfaidx |
| --------------- | ------------ | ---------------------------------- | ------ |
| Built to be read from | a static web host, by HTTP range request: a few requests per window after the `.idx` | a local SSD, which its paper recommends; over HTTP, @gmod/gbz-base takes tens of round trips per window | local files, hundreds of byte ranges per window |
| Read by         | JBrowse's graph plugin, and panbandage for walk files, in a web browser by HTTP range request | @gmod/gbz-base in a web browser by HTTP range request; `gbz-base query`, or `gbz-base-query` from @gmod/gbz-base, on the command line | its command line, C++ library or Python package, on local files; gfaidx-viz's server runs it for a browser |
| Input           | rGFA, or GFA with P or W lines; walk files need P or W lines and integer node ids | a GBZ | any GFA 1 with at least one L line, with or without paths |
| Region queries  | a region of a reference genome chosen with `--refs` | a region of a reference or generic path, or a node, with the graph within a given number of bp around it | a region on any path or rGFA sequence, a node and its neighbourhood, a whole path, or the paths through a set of nodes |
| Bases           | in walk files written with `--sequences` | always | always |
| Haplotype names | `sample#haplotype#contig` on every row | with gbz-haplotype-index, sample, haplotype, contig and coordinate; without it, `unknown#N` for every haplotype but the path queried | each path's sample, haplotype and sequence; `--with_coords` adds coordinates |
| GFA tags        | uses `SN`, `SO`, `SR` and `LN`, and keeps no other tag | none, because a GBZ holds no GFA tags | returns S, L and P lines with their tags as written |
| Zoomed-out views | `gfa-to-tabix build` writes a coarser node and link index, with variants below a size threshold folded into the reference, and a BED file of the graph's bubbles; walk files have no zoomed-out version | with gbz-haplotype-index, @gmod/gbz-base reads an overview of every haplotype across a whole chromosome in about a dozen requests | none: a query returns every node, link and step of its region |
| More haplotypes | measured on chr22 up to 5,000 synthetic haplotypes ([details](placement/scale-past-464.md)): a view of a few haplotypes stays small, but the file and the table a reader fetches at open grow faster than the haplotypes under the writer's default abridging | the database grows far more slowly, because haplotypes share runs of nodes; the haplotype index grows with every path | the path index grows with the total steps of all paths, because it stores every step |
| A haplotype that jumps to a paralog | gfa-to-tabix stores the steps after the jump at the paralog's position, so at the haplotype's own locus a browser shows it in several pieces, with a record of each jump; under 0.1% of steps on HPRC v2.1 Minigraph-Cactus chr22 | kept whole | `--mode all` returns each path from its first to its last node in the region, and `--haplotype_gap` cuts it where more bp than the gap lie between two of those nodes |

How each tool stores the graph and each tool's known limits are in
[Comparison details](comparison-details.md#storage-paralogs-and-known-limits).

## The UCSD Pangenome Browser and JBrowse's graph plugin

The [UCSD Pangenome Browser](https://pangenome.ucsd.edu)
([Bu et al. 2026](https://doi.org/10.64898/2026.12.21.775390), a preprint)
draws the HPRC release 2 graphs for a gene or region typed into a search box. Its
[server](https://github.com/CAST-genomics/PangenomeAPI) cuts the region out of
the graph and computes the layout. JBrowse's graph plugin does both in the web
browser, from gfa-to-tabix's files on a static web host.

- To see local ancestry, or how common each node is in each population, use the
  **UCSD Pangenome Browser**
- To show a graph of your own, or a graph beside other JBrowse tracks, use
  **gfa-to-tabix with JBrowse's graph plugin**. UCSD's server can also be
  installed with other data, but it is a server to run
- To look at a human gene in an HPRC graph, either works with nothing to
  install: UCSD's site, or
  [JBrowse's HPRC page](https://genomes.jbrowse.org/pangenomes/hprc/)

|                 | UCSD Pangenome Browser | gfa-to-tabix with JBrowse's graph plugin |
| --------------- | ---------------------- | ---------------------------------------- |
| Graphs          | HPRC release 2: minigraph's, and Minigraph-Cactus's | rGFA, or GFA with P or W lines, of any species |
| Widest region   | 1 Mb of the minigraph graph; Minigraph-Cactus's is opened one minigraph node at a time | 5 Mb by default, less where the graph is dense; wider with a [coarse index or an events file](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer/blob/main/docs/data.md) |
| Layouts         | minigraph: Bandage's, or a straight line along a chosen haplotype. Minigraph-Cactus: a [tube map](https://github.com/vgteam/sequenceTubeMap), a line per haplotype | [seven](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer/blob/main/docs/layouts.md), Bandage's and tube maps among them |
| Haplotypes in a minigraph graph, which has no paths of its own | included: each assembly was aligned to the graph again, leaving out alignments under 3 Mb and nodes an assembly maps to more than once | only after you align each assembly to the graph and run [`from-gaf`](subcommands.md#from-gaf) |
| Genes           | included, for GRCh38 and for each assembly, one at a time | from gene tracks you add, on the graph or in a track |
| Populations     | nodes coloured by their frequency in a chosen population, and a node's frequency in every population | tube maps coloured or split by a column of a sample table, such as superpopulation; no frequency per population on the nodes |
| Local ancestry  | nodes and tubes coloured by [PCLAI](https://github.com/AI-sandbox/hprc-pclai), for nodes in GRCh38 | not on the graph; PCLAI's published calls can be drawn as a track beside it, a row per haplotype |

The UCSD column comes from the preprint and its code, read in December 2026. The
preprint reports no timings, and we have not compared the speed of the two.

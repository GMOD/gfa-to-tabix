# gfa-to-tabix documentation

For what the tool is and how to run it, see the [README](../README.md).

| I want to | Read |
|---|---|
| get a short answer | [FAQ](faq.md) |
| understand the node and link index, the Tabix file | [The node and link index](index-format.md) |
| know the index's layouts, input rules and limits | [The index in detail](index-details.md) |
| understand walk files, the haplotype paths | [Walk files in brief](walks-format-in-brief.md) |
| see a walk file at one gene, in pictures | [A walk file at RHD](walk-file-at-rhd.md) |
| know why haplotype paths are not in a Tabix file | [Why not just Tabix?](why-not-tabix.md) |
| understand departures, repeats, satellite arrays and how a region is read | [Complex regions](complex-regions.md) |
| know what each column of a walk file means | [Walk files by example](walks-format-by-example.md) |
| write a program that reads or writes walk files | [Walk format 8](walks-format.md), the specification |
| make walk files | [Writing walk files](walks-writer.md) |
| make walk files from assemblies | [Walks from assemblies: two routes](walks-from-assemblies.md) |
| draw a whole chromosome of a walk file, from its events file | [Events files](events-format.md) |
| draw named haplotypes over megabases, from the lines in an events file | [Events files: Lines](events-format.md#lines) |
| tell a deletion from a stretch that the haplotype has near by | [The list of moved copies](moved-copies.md) |
| host walk files, or open them in a viewer | [Reading walk files](walks-reading.md) |
| make the files a JBrowse graph track reads | [Subcommands](subcommands.md) |
| choose between gfa-to-tabix, gbz-base and gfaidx | [Comparison](comparison.md), with methods in [Comparison details](comparison-details.md) |
| compare the UCSD Pangenome Browser with JBrowse's graph plugin | [Comparison](comparison.md#the-ucsd-pangenome-browser-and-jbrowses-graph-plugin) |

## Working on gfa-to-tabix

- [Developing](developing.md): the checks CI runs, and the list of design
  decisions in [adr/](adr/)
- [Issues log](issues-log.md): bugs and review findings on the walks format
- The studies and measurements behind the decisions:
  [node-cap-study.md](node-cap-study.md), [placement/](placement/),
  [departures/](departures/README.md),
  [walks-container/](walks-container/README.md) and
  [giant-cut/](giant-cut/README.md)

# gfa-to-tabix documentation

For what the tool is and how to run it, see the [README](../README.md).

## The node and link index, and the subcommands

- [The node and link index](index-format.md): its columns, layouts and
  inputs, and how to pick the reference
- [Subcommands](subcommands.md): `build` and its JBrowse config, `bubbles`,
  `fold`, `paths` and `from-gaf`

## Walk files

In reading order:

- [Walk files in brief](walks-format-in-brief.md): the ideas of the format,
  on one small example
- [Walk files by example](walks-format-by-example.md): that example's walk
  file read line by line
- [Walk format 8](walks-format.md): the specification
- [Writing walk files](walks-writer.md): the `--walks` options, where
  gfa-to-tabix files a step and how it reads path names
- [Reading walk files](walks-reading.md): the reader programs, hosting and
  how a reader reads a region
- [Walks from assemblies: two routes](walks-from-assemblies.md): aligning
  assemblies to a minigraph graph with `from-gaf`, or building with
  Minigraph-Cactus, and how the two routes compare

## Comparison with gbz-base and gfaidx

- [Comparison with gbz-base and gfaidx](comparison.md): how gfa-to-tabix,
  gbz-base and gfaidx differ and which to pick, with the tables and methods in
  [Comparison details](comparison-details.md)

## Working on gfa-to-tabix

- [Developing](developing.md): the checks CI runs, and the list of design
  decisions in [adr/](adr/)
- [Issues log](issues-log.md): bugs and review findings on the walks format
- The studies and measurements behind the decisions:
  [node-cap-study.md](node-cap-study.md), [placement/](placement/),
  [departures/](departures/README.md) and
  [walks-container/](walks-container/README.md)

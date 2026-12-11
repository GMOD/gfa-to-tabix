---
name: snarl-sites-from-the-writer
description: An optional walk-file addition giving each reference sequence's top-level snarl endpoints from an established decomposition (vg snarls), so a reader calls a haplotype by its route through a fixed site rather than by sites it infers from the tiles a window loaded; or no addition, with calls and counts read from the VCF. Owner interested (11 December); waits on ADR 0011's three Fable reviews.
metadata:
  repo: gfa-to-tabix, graph-walks
---

# Sites from a snarl decomposition, written by the writer

## The problem on a hosted file

- @gmod/gfa-tabix infers a call's extent from the walk pieces a read
  loaded, so the extent, and the call, can change with zoom: 13.4.0's
  empty windows, the 979 doubled departures fixed in 13.4.2, and HG03540#1's
  60 at chr22:20.34 Mb (`../../todo/graph-walks-call-needs-stretch-walked-once.md`)
- The VCF the nightly gate holds it to (`../../reference/walks-against-vcf.md`)
  defines sites as `vg deconstruct`'s snarls. The 29 November study found
  window-derived regions do not coincide with snarls and move with the
  window, while every large tangle is one top-level snarl
  (`walks8-evidence/sessions-20261130/snarls-study/`,
  `complete-adjacency-for-a-bubble-layer.md`)

## The candidates

- **No format change:** the reader stops calling where a consumer needs
  counts; jb2hubs and the plugin read counts and calls from the VCF or
  callset, and walks draw structure only
- **An optional addition:** the writer runs `vg snarls` (or takes a snarl
  file) and records each top-level snarl's two reference endpoints per
  sequence, an interval list beside the tiles. A reader calls a haplotype
  by its route between those endpoints, the same at every zoom. Files
  without it read as now
- What an addition must state: which decomposition and version, how it
  treats cyclic snarls and a haplotype that passes a site twice, whether
  pggb and minigraph graphs get it, and what it costs in bytes and
  requests

## It must not break a reader

The owner's requirement (11 December): an addition only gives readers more,
and @gmod/gfa-tabix does not break on it. Format 8's later-additions rule
(`docs/walks-format.md#later-additions`, C124, C196) already says so: a
reader skips a unit kind and ignores a tag, header line or `#` directory
line it doesn't know, and an addition changes no row's meaning. ADR 0018's
`#length` line went out that way. The reviews check:

- @gmod/gfa-tabix skips the addition (`src/walkFile.test.ts` holds an
  unknown unit, tag and header line); it is the reader that matters, and
  other readers are not a bar (owner, 11 December)
- the new unit moves no tile, table entry or byte offset a reader uses
- those tests fail on a reader planted to choke on an unknown unit

## What it waits on

ADR 0011's bar: three fresh Fable reviews asking whether it is needed,
what the alternatives are, and what else it would change, with numbers.

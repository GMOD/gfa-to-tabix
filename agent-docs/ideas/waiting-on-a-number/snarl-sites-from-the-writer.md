---
name: snarl-sites-from-the-writer
description: An optional walk-file addition giving each reference sequence's top-level snarl endpoints from an established decomposition (vg snarls), so a reader calls a haplotype by its route through a fixed site. A referee review of 13 December found reference-interval endpoints would prevent none of the nightly check's 763,093 no-calls; it waits on one count, how many of those have exactly one traversal between the VCF record's source and sink nodes, and on ADR 0011's three reviews if that count reopens it.
metadata:
  repo: gfa-to-tabix, graph-walks
---

# Sites from a snarl decomposition, written by the writer

## The problem on a hosted file

- @gmod/gfa-tabix infers a call's extent from the walk pieces a read
  loaded, so the extent, and the call, can change with zoom: 13.4.0's
  empty windows, the 979 doubled departures fixed in 13.4.2, and HG03540#1's
  60 at chr22:20.34 Mb, fixed in 14.0.0
- The VCF the nightly gate holds it to (`../../reference/walks-against-vcf.md`)
  defines sites as `vg deconstruct`'s snarls. The 29 November study found
  window-derived regions do not coincide with snarls and move with the
  window, while every large tangle is one top-level snarl
  (`walks8-evidence/sessions-20261130/snarls-study/`,
  `../waiting-on-a-call/complete-adjacency-for-a-bubble-layer.md`)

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

## What a referee review found, 13 December

One Fable review, criteria first, both answers open. Its verdict: do not add
now.

- **The nightly already runs the experiment.** `vcf-nightly.mjs` takes each
  site's span from the VCF record, vg deconstruct's own site, and asks the
  reader's `covered` and `passedTwice` over it. All 763,093 reader-empty and
  29 reader-partial calls occur with those fixed sites supplied, so
  reference-interval endpoints in the file would prevent none
- 729,813 of them (95.6%) are in five windows: chr2:92.04 Mb, chr2:91.82 Mb,
  chr15:20.60 Mb, rand-chr14-2 and chr9:41.2 Mb. Their cause is two paths or
  a twice-passed stretch (`coveredOnce`, `pathChains` in graph-walks
  `walkDepartures.ts`), not a missing boundary
- All six haplotypes of `../../todo/jb2hubs-haplotypes-left-out-of-rows.md`
  are reader-empty at the VCF's own sites: 0 of 6 prevented
- The nightly reads each window at one span, so it does not gate a call
  staying the same across zooms. What still moves with the window is
  `structuralForms`' floor and its sites, unions of loaded marks: grouping,
  which endpoints do not fix
- Top-level snarls are one giant site at each tangle; the nightly windows
  hold 48,895 nested records and 24 over 200 kb to nothing. Nested sites
  would need the snarl tree
- The VCF's own fault comes with its sites: 26,746 calls where one genotype
  names one allele of a haplotype crossing twice, and 2,614,543 calls it
  leaves '.', 3.4 times the reader's no-calls
- A side file already exists: the bubbles BED `gfa-to-tabix bubbles` writes
  from deconstruct's top-level records (`src/bubbles.rs`), hosted for HPRC,
  read by no reader for calls. The hosted HPRC variant track is a merged SV
  callset, not snarl sites
  (`../../todo/jb2hubs-sv-callset-own-merge-rules.md`)
- What fixed sites would add that neither the reader's inference nor a VCF
  track gives: a site list for graphs with no VCF, sites visible without
  loading tiles, one site key across readers. None is a call
- The only variant that could turn a no-call into a call records each
  site's boundary nodes and nesting level, so a reader finds the traversal
  between source and sink as vg does. Unmeasured

## What it waits on

- **One count:** over the nightly's 763,093 reader-empty rows, take each
  record's ID (`>source>sink`, in the raw VCF) and count the haplotypes with
  exactly one traversal between those two nodes in the steps the reader
  loaded. A large share that no reader-only rule reaches would give the
  larger addition a hearing
- Then ADR 0011's bar: three fresh Fable reviews asking whether it is needed,
  what the alternatives are, and what else it would change, with numbers. The
  13 December review is one referee's, not those three
- Reader-only work that needs no format change:
  `../../todo/graph-walks-name-no-call-causes.md` and the per-boundary
  crossing count of `../../todo/graph-walks-adjacent-tandem-copies-refused.md`

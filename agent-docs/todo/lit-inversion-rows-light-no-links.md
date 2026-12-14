---
name: lit-inversion-rows-light-no-links
description: On the jb2hubs pangenome page, lighting an inversion row (RHD 33 kb, GSTT1 2.2 kb) draws no orange on its inversion links, only a line along the reference, so it reads as a row that follows the reference. Lit lanes are renamed "<thread> · <row>", bandage-core's recordStrands cannot find that name in pathVisits, every step falls back to +, and the +→− links are never matched. Fixing the name lights them, but they are laid out along the reference band, so an inversion still does not read until its links get their own geometry.
metadata:
  repo: bandage-core, jb2hubs
---

# Lit inversion rows light no links

## What a render shows, 14 December

Rendered through the page's own worker (`drawWith` in
`pangenomeGraphLayout.worker.ts`) on jb2hubs 05cfe1ba with bandage-core
30.3.0, each clicked row diffed against the reference row alone, counting
only link pixels off the reference and outside a 4 px band round each node.

- Deletion rows light their arch: RHD deletion 736 orange px, GSTT1 37 kb
  replaced by 6 bp 832 and 261, the 2.8 kb deletion 30
- Inversion rows light none: RHD 33 kb inversion 0, GSTT1 2.2 kb inversion
  rows 0. Orange appears only along the reference route (670 px at RHD)
- The check fails when broken: with the lit colour forced to grey, or the
  reference drawing passed off as the lit row, every row reads "no change"
- Evidence and scripts: `~/src/walks8-evidence/lit-rows-20261214/`
  (`out/`, `exp/*-A-split.png` as the page lights, `exp/*-B-ownname.png`
  lit by the thread's own name)

## Why

- jb2hubs `website/src/pangenome/pangenomeWalkCut.ts:154` (`splitByRows`)
  names each lit lane `"<thread> · <row>"`
- bandage-core `src/walkHighlight.ts` `recordStrands` looks the walk up
  through `recordWalk` (`src/pathAnchoring.ts:93`), which knows the plain
  name and `pathOrigin`'s piece names, not the row suffix: -1, so each step
  takes `ownStrand`, i.e. +
- The link lookup (`walkHighlight.ts` near 409) then asks for +→+ and misses
  the +→− and −→+ inversion links, and the reference links the inversion
  walks backwards; `GeometryBuilder.ts` `onWalk` is false for them
- Lit by the thread's own name, the same cut draws them orange
- 7bd6cf78's "lights its own haplotypes on every route they take" holds for
  nodes and deletion links only; the lit-lanes todo closed on 11 December
  was closed early for inversion rows

## What a fix needs

- The name: the lit lane carries its thread's walk (a `members` or origin
  field bandage-core reads), or jb2hubs lights by the thread's name. A
  check: each lit row's links include every link its haplotypes walk,
  strands included, failing on the renamed lane today
- The geometry: inversion links are laid out straight along the reference
  band and hidden by it even unlit (0 px outside it), so lighting alone
  fills a line beside the band. Drawing them is a links question
  (memories `links-are-data`, `no-edge-symbols`): shown BEFORE/AFTER first
- Until then a lit inversion row reads as a row that follows the reference

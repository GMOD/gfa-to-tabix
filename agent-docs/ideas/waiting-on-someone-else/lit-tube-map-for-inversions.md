---
name: lit-tube-map-for-inversions
description: The straight-reference graph cannot give an inversion a shape, and nine marks tried on 14 December were each too loud, too quiet, floating, or read as a deletion. The tube map shows it as geometry once it draws the lit rows in the page's colours (bandage-core branch tube-lit, a spike). Waits on jb2hubs' inversion rows coming back with a label held to the VCF.
metadata:
  repo: bandage-core, jb2hubs
---

# A lit tube map as the page's picture of an inversion

Waits on `todo/jb2hubs-inversion-rows-vcf-label.md`: jb2hubs e4b0b7d4 took
inversion rows off the page, so nothing there lights an inversion.

## What is true

- An inversion adds no node. The haplotype steps the reference's nodes the
  other way, through two links joining ends that face alike. With the
  reference drawn straight the thread lies along the band and the two links
  under it, so the graph draws no shape for it
- bandage-core 23055d58 made a lit row's lane read its strands, so the
  backward arrowheads draw on a lit inversion; they are painted over the
  node band
- In the force layout an inverted stretch forms a loop: clear at FLNA, a
  tangle at RHD
- The tube map lays the reversal out as a lane that enters a box from its
  far end and runs back through it. A deletion there is a lane passing the
  boxes it skips, so the two differ in shape
- Today's tube map ignores lit walks, fills lanes with a rainbow, has no key,
  and drops right-to-left arrowheads on a lane under 6 px
  (`backwardsHeads`, `LANE_HEAD_MIN_PX` in `src/tubeMap/draw.ts`), which is
  why RHD's nine inverted haplotypes showed none

## The spike

- bandage-core branch `tube-lit`, commit 0d59128e, unpushed: three inks (the
  reference row's colour, the lit row's, one grey band for the rest), an 8 px
  floor on the lit lane, dark arrowheads, gene names, a key with the host's
  titles
- Renders at RHD, FLNA and GSTT1: `~/src/walks8-evidence/inversion-drawing-20261214/tubelit/`
- Left to do before it is a page layout: the page passes the lit colours at
  layout time; the key's arrowhead points right under "read right to left";
  the key lacks the folded-sites and continues-outside rows; FLNA's lanes are
  very wide and RHD's orange lanes do not bundle; two changes reach unlit
  tube maps (heads along a whole backwards run, one head in a box that
  barely fits it) and need their own before and after

## Marks tried on the straight graph, and why each went

Renders and mockups: `~/src/walks8-evidence/inversion-drawing-20261214/`
(`final/`, `mock/`, `scan` names in the owner's page history, artifact
D5AuMMwfx4EgLkcmJHoiQF).

- The two links as arches with hooks (a twist): true, unreadable
- A lane beside the reference joined by a crossed ribbon: read best by naive
  readers; a lane that is no node, no meaning in the force layout
- A hollow tinted stretch in place: too loud; a thin outlined one: rejected
- One arc with arrowheads riding it: beside a lit deletion arc the two differ
  by one arrowhead (GSTT1 row "2.8 kb deletion, 2.2 kb inversion")
- An arm lifted off the line with crossing hairlines: floats
- The thread kept on the line with riding arrowheads: too quiet
- The thread stepped clear of the band: joins at the near end while its
  arrowheads point back, and an inverted duplication draws the same step
- Riding arrowheads reworked in the thread's colour: a breaking change to
  `Arrowhead.against`, the figureData `arrows.against` column and
  `drawnMarks().headsAgainst`, and heads placed by arc length over a run's
  joined line point forward on `<a<a`; cut before landing

## What landed instead

- bandage-core 3f73c0c4: a host's titles name the lit colours in the key
- jb2hubs branch `lit-lane-walk` (unlanded on 14 December): other haplotypes
  fade to 0.2 while a row beyond the reference is lit, lit threads run from
  3 px, lit rows pass their labels as key titles; the titles need a
  bandage-core release holding 3f73c0c4

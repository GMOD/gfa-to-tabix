---
name: lanes-headers-and-fit-at-inversions
description: At amylase the lanes' headers name a 94 kb deletion and a 94 kb insertion over sequence minimap2 aligns to the same 94 kb reversed, the walk-fed and PAF-fed tracks head the same haplotypes differently, a lane with a reversed record against the anchor ends there and loses its far flank, and the plugin's lanes adapter drops what the cut says lies between a walk's fragments, so a clipped stretch is headed an insertion.
metadata:
  repo: jbrowse-components, jbrowse-plugin-graphgenomeviewer
---

# Lane headers and lane fit where a stretch is inverted

Found 2026-11-22 at `chr1:103,500,000-103,800,000` with the eight haplotypes
of `demos/hprc`. Pictures and scripts are on ada in
`~/work/synteny-extract-1122/` (`shots/`, `verify.sh`).

## What is true

- **The header names two events where the sequence shows one.** The
  walk-fed lanes head HG00133.1, HG01109.1, HG01123.1, HG01960.1 and
  HG02055.1 "94 kb deletion, 94 kb insertion". For HG01123.1, minimap2
  aligns the "inserted" stretch (`CM089081.1:103,972,366-104,066,525`) to
  the "deleted" one (`chr1:103,620,893-103,715,097`) on the reverse strand,
  over all of it, at mapq 60.
- **For another it shows none.** HG01960.1's whole lane range aligns to
  `chr1:103,600,001-103,740,000` as one forward row, end to end, at mapq 60:
  the same sequence, in the same order, under a header that says 94 kb is
  deleted and 94 kb inserted. A second review found a forward row through
  the stretch for HG00133.1 and HG02055.1 too.
- **The graph keeps GRCh38's 94 kb on nodes of its own.** Seven of the eight
  haplotypes never step them. Of HG01123's stretch, about four fifths is on
  nodes GRCh38 does not step in the window, and the rest is on GRCh38's
  nodes either side of the "deleted" stretch, stepped the other way. So a
  reader of the walks sees 94 kb of the reference replaced by 94 kb of other
  nodes, whatever the sequences are, and no reader of this graph can say
  more without the bases.
- **Both sides have bases, so by this project's own wording rule it is "94
  kb replaced by 94 kb",** not a deletion and an insertion. The label is
  built in `MultiWaySyntenyDisplay/layoutMultiWay.ts` (`laneIndelsOf`).
- **The two published tracks disagree.** The PAF-fed lanes head four of the
  same haplotypes "110 kb inversion, 94 kb deletion, 1 more"
  (`shots/pif/lanes_amylase_pif.png`).
- **A lane ends at its first reversed record.** In the PAF-fed picture, and
  in the walk-fed one once its records against the anchor are complete
  (`shots/after`), four lanes draw about 261 kb, stop near AMY1B and leave
  the band blank to the right, while their header still says "449Kbp,
  squeezed 1.5×".
- **A break in a walk is headed an insertion.** HG00097.1's walk is in two
  fragments 49 kb apart in the window, where its lane says "49 kb
  insertion". The second review read the GFA's W lines: 19 kb of it is
  clipped by Minigraph-Cactus, and 30 kb is in the walk file but past the
  fragment's last step on the reference, where graph-walks' `cut` ends it
  (`trimmedAfter`).

## Landed on jbrowse-components main, 2026-11-22

Four commits, 48e3d77f08, c301950837, fccf679aa1 and d621b20829, on main,
pushed. A later commit from another session, 647fcd87c8, changed how a
lane's gap counts pieces of the other strand; the pictures below predate it.
Pictures of eight loci before and after, with every lane's header dumped,
are in `~/src/walks8-evidence/sessions-20261122/takeover/lanesfit/`.

- A lane reads its gaps on the strand it is drawn on, so a reversed copy of
  the anchor opens no second hole and the far flank stays in view.
- Each gap is one change worded by both sides, at any size; the header's
  span is the range drawn.
- A header states the drawn strand's changes, then any change of the other
  strand that shares no base with one of them, then inversions, so a lane
  with as much on each strand, as at SMN, drops none.
- CFH, FLNA/EMD and GSTM1 are pixel-identical to main; KIV-2, C4, SMN and
  TBC1D3 change header and scale text, and one TBC1D3 lane gains flank.
- Five spreads of unbounded arrays in the display became loops.

## What is left

- The walk-fed track shows the new words only once the graph plugin is
  built on a `@jbrowse/synteny-core` that holds the cutter change.
- HG00097.1's 49 kb reads "120 kb replaced by 49 kb"; that part of it is
  absent from the graph needs the cut's gaps on the record (below).
- No rule can say that amylase's "replaced" 94 kb is the same sequence on
  other nodes, nor name a second tandem copy at TBC1D3.
- The tutorial text below.

## What to do

- Fit a lane across a reversed record instead of ending at it, and make the
  header's span agree with the range drawn.
- Head a stretch with bases on both sides as one replaced by the other, and
  print no event name where the only fact is that no node is shared.
- Add to the tutorial's "Limits of the lanes": identical sequence that the
  graph keeps on separate nodes draws as a gap beside unmatched sequence,
  an inverted stretch among them; and a break in a clipped walk is not an
  insertion.
- The tutorial's part 3 says HG00133.1 "has GRCh38's three AMY1 copies and
  its length"; its lane heads it with a deletion and an insertion.
- Until the fit is fixed, walk-fed lanes keep today's records against the
  anchor.

## What lies between a walk's fragments (the plugin's lanes adapter)

- **graph-walks ends a fragment at its last step on the reference by
  design.** Its README's "Fragments" says so, `trimmedAfter` counts the bp of
  the run past it, and ADR 0001 was written about HG00097.1 at this locus.
  It is not a fault in `cut`.
- **The cut states the stretch.** `gaps` gives, between two fragments, the
  segments of the walk's contig in order: `steps` the cut attached to a
  departure, `read` steps it kept out, `own` sequence of a record it did not
  read, and `unread` pieces.
- **The adapter drops it.** `GfaWalksSyntenyAdapter.anchorFeatures` reads
  `graph`, `fragments` and `departures`, and uses a departure only for a
  haplotype with no step in the window. The display sees two records on one
  contig with a 49 kb jump.
- **The same holds between two records of one fragment.** With records read
  from each step's stored place, HG00128.1 at amylase has 116 kb of its own
  steps (haplotype 103,993,742-104,109,516) between a forward record and a
  reversed one. No record covers them, and the display, seeing a turn with
  no reference side, states nothing.
- To do: decide what a lane shows between fragments (the 30 kb the graph
  holds is the haplotype's sequence off the reference; the 19 kb is in the
  assembly and not in the graph), and pass it through as records or a record
  field the display can head without calling a clipped stretch an insertion.

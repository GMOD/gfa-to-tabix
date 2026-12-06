---
name: neighbour-ribbons-end-where-the-read-ends
description: Under neighbours, a row keeps drawing its genes past the stretch of its walk that was read, so two rows with the same genes and no ribbon look unshared when the truth is that nothing was read there. Seen at DEFB on 6 December; needs a design call before the default change ships.
metadata:
  repo: jbrowse-plugin-graphgenomeviewer
---

# A ribbon ends where the read ends, and the row goes on

- **Seen:** chr8:7,880,000-7,960,000, rows HG01960#1, HG01123#1, HG02055#1,
  plugin main b9c2eb85. The ribbons HG01960 to HG01123 and HG01123 to HG02055
  stop partway across, while all three rows draw DEFB108A to the right of the
  stop (`~/src/walks8-evidence/band-proto-20261206/defb-current-startend.png`,
  lower half).
- **Cause:** the read is cut by the window's reference range. In it HG01123's
  and HG02055's walks hold only the stretch on reference 7,878,991-7,916,670
  (HG01123 to 11,999,906, HG02055 to 12,138,011), where they step off this part
  of the reference. HG01960 alone walks on to 7,961,017, and that stretch is
  shared with neither row in the read. The ribbons end exactly at the end of
  the read stretch.
- **What is false:** past that point the row still draws its assembly's genes,
  so "no ribbon" there means "not read", drawn the same as "no shared node".
  Against the reference the same picture is true (the walk has left the
  reference); between two haplotype rows it is not known.
- **Past the stop** (from the cut's departure records and a second cut at
  chr8:12,336,000-12,342,000; `lambda:~/src/row-ends-scripts/ends.mts`):
  HG01123, HG02055 and HG01960's second piece leave GRCh38 at 7,916,670, run
  about 14.9 kb the graph does not hold, and rejoin at chr8:12,338,567, the
  other DEFB copy, where they share every node read. HG01960's first piece
  stays on GRCh38 to 7,961,017, shared with neither row.
- **Why the row drew on:** the display lays each row across the full width
  and fetches genes over that span (`laneFetchRegion`, `buildLaneCells`,
  `sequenceExtent` in `laneStack.ts`); none looks at what was read.
- **Prototype:** branches `row-ends-with-read`, unpushed (plugin 9c7cc7bf on
  e2908f97, jbrowse-components d9fc7bf90f on e547e8793c). Under `neighbours`
  each placed record states its walk piece's `readStart` and `readEnd`, and
  the row's line, genes and gene names are cut to those stretches. No new
  mark. Pictures in `~/src/walks8-evidence/row-ends-20261206/` and on
  https://claude.ai/artifact/AnajX6Q7dybzaLmuC4PYR8. Touched test files pass
  on lambda; the jbrowse-components typecheck has not run. A gene lying
  across the gap between two read stretches of one row still draws across it.
- **Waits on:** the owner seeing the before and after. Reading each row on
  past its departure, to draw the true ribbons, was not built: it needs a
  second read megabases away per row.

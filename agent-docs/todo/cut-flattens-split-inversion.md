---
name: cut-flattens-split-inversion
description: At chr17:44–47 Mb the graph track draws no mark for the 17q21.31 inversion HG01123#1 carries, since its walk is three records parted by 167 and 176 kb the graph lacks. The fold's events list the inversion since bandage-core's graph-fold 6.1.0; the drawing does not use them.
metadata:
  repo: bandage-core
---

# An inversion split across records is not drawn

HG01123#1 comes back from the cut as three records: forward, reversed from
46.444 to 45.578 Mb, and forward. Between them lie 167,005 and 176,036 bp of its
contig that the graph has no node for. Found 2026-12-18 at chr17:44–47 Mb on the
hosted HPRC demo; Porubsky 2022 has the inversion.

## Where it stands, 2026-12-24

- **Drawn:** three forward threads with no rail and no key row at that view's
  21.5 kb fold. A test in bandage-core's `src/threadFoldGaps.test.ts` holds it
  so ("at 21.5 kb the three pieces draw no turn"). At a 200 kb fold the gaps are
  under the threshold, the records join, and the inversion is drawn
- **Known to the fold:** its events list the inversion, 45,578,419–46,444,470,
  at 21.5 kb too (bandage-core 23acd54d)
- **Done since:** the key says how many haplotypes were chosen of those in the
  file (`chosenHaplotypesText`)

## Ruled out

Joining the records by a link across the gap. bandage-core 6c16df9c did it on
18 December and f35f5487 took it out on the 20th: the link read as the two ends
touching in the haplotype, as at GSTT1 in HG02583#1, where 15,804 bp lie
between.

## To try

Draw the rail over the reversed record from the fold's event, with the pieces
left apart. It is a new mark on existing drawings, so look at it before and
after at 17q21.31, 8p23.1 and 1q21, and at GSTT1, where nothing should claim the
ends touch. Of the genome's 1,022 bins of 3 Mb, 90 hid such a turn on
18 December. Scripts: `ada:~/work/cut-17q21-diag-1218/`.

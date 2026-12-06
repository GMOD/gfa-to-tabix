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
- **Not established:** whether HG01123 and HG02055 share nodes past the stop.
  Reads further along chr8 (11.9-12.74 Mb) show the three rows sharing every
  node there, but none of them held HG01123 at 12.0 Mb.
- **Rerun:** `lambda:~/src/defb-gap-scripts/gap.mts <start> <end>`, run from
  `~/src/ggv-proto`; it lists each row's stretches by which other rows walk
  the same nodes.
- **Choices:** end a row's drawing where its read stretch ends, mark the rest
  as not read, or read each row's walk on past the window. Each changes what
  is drawn, so it is shown before it lands.

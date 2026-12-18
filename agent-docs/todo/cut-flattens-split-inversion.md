---
name: cut-flattens-split-inversion
description: Released cut at chr17:44–47 Mb draws no 17q21.31 inversion although HG01123#1, one of the 8 hosted default haplotypes, carries it; joinRecords leaves its three records unjoined and graph-fold reads the reversed one as a reverse-strand contig; the key also gives no denominator for "1 to 9 haplotypes".
metadata:
  repo: bandage-core
---

# A cut flattens an inversion split across records

Taken 2026-12-18, found by the critic of the overview tier's JBrowse
pictures (`ada:~/work/plugin-overview-1218/review/panzoom.mp4`, 44–47 Mb).
Diagnosis scripts `ada:~/work/cut-17q21-diag-1218/`.

- **Seen:** plugin 13.4.0, core 32.0.0, hosted HPRC demo, chr17:44–47 Mb.
  Straight forward threads, no turn mark; key "1 to 9 haplotypes". The
  overview at 42.5–48.5 Mb shows "inversion, 42 hap." (Porubsky 2022)
- **Cause:** the cut reads GRCh38 and the config's 8 `defaultHaplotypes`.
  HG01123#1 comes back as three records (forward, reversed
  46.444→45.578 Mb, forward), with 167 and 176 kb of own sequence absent.
  `threadFold.ts` `joinRecords` joins records of one contig only across
  less than the fold size, so each folds alone, and graph-fold reads the
  wholly reversed one as a reverse-strand contig. Folded at 200 kb the
  records join and graph-fold reports the inversion
- **Also:** nothing on screen says the counts are of 8 chosen haplotypes of
  462 (`graphKey.ts` names the asked-for set only when some are missing)
- **Chosen (Fable, 12-18):** join two records of one contig through a
  length-only hollow node where the W-line gap equals both departures'
  `missingBp`; unjoined where they disagree. Not the `joinRecords` join
  across nothing (false deletions), not turn links from flanks, not a
  refusal. Hidden turns: 90 of 1,022 genome 3 Mb bins, but near-certain at
  17q21.31, 8p23.1 and 1q21. Being built on core and plugin branches
  `elsewhere-join` (`ada:~/work/elsewhere-join-1218/`)
- **Held:** graph-fold `reversed-record-inversion` d247609 (reports an
  inversion the picture does not draw); release only after the join, if its
  remaining cases draw a turn. Key line (core `key-chosen-haplotypes`,
  plugin `chosen-haplotypes`) goes to the owner with the join's BEFORE/AFTER
- **Built, 12-18:** graph-fold `length-only-junctions` (5b4287f no deletion
  beside a length-only junction; 431b03a runs fold takes length-only so it
  agrees with the cut), core `elsewhere-join` a29d68d1 (join, hollow
  "not in the file" node, one width when one is drawn). Reviews: nothing
  false, but without a turn mark 46–47 Mb reads as two ~170 kb blocks
  replacing MAPT and a first reader saw no inversion. Next: `liftTurns`
  marks the links into and out of a reversed run through a hollow node
  (it skips placeholder ends today), pills above and below; outside checks
  for the chr8 and HG00099/HG00133 joins. Release needs core's graph-fold
  floor raised to the new release
- **Turn drawn, 12-18:** core 4d0073ef puts the hollow node into the
  reversed run over the band and the one out of it under, both links as
  turns; plugin 05d1f398 adds core's turn row to the key (it was never
  shown). Outside checks agree: HG01123#1 turns at 17q21.31 in the events
  file; the HG00099/HG00133 233 kb joins and HG01123's chr8 81 kb join are
  same-strand and draw no turn. No callset holds HG01123. A first reader
  now sees unlabelled loops, not a straight line: not false, not yet an
  inversion at a glance
- **Follow-up, not in this release:** label a cut's turn loop with what it
  is and how many shown haplotypes take it ("inversion, 1 of 8 hap."), as
  the overview labels its inversions; new text, so reader, critic and
  BEFORE/AFTER

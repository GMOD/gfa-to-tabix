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
- **Next:** Fable chooses the fix (join on a stated departure, refuse, or
  fix graph-fold) and the denominator wording; then build, prove other
  windows unchanged, BEFORE/AFTER to the owner, patch release

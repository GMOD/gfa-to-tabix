---
name: jb2hubs-inversion-rows-vcf-label
description: jb2hubs' undeployed e4b0b7d4 dropped every row holding an inversion, which alone withheld GSTT1's table. The rows are back on local branch inversion-rows (aafedaf8) and hold against the raw VCF at GSTT1, RHD and FLNA. Left before it ships, the mark's size code and a before/after.
metadata:
  repo: jb2hubs, gfa-to-tabix
---

# Inversion rows back, held to the VCF

## What is true on 15 December

- The live page shows inversion rows. jb2hubs e4b0b7d4, on main and
  undeployed, drops any form with an inversion (`pangenomePanels.ts`), since
  its "N kb inversion" label was read from the walks alone. With it GSTT1
  has 94 of 462 haplotypes in no row, over the tenth that withholds a table,
  RHD loses a row and FLNA's page is empty
- jb2hubs `inversion-rows` (aafedaf8, local, worktree
  `.claude/worktrees/inversion-rows`, one commit on `unplaced-count`
  23201f47) puts the rows back. GSTT1's eight rows then hold 455 of 462 and
  its table is listed. No listed HPRC window has its table withheld; AMY1,
  LPA, SMN, NPHP1 and DEFB still do
- `checks/vcf-names/results-inversion-rows-20261215.txt`: every member of
  every inversion row carries that inversion in the raw VCF. GSTT1 "2.2 kb
  inversion" 42 of 42, "2.8 kb deletion, 2.2 kb inversion" 36 of 36, "GSTT1
  gene, 2.2 kb inversion" 9 of 9 for the inversion (one differs on the 54 or
  55 kb insertion, `jb2hubs-gstt1-mixed-size-label.md`); RHD "33 kb
  inversion" 9 of 9, qualifies; FLNA "38 kb inversion" 189 of 189. The GSTT1
  and FLNA rows fall short of "qualifies" only on haplotypes with '.', as
  their other rows do. Size, genotype and swap plants on the GSTT1 and RHD
  rows go red
- The check reads an inversion as the page does: a run whose alleles walk
  the record's REF nodes backwards for the floor or more with a net size
  change under it. "ALT is the reverse complement of REF" is too strict: at
  GSTT1 no ALT is, as small variants lie inside the turned stretch
- AMY1 gains two inversion rows that a window-crossing record keeps the VCF
  from judging. Its table is withheld, so neither is shown
- The claims sweep on gfa-to-tabix `unplaced-rule` holds inversion rows as
  any other row against the walk file's departures, GSTT1 among its gate
  windows with rows shown; its plants inversionsize (FLNA) and
  inversionmember (GSTT1) go red on row-name and row-members
- The page's pangenome unit tests pass on ada with the two inversion tests
  rewritten; one test fails there only for a file the ada copy lacks
  (`ucsc2jbrowse/ucscExtensions/hg38.json`)

## Left to do

- The page's size code (`inversionName`, `pangenomePanels.ts`) takes a run's
  span, so 12 kb replaced by 11 kb of other sequence plus 1 kb turned would
  read "12 kb inversion". The VCF check catches it on the example windows
  only
- A haplotype whose contig runs reverse through the whole window is contig
  orientation, not an inversion. With jb2hubs 78aa1124 and bandage-core
  23055d58, lighting GSTT1's "37 kb replaced by 6 bp" row painted backward
  arrowheads along its whole thread (14 December, inversion-drawing
  session). Trace that before any lit row draws direction
- A before and after of GSTT1 for the owner, after a naive reader has
  walked the page

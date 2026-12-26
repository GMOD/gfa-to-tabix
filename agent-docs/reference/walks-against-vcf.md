---
name: walks-against-vcf
description: The format 8 GRCh38 walk file, read through graph-walks, compared on 2026-11-14 with HPRC's raw vg deconstruct VCF over 209 windows and all 463 haplotypes - every called allele agrees, none missing, on the wrong haplotype or different; where the script, the rows and the broken-file runs are; and the nightly check on ada (from 2026-12-10) that holds the latest published @gmod/gfa-tabix's getFormsForRange to the same VCF, and gates each graph-walks release on a packed tarball (gate-ada.sh). From 2026-12-13 a second nightly pass reads as jb2hubs' page does (getWholeFormsForRange, READ=whole) and holds it to expected-whole.tsv.
---

# The walks against HPRC's raw VCF, 2026-11-14

Run on ada on 2026-11-14. Everything is in
`~/src/walks8-evidence/a36cf6aa/verify/vcfcheck/`: `SUMMARY.txt` (the full
account), `vcfcheck.ts` (the check), `results.tsv` (every row),
`counts.jsonl` (per window), `windows-all.tsv`, and `broken/` with
`broken.sh`.

## What was compared

- **Walks:** the GRCh38 file built by gfa-to-tabix 5.0.0 on ada
  (`~/work/blocks/genome-5.0.0/hprc-v2.1-mc-grch38.GRCh38.walks.gz`,
  1,580,961,269 bytes), cut by graph-walks a7525fb with every walk kept,
  no budgets. The hosted `-f8` file is a later build of 1,580,961,534
  bytes (`docs/walks-container/accept-5.0.0/whole-file/`); the check was
  not rerun on it
- **Arbiter:** HPRC release 2 v2.1 Minigraph-Cactus GRCh38's raw `vg
  deconstruct` VCF, by each record's allele traversals (AT). The VCFs were
  in `/mnt/sdb/cdiesh/vcfcheck/vcf` on ada, not rechecked since
- **Windows:** 209 (9 review loci, 96 random, 50 on records changing
  length by 1 kb or more, 30 on segmental-duplication edges, 24 on
  centromere-model edges), 181 of them holding records
- **Haplotypes:** all 463 the file and the VCF share

## Result

- 61,211 records and 25,662,013 haplotype-by-record calls checked
- 25,579,310 calls agree exactly: the called allele's path is a run of
  the haplotype's steps, and no other allele's is
- 55,951 calls matched only where steps were loaded, with placeholders for
  unloaded abridged steps. Expanded, 50,096 agree, 5,841 show the walk
  passing twice, and 14 disagree at one nested record
- Missing steps, steps on the wrong haplotype, differing steps: 0
- Every other difference is on the VCF side: one nested AMY1 record whose
  child genotype contradicts its parent (chr1:103714167), and 26,746 calls
  where a haplotype crosses a site twice and the VCF's single genotype
  names one allele
- The check fails when broken: swapping two haplotypes and dropping one
  step were caught in 5 of 5 windows, and flipping one sample's phases in
  4 of 5, the fifth holding that sample homozygous
- `SUMMARY.txt` also compares the release's pgbi and wave VCFs, and lists
  wave's left-shift defects

# Nightly: the published reader against the raw VCF, from 2026-12-10

`docs/walks-container/checks/vcf-nightly/` holds what users run to the same
raw VCF every night. It exists because @gmod/gfa-tabix 13.4.0 (fixed in
13.4.1) left 426 of 463 haplotypes at chr16:34.55 Mb with nothing covered
and read 409 at chr2:92.04 Mb as a deletion of the whole window, and no
check read the published reader against the VCF.

- **What it reads:** the latest @gmod/gfa-tabix on npm, `getFormsForRange`
  (what the plugin's forms track calls) over each window of `windows.tsv`
  widened to the top-level records over it, on ada's copy of the hosted
  `hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz`
- **What it holds the reader to:** every haplotype's genotype at every
  top-level (LV=0) record of 200 kb or less, by the record's AT. Allele 0
  means no departure over the record; an ALT means departures inside the
  record that net its length change, and an ALT sharing no interior node
  with REF means one departure of the ALT's exact span and length, less
  the bases REF and ALT share at either end. Each call is agree, missing,
  wrong-haplotype, different, reader-empty, reader-partial, twice-agree,
  twice-different or twice-unread (`vcf-nightly.mjs`'s header defines them)
- **A record passed twice:** where the reader's `passedTwice` touches a
  record and the record does not hold the stretch whole, vg deconstruct
  genotypes it with the allele of one pass, so the check reads the
  haplotype's own steps from `getCutForRange` (every walk read in full)
  and holds the called allele to be one pass's traversal: twice-agree,
  held exactly per window like agree, or red as twice-different (no pass
  takes it) or twice-unread (the steps could not be read). A departure over
  contig the read did not load wins: such a record is reader-empty, as below.
  One with `gap` doesn't, since the steps can still be read: 577,228 such
  calls stay held to them where gfa-tabix 14.6.0 gives a `gap` over contig
  the graph left out
- **A departure not loaded:** a record that one of the haplotype's
  departures with `loaded: false` touches has no call, as the reader's
  `calledOver` decides, and is reader-empty, held to `expected.tsv` like
  any other; `plant.sh`'s `unloaded` fault, which flags every departure of
  50 bp or more, goes red on reader-empty
- **Windows:** 390: the 209 of 2026-11-14, the 157 other random windows of
  the 2026-12-10 plugin audit, jb2hubs' 15 loci and the windows where
  13.4.0 and 13.4.1 differ (chr16:34.55, chr15:20.60, chr10:53.26 and six
  on chr2, among them chr2:92,038,145-92,088,145). 151,360 records and
  66.9 million calls in about 200 s on ada
- **Green means:** no window, haplotype and class has more calls than
  `expected.tsv` lists, and each window's records, agreeing calls and
  twice-agreeing calls match it exactly. `expected.tsv` is 14.2.1's
  `calls.tsv`, the far-copy reading below; copy a run's `calls.tsv` over it when a release changes
  calls on purpose
- **What 13.4.2 does not agree on:** 762,464 reader-empty calls, the reader
  covering none of a record the VCF calls: whole windows of haplotypes
  whose covered stretches miss it (chr2:92.04 Mb, 415
  haplotypes; chr2:91.82 Mb, 419; chr14:105.69 Mb, 102; chr9:41.20 Mb,
  64; chr20's centromere end, 46; chr15:20.60 Mb, 23). At chr2:92.04 Mb each is a path whose
  second chain jumps from 91.57 to 94.50 Mb over the window, which 13.4.2
  reads as a second visit with no call; elsewhere the reader does not say
  why it makes no call (`../todo/graph-walks-name-no-call-causes.md`).
  60 different calls, on HG03540#1 at chr22:20.34 Mb, where the reader
  lists the same departure twice and the VCF calls it once; 14.0.0 gives
  that haplotype no call there, so the check reads them as reader-empty. 29
  reader-partial, 17 of them at chr14:105.69 Mb
- **What 14.2.0 does not agree on, with the twice classes (2026-12-14):**
  of the reader-empty and reader-partial calls the check excused before,
  758,765 are twice-agree in 54 windows (5,690 of them where the two
  passes take different alleles, the VCF's one genotype naming one), none
  twice-different or twice-unread. What is left: 5,522 reader-empty calls,
  every one on a departure not loaded (HG03471#2 622 and HG01175#1 70 at
  rand-chr22-4, HG00235#2 4,352 at chr15-20.60, HG02074#1 478 at
  chr2-12.50), and 5 reader-partial at L6-amy and C5-stub-side. No agree
  or record count changed
- **Proof it fails when broken:** `plants.sh` plants each of `plant.sh`'s
  faults in 13.4.1's build and holds each to go red on its own class; on
  2026-12-10 every one did: reader@13.4.0 on different (409 haplotypes at
  chr2:92.04 Mb, read as a deletion of the window) and on reader-empty
  (423 at chr16:34.55 Mb, and at chr15:20.60, chr9's centromere start,
  chr22:20.34 and chr2:12.50 Mb), dropwalks on reader-empty, shift and
  netoff and jump on different, swap on wrong-haplotype, dropsv on missing,
  and a VCF that is not there on every window's record count; 13.4.1
  unpatched stays green
- **Proof the twice classes fire:** `plant.sh`'s `strands` fault turns
  every step of the fragments `getCutForRange` returns to the other
  strand, which leaves `getFormsForRange` as it was; on 14.2.0
  (2026-12-14, `ada:~/work/vcf-land-20261214/plants/`) it goes red on
  twice-different, all 758,765 twice-agree calls, since no pass then reads
  as any allele's traversal. Every other plant went red on its own class
  in the same run and 14.2.0 unpatched stayed green
- **On ada:** `scheduled.sh` from a clone at
  `~/work/vcf-nightly/gfa-to-tabix`, by `vcf-nightly.timer` nightly at
  02:30; results in `~/work/vcf-nightly/scheduled/<stamp>/` (`status`,
  `summary.txt`, `calls.tsv`, `rows.tsv.gz`); a failure goes to the
  journal (tag `vcf-nightly`) and to `~/work/vcf-nightly/FAILED`

# The page's own read, from 2026-12-13

The nightly above calls `getFormsForRange` with unlimited budgets over each
window widened to its records. jb2hubs' pangenome page calls
`getWholeFormsForRange` over the window itself, with its 150 kb limit and the
reader's own budgets. `READ=whole` makes `vcf-nightly.mjs` read that way, and
`scheduled.sh` runs it as a second pass into `<stamp>/whole/`, held to
`expected-whole.tsv`.

- **What it holds:** the same calls, at every top-level record the answered
  window holds whole. A record past the answered window (`vcf.pastRead`), a
  window wider than the page reads (`window-too-wide`) and a read past a
  budget (`read-refused`) are counted and held to nothing, since the page
  draws no rows there
- **First run, 14.1.0 on ada** (`ada:~/work/audit-1213/whole/out/`): 149,980
  records, 66,218,750 calls agree, none missing, different or on the wrong
  haplotype, 761,226 reader-empty, 22 reader-partial, 15 records past the
  read, one window too wide (L6-amy, 240 kb), no read refused; 1,857 s under
  load, against the first pass's 209 s
- **14.1.1 changes one window on purpose:** a change that only abuts a
  window's edge no longer widens the read, so at rand-chr12-2 HG00733#1's
  1 bp deletion ending at the window's start (chr12:131814208 AT>A) is past
  the read: 711 records and 329,193 agree calls in place of 712 and 329,656.
  `expected-whole.tsv` holds the new counts; `expected.tsv` (the first
  pass, widened to the records) is unchanged
- **14.2.0 changes two windows on purpose, in both passes:** a departure
  over contig the read did not load (`loaded: false`) states no change, so
  a record it touches is reader-empty. Each lies inside or beside an
  inversion whose far end the read does not hold: at rand-chr22-4
  HG01175#1 is reader-empty on 770 calls in place of 700 and HG03471#2 on
  622, at chr2-12.50 HG02074#1 on 478, so those windows agree on 547,033
  and 340,753 calls in place of 547,725 and 341,231 (1,170 calls that
  agreed). `expected.tsv` and `expected-whole.tsv` hold the new counts; no
  other count changes
- **14.2.1 reclassifies calls in both passes, and leaves one haplotype
  worse off (2026-12-17):** a walk whose short stretch aligns to a copy
  elsewhere on the chromosome and then carries on from where it left is an
  insertion there, where 14.2.0 read a deletion and a tandem copy of all the
  reference between, so the reference between is passed once. 14,950 calls
  that were twice-agree are agree; per window, agree plus twice-agree plus
  reader-empty is as it was, and no call is missing or different. The one
  loss: at segdup-28-chr9-41211432 (chr9:41.20-41.22 Mb) HG01261#1's 282
  calls (281 on the page's read) were twice-agree and are reader-empty,
  under a visit the read does not load, a departure with `loaded: false`
  from chr9:39,813,754 to 43,383,350. That is no call where there was a
  right one, and any read inside those 3.57 Mb that does not load the
  visit gets it. `expected.tsv` and `expected-whole.tsv` accept those rows;
  they are a known gap, not agreement
- **The twice classes on this read (2026-12-14, 14.2.0):** 756,897
  twice-agree calls in 52 windows (5,633 with passes taking different
  alleles), none twice-different or twice-unread; 5,521 reader-empty, all
  on departures not loaded, and no reader-partial
- **Proof it fails when broken:** over the 15 hubs windows on 14.1.0
  (`ada:~/work/audit-1213/whole/plants/`), the unpatched reader was green
  and three of `plant.sh`'s faults red on their own class: shift on missing
  and different, swap on wrong-haplotype, dropwalks on reader-empty
- **What it does not hold:** the page's edge reads (`getFormsForRange` over
  a change crossing the window's edge, default budgets) and everything the
  page builds from the departures: its rows and counts
  (`claims-sweep.md`); its row names are held once, below
- **Not in the release gate:** `gate-ada.sh` runs the first pass only

# The page's row names, 2026-12-14

`docs/walks-container/checks/vcf-names/` holds each jb2hubs row name to the
raw VCF: a row qualifies when its name is only sized changes, every member's
own changes from top-level records wholly inside the window are exactly the
name's, at the page's floor, and no other haplotype's are; '.' is unknown and
fails it. Run once over the 12 listed examples and the curated loci
(`results-20261214.txt`; rows from the page's own regionAnswer by `rows.mjs`,
run on ada in `~/work/vcf-names-20261214/`).

- **No name is false:** where the records lie inside the window, every member
  of every eligible row matches the VCF exactly
- **What the VCF cannot judge:** allele names (CFHR3–CFHR1 deletion, RHD
  deletion, Hp1, −α3.7), names with a place or "and N more changes", '.'
  calls (KIR, GSTT1, HBA), a top-level record crossing the window (AMY1
  176 kb, SMN 1.57 Mb), a haplotype crossing the window twice (GSTM1's
  HG03521#2) and the same change at another place (CYP2D6, C4's 33 kb
  insertion)
- **Proof it fails when broken:** a wrong size, a swapped member, a flipped
  genotype and a '.' genotype each turned C4's and PGA's qualifying lead row
  into a failure
- **What came of it:** 3 of 12 lead rows qualify under the strict rule, so no
  list of held names was built; the owner kept the page's names as they are

# Before a release: the same check on a packed tarball

`docs/walks-container/checks/vcf-nightly/gate-ada.sh --reader <tgz>`, run
from the laptop, copies the check and the tarball to ada
(`~/work/vcf-gate/<stamp>/`), installs @gmod/gfa-tabix from the tarball,
holds every call to `expected.tsv` as the nightly does, prints the summary
and exits 1 when red. It warns first where the last scheduled nightly
failed, and the claims gate's `gate-ada.sh` gives the same warning.

- **When it runs:** graph-walks' `preversion` ends with
  `scripts/claims-gate.sh`, which packs the package once and, after the
  claims gate, runs `scripts/vcf-gate.sh` on the same tarball with the
  check taken from gfa-to-tabix's origin/main
- **A release that changes calls on purpose** goes red: read the run's
  `out/rows.tsv.gz` on ada, and where every change is meant, copy its
  `out/calls.tsv` over `expected.tsv`, push it to main and run the gate
  again
- **Proof it fails when broken:** on 2026-12-10, 13.4.1 packed from
  graph-walks main was green (`unexpected calls 0 over 0 counts`) and
  13.4.0's npm tarball was red (`unexpected calls 676223 over 908 counts
  (different 411635, missing 12, agree 9, reader-empty 264567)`), the
  chr2-92.04 window among the red ones; both runs are in
  `ada:~/work/vcf-gate-1211/`

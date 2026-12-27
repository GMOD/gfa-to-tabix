---
name: copies-set-down-beside-a-skip
description:
  A graph can draw a haplotype without a copy and with the same copy as sequence of its own beside it, and the viewer calls that a deletion. bandage-core 40.2.1 takes the word away only where one piece beside the skip is within 2% of its size. Of 60 human places with as much of their own nearby 37 have the skipped sequence, so the word stays wrong at many. Telling them apart needs the bases, which gfa-to-tabix has when it writes the walk file.
metadata:
  repo: gfa-to-tabix, bandage-core
---

# Copies set down beside the place they are skipped

Human is settled since 2026-12-27: a hosted list names the haplotypes that have near by what the
graph has them skip ([docs/moved-copies.md](../../docs/moved-copies.md)). What follows was measured
before it, and holds for the species without a list.

At C4 (chr6:31,996,630-32,029,366) 155 haplotypes are drawn without 32.7 kb, and 109 of them have
32.7 kb of their own 12 kb before it, which is that copy. At GSTM1 (chr1:109,683,913-109,702,357)
391 are drawn without 18.4 kb, and 84 have it 20 bp past the skip, two of them as part of 24,436 bp.

**No rule on sizes tells such a copy from an unrelated insertion.** Measured 2026-12-25 with
bandage-core's folds of 100 random 400 kb windows a species, folded under 3,846 bp: of the
haplotypes on a skip with both ends in view that have the stretch on no other walk, the share with
this much of their own within the skip's length on either side.

| | haplotypes | all of it comes to 90% of the skip | one piece within 2% of its size | a piece within the fold's threshold of an end, leaving less than that |
|---|---|---|---|---|
| tomato | 5,008 | 34% | 1.6% | 23% |
| rice | 13,317 | 26% | 0.8% | 19% |
| Arabidopsis | 4,066 | 17% | 0.4% | 20% |
| fly | 5,668 | 11% | 0.6% | 11% |
| mouse | 1,401 | 6.8% | 1.2% | 6.7% |
| human | 1,674 | 6.0% | 4.5% | 0.9% |
| human, 400 windows at skips of 10 kb and over | 28,517 | 28% | 5.6% | 22% |
| dog | 642 | 2.0% | 0.3% | 2.6% |

**Whether it is the skipped sequence.** The skipped reference was aligned to the haplotype's own
pieces, cut from its assembly (`minimap2 -cx asm20`), one haplotype a place. Same: half of the skip
or more is covered at 97% identity.

| of the 90% column | places | same |
|---|---|---|
| human | 60 | 37 |
| mouse | 30 | 6 |
| rice | 40 | 0 |
| dog | 10 | 1 |

None of the 8 fly strains at chrX:18,957,124-18,965,733 and the 16 Arabidopsis at
Chr5:14,405,560-14,464,858 with a quarter or more of the skip beside it has the skipped sequence.

**What is live from 40.2.1:** the 2% rule (`hasLikeBeside` in `src/skippedReference.ts`), worded
`109 more skip it and have as much of their own beside it`, which is true of either. It leaves C4 at
46 and GSTM1 at 309, where 307 lack the gene. Copies further off, or that differ by more than 2%,
keep the word "deletion".

**Two more cases were measured and left out.** Its own sequence near an end of the skip, counted as in
place of it, where that leaves the haplotype less than the fold's threshold shorter:

| | rice, 400 kb | rice, 40 kb | tomato, 400 kb | tomato, 40 kb |
|---|---|---|---|---|
| within the fold's threshold of an end, by itself | 18% | 4.7% | 22% | 4.9% |
| within 100 bp of an end, by itself | 0.2% | 1.2% | 1.3% | 2.3% |

Haplotypes left with the word at the ten places of `scripts/check-deletions/known-variants.tsv` that
wait for this:

| place | lack it | 2%, live | 2% or within the threshold | 2% or within 100 bp |
|---|---|---|---|---|
| C4, chr6:31,996,629 | 46 | 46 | 46 | 46 |
| GSTM1, chr1:109,683,912 | 307 | 309 | 307 | 307 |
| HBG1/HBG2, chr11:5,249,062 | 4 | 4 | 4 | 4 |
| chr8:6,996,787 | 48 | 52 | 49 | 52 |
| chr12:38,803,775 | 48 | 48 | 48 | 48 |
| chr13:66,141,366 | 23 | 255 | 23 | 255 |
| chr13:83,908,353 | 1 | 1 | 1 | 1 |
| chr9:114,322,776 | 6 | 12 | 12 | 12 |
| chrX:55,079,940 | 2 | 44 | 2 | 44 |
| chr15:75,268,941 | 97 | 97 | 97 | 97 |

**What to do:** compare the bases when the walk file is built, where both are at hand, and have the
file say which skips have their copy nearby. That is a format change, so the owner decides it. A
test of this kind on jb2hubs' loci (2026-12-22) flagged 279 of 292 false haplotypes and 19 of 6,284
true ones.

**Not seen by this either:** a kept copy put on the wrong one of two, with nothing of its own beside
it, as FCGR's 41 haplotypes at chr1:161,510,086-161,591,409.

Scripts and rows: `ada:~/claude-scratch/one-recipe/e/same/` (`same.py`, `samehuman.py`, `*.out`), and
`lambda:~/claude-scratch/one-recipe/e/say/` (`moved3.mjs`, `m3/`).

## The human places

The 37 with the skipped sequence, and how much of it:

```
chr1:146,069,906-146,088,826 HG03470#2 100%
chr1:146,071,555-146,085,728 HG02514#1 100%
chr1:146,071,662-146,076,143 HG02583#1 100%
chr1:146,074,654-146,093,552 HG02132#1 100%
chr1:146,080,975-146,123,508 HG02040#1 100%
chr1:146,090,805-146,123,467 HG02071#2 100%
chr1:146,095,142-146,114,013 NA18983#1 100%
chr1:146,107,718-146,121,852 HG00323#2 100%
chr1:146,114,014-146,123,467 HG00558#2 100%
chr1:148,534,225-148,538,268 NA21309#1 96%
chr1:148,545,839-148,550,748 HG04199#2 100%
chr1:148,556,705-148,572,773 HG03017#2 100%
chr1:148,566,560-148,574,455 HG06807#1 100%
chr1:148,571,285-148,577,429 HG00658#1 100%
chr15:23,291,223-23,428,294 NA20805#2 88%
chr15:32,387,422-32,407,343 HG01975#2 91%
chr18:15,577,293-15,582,392 HG03831#2 100%
chr18:20,650,367-20,662,730 HG02984#2 82%
chr18:20,665,434-20,695,603 HG00597#2 100%
chr18:20,665,434-20,695,508 NA18952#1 100%
chr18:20,665,434-20,690,325 HG01940#2 100%
chr18:20,925,424-20,929,625 NA18620#1 100%
chr19:37,273,248-37,286,033 NA18608#1 100%
chr21:9,817,941-9,822,726 NA18944#1 82%
chr7:61,398,375-61,461,038 HG02074#2 100%
chr7:61,441,480-61,469,017 HG01960#2 100%
chr7:61,446,039-61,489,992 HG00639#2 100%
chr7:61,463,942-61,478,536 NA18960#2 100%
chr7:61,466,139-61,484,578 HG03688#1 100%
chr7:61,472,242-61,477,709 HG04184#2 100%
chrX:115,859,802-115,864,080 HG00344#1 100%
chrX:115,865,779-115,880,693 HG02300#1 100%
chrX:115,866,445-115,872,512 NA18944#2 99%
chrX:115,874,716-115,879,041 HG01081#1 100%
chrX:115,883,652-115,888,723 HG04199#2 100%
chrX:120,938,304-120,943,164 HG03688#2 100%
chrY:20,328,269-20,334,665 HG01109#1 62%
```

The 23 without:

```
chr10:133,766,868-133,770,783 HG01361#1 0%
chr13:111,697,286-111,782,664 HG02451#2 0%
chr18:20,662,731-20,668,341 HG02647#2 6%
chr18:20,672,945-20,683,332 NA18522#2 0%
chr18:20,684,702-20,695,603 HG03834#2 0%
chr2:87,409,726-87,423,192 HG01099#1 0%
chr2:87,409,726-87,429,569 HG00126#1 0%
chr2:87,409,726-87,415,803 HG00735#1 0%
chr2:87,415,590-87,423,192 NA19338#2 0%
chr2:87,425,157-87,429,569 HG02965#2 0%
chr21:9,812,180-9,820,544 HG02080#1 0%
chr21:9,813,389-9,822,865 HG02976#1 0%
chr21:9,823,533-9,830,492 HG02486#1 0%
chr21:9,831,341-9,836,176 NA19036#1 0%
chr3:90,786,228-90,817,046 HG01975#2 0%
chrY:20,146,509-20,173,080 HG02392#1 0%
chrY:20,203,065-20,303,244 HG02647#1 0%
chrY:20,203,088-20,257,946 HG00126#1 0%
chrY:20,261,367-20,295,114 HG01358#1 0%
chrY:20,279,671-20,295,114 NA18940#1 0%
chrY:20,315,385-20,325,760 HG04204#1 0%
chrY:20,325,760-20,334,440 NA20870#1 46%
chrY:20,328,269-20,337,573 HG02647#1 16%
```

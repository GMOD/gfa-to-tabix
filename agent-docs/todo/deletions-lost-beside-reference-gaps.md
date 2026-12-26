---
name: deletions-lost-beside-reference-gaps
description:
  24 deletions of 10 kb or more of known reference (human 15, mouse 8, fly 1) went from the coarse tiers in 6.8.4, since each also spans a gap of the reference and was drawn as wide as the gap is stated to be. Each could go back by coarse-tier-lists, at the known bases alone.
metadata:
  repo: gfa-to-tabix
---

# Deletions that went from the tiers with a gap in the reference

`fold --drop-n-skips` leaves out an allele over reference that is at least half N
([ADR 0024](../../docs/adr/0024-a-line-ends-at-a-run-of-n.md)). In these the assembly also lacks
10 kb or more of the reference's known bases, past what it has there itself, by the graph alone.
None has been held to its assembly.

A line in `scripts/coarse-tier-lists/` can bring one back. It has to end at the gap, not span it,
or it draws the gap as deleted again.

**Human, GRCh38**

| place | N in it | own sequence | known bases lacking past that | assembly the graph has it from |
|---|---|---|---|---|
| chr1:228,556,812-228,619,976 | 50,000 | 15 | 13,149 | HG00544#2#CM089383.1 |
| chr10:133,673,452-133,759,569 | 50,000 | 17 | 36,100 | HG01934#2#CM088885.1 |
| chr10:133,676,652-133,758,827 | 50,000 | 5,987 | 26,188 | NA21309#1#CM092113.1 |
| chr11:54,362,964-54,533,695 | 100,000 | 8,224 | 62,507 | HG00290#1#CM089985.1, HG02132#2#CM086912.1 |
| chr14:19,499,830-19,617,569 | 100,000 | 278 | 17,461 | HG00126#1#JBHIKU010000042.1 |
| chr16:33,392,093-33,491,341 | 50,000 | 20,429 | 28,819 | NA20805#1#CM091893.1, NA21106#1#JBHIJA010000013.1 |
| chr16:33,392,411-33,492,250 | 50,000 | 23,265 | 26,574 | HG01255#2#JBHDTC010000004.1 |
| chr18:20,851,513-20,931,044 | 50,000 | 16,725 | 12,806 | HG005#2#JAHEPN020000010.1, NA18940#2#JBKACL010000018.1 |
| chr22:18,659,561-18,725,024 | 50,000 | 4,200 | 11,263 | HG03654#2#JBHDTO010000052.1 |
| chr4:9,259,884-9,331,672 | 50,000 | 1 | 21,787 | NA18948#2#CM101587.1 |
| chr4:9,262,425-9,329,468 | 50,000 | 6 | 17,037 | HG02135#2#JBHIGN010000008.1 |
| chr7:61,520,358-61,609,157 | 50,000 | 13,740 | 25,059 | HG01358#2#CM089069.1 |
| chr8:85,644,552-85,742,403 | 50,000 | 20,184 | 27,667 | HG02148#1#JAHAMG020000016.1, NA18570#1#CM087661.1, NA18952#1#JBHIJS010000064.1 |
| chrX:114,252,706-114,349,349 | 50,000 | 2 | 46,641 | HG02583#2#CM089527.1 |
| chrX:115,725,465-115,849,167 | 100,000 | 11,680 | 12,022 | HG03704#1#JBHDRL010000011.1 |

**Mouse, mm39**

| place | N in it | own sequence | known bases lacking past that | assembly the graph has it from |
|---|---|---|---|---|
| chr17:35,653,603-35,747,672 | 50,000 | 139 | 43,930 | C57BL_6NJ#1#chr17 |
| chr17:35,653,603-35,747,672 | 50,000 | 7 | 44,062 | CAST_EiJ#1#chr17 |
| chr6:47,661,883-47,729,425 | 50,000 | 11 | 17,531 | AKR_J#1#chr6 |
| chr9:123,961,466-124,031,168 | 50,200 | 2,173 | 17,329 | AKR_J#1#chr9 |
| chrX:29,041,849-29,132,098 | 50,000 | 27,648 | 12,601 | JF1_MsJ#1#chrX |
| chrX:53,920,065-53,996,548 | 50,000 | 4,689 | 21,794 | CAST_EiJ_T2T#1#chrX |
| chrX:54,124,722-54,215,701 | 50,000 | 9,305 | 31,674 | CAST_EiJ_T2T#1#chrX |
| chrX:93,960,661-94,026,941 | 50,000 | 2 | 16,278 | FVB_NJ#1#chrX |

**Fly, dm6**

| place | N in it | own sequence | known bases lacking past that | assembly the graph has it from |
|---|---|---|---|---|
| chr3L:26,881,575-27,075,770 | 107,760 | 15,995 | 70,440 | BDSC_1282#1#chr3L, BDSC_156#1#chr3L, BDSC_2969#1#chr3L, QI2#1#chr3L |

**Sequence longer than the gap it fills**

At chr22:18,239,129-18,339,129 of GRCh38, 100,000 bp of N, HG03654#2#JBHDTO010000052.1 has 109,265 bp, which claims nothing
lost and still goes. `content` in src/fold.rs measures an allele between the outermost places it is linked to, here to
chr22:18,359,963 by another haplotype's link, and against those 121 kb it is shorter than a stretch mostly N. Measured by its own
ways back, as `route_size` does, it would stay

**An insertion that goes with the allele that shares its link**

Fly's tier lacks 10,088 bp of B6 at chr2L:21,455,172, beside a gap in B6's own assembly. They share their first link with 80 kb
of B6 that would make a way over that gap. The fold cuts the link, and both go, though without the 80 kb the 10 kb would
make no such way. `keep_no_way_across_a_gap` gives a cut link back once its way is gone, but not what needed it

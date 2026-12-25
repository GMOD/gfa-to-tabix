---
name: bubbles-left-out-where-every-allele-has-a-gap
description: >-
  Fixed in gfa-to-tabix 6.8.2, which keeps the row of a bubble whose every other allele has a gap; 6.8.0 left it out, up to 2.4 Mb in dog. Left are switching the pages to the new files and releasing the label that says a length is not known.
metadata:
  repo: gfa-to-tabix, bandage-core, jb2hubs
---

# The variability track is blank where every allele has a gap

6.8.0's `bubbles` left out an allele with a run of 10 N or more, and with it the row of a
bubble with no other. The hosted `.gapmarks.` bubble files are its, counted 2026-12-25
against those of 6.6.1:

| graph | rows gone | of 10 kb and over | bp in all | the largest |
|---|---|---|---|---|
| dog | 718 | 12 | 5,797,873 | chr11:8,560,078-10,955,747, 2.4 Mb |
| Arabidopsis | 9 | 5 | 3,927,023 | Chr3:13,556,935-15,487,400, 1.9 Mb |
| fly | 16 | 5 | 831,529 | chr3R:2,754,384-3,185,975, 432 kb |
| rice | 3 | 0 | 3 | 1 bp |

6.8.2 writes the row, with `shortest` and `longest` of the alleles whose length is known, and
the number of the others in column 9.

**Left:**

- **Point the four pages at the new files**
- **Release bandage-core branch `bubble-unknown-lengths`,** and the plugin with it. Most of these
  rows are at an insertion of unknown length after one reference base, and the released label says
  `1 bp` there, as it does at a SNP. The branch's says `1 bp or unknown length`

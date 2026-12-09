---
name: jb2hubs-equal-size-pairs
description: Plan, measured on 9 December, for the deletion with an insertion of the same size beside it that jb2hubs writes as two changes (GSTM1 82 haplotypes, C4 95): write it as one change, "18 kb replaced by 18 kb", where one haplotype's deletion and insertion are written alike and the insertion starts less than the deletion's length from it; claim nothing about sequence, which the hosted walk file cannot show. Needs a neutral mark, so the owner sees pictures first.
metadata:
  repo: jb2hubs
---

# One change for a deletion and a like-sized insertion beside it

- Provable at view time: lengths and places only. The hosted file has no
  bases, and an inserted stretch never holds a GRCh38 node
- Measured with bases from the raw VCF (minimap2 against GRCh38): GSTM1's 82
  carry the left-out 18.4 kb itself 20 bp on (99.6-99.8%); C4's 95 are a
  rotation by one 32.7 kb module (99.6-99.9%); chr1:146.95 Mb's 2,605 bp
  replaced by 2,611 is the same stretch on other nodes (98.8-99.8%); FCGR's
  small pair is not the same sequence, and the old rule (within 10%, under
  twice the size) would have joined it
- Rule: written alike, under the deletion's length apart. 177 haplotype
  readings and 2 rows in 26 windows (GSTM1, C4). Cheaper form: under 50 bp
  apart, which the page already joins (GSTM1 only)
- Rows then: GSTM1 "18 kb deletion" 305, "18 kb replaced by 18 kb" 82; C4
  "33 kb replaced by 33 kb" 95
- Card: cut the hand-written "of a copy" entry; the pair haplotypes leave
  "the deletion" count by the existing rule
- Checker from the raw VCF's genotypes at the two records, on exact members;
  plants: one member swapped for an insertion-alone haplotype (HG01346#1),
  and a build pairing by the old rule red on FCGR's row of 36
- Unsure: whether "replaced by" reads right for C4's pair 12 kb apart
- Evidence and scripts: `~/src/walks8-evidence/pairs-plan-20261209/`,
  `ada:~/work/pairs-plan/`

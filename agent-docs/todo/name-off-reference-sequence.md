---
name: name-off-reference-sequence
description: Every graph picture answers where and how long a stretch off the reference is, never what it is. Collapsed sites make it sharper, since 216 kb becomes one thin line with a number. No train holds this work.
metadata:
  repo: bandage-core, jbrowse-plugin-graphgenomeviewer
---

# Say what a stretch off the reference is

- At chr7:102,489,801 the 206–216 kb band carried by 138 haplotypes is the whole question at a segdup locus, and nothing says whether it is a copy of a nearby gene, a repeat, or sequence of its own.
- The direction review of 29 November ranked this first among what the plan lacks. The ruling it rests on dates from 12 November: a geneticist must be able to say what an off-reference stretch is (copies of what, gene, repeat class, carriers).
- A wrong name is worse than none, so a name needs a trust rule and a check that fails when it is wrong.
- Candidate sources: HPRC release 2 per-assembly annotation on UCSC GenArk as range-readable bigBed (hub `contrib/hprc2annot/`, `bbi/rmsk.bb`), joined through the walk file's `hapOffset` and `hapBp`; or which GRCh38 interval the sequence aligns to.
- The first step asserts little: a hover line or colour chip naming the matched interval, gene or repeat class.

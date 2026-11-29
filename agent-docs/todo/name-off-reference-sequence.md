---
name: name-off-reference-sequence
description: Every graph picture answers where and how long a stretch off the reference is, never what it is. Collapsed sites make it sharper, since 216 kb becomes one thin line with a number. Ranked the largest gap by two direction reviews on 29 November; it comes after train one and the held layout, ahead of train two.
metadata:
  repo: bandage-core, jbrowse-plugin-graphgenomeviewer
---

# Say what a stretch off the reference is

- At chr7:102,489,801 the 206–216 kb band carried by 138 haplotypes is the whole question at a segdup locus, and nothing says whether it is a copy of a nearby gene, a repeat, or sequence of its own.
- The direction review of 29 November ranked this first among what the plan lacks. The ruling it rests on dates from 12 November: a geneticist must be able to say what an off-reference stretch is (copies of what, gene, repeat class, carriers).
- A wrong name is worse than none, so a name needs a trust rule and a check that fails when it is wrong.
- Candidate sources: HPRC release 2 per-assembly annotation on UCSC GenArk as range-readable bigBed (hub `contrib/hprc2annot/`, `bbi/rmsk.bb`), joined through the walk file's `hapOffset` and `hapBp`; or which GRCh38 interval the sequence aligns to.
- The first step asserts little: a hover line or colour chip naming the matched interval, gene or repeat class.
- Every tool in the field that people reach for names this sequence: the HPRC paper's Bandage figures colour nodes by gene, the amylase papers draw gene arrows, and VRPG, PangyPlot and UCSC show annotation tracks. Showing HPRC's own per-assembly annotation, with its source and the haplotype it comes from, is not a claim made by the viewer. Try it first at chr7 and KIR, whose 28–48 kb inserts are likely the genes GRCh38 lacks.
- **Literature, 29 November (`walks8-evidence/sessions-20261129/literature/review.md`):**
  - Paralog names are unreliable in segmental duplications. pangene shows a CYP2D7-only haplotype labelled CYP2D6, and LiftOn reports 158 genes unmapped and 86 with spurious copies, owing to copy number.
  - So label at the level the evidence supports: "copy of GRCh38 chrN:a-b" (the `odgi untangle` idea, no gene call), the gene family, or the RepeatMasker class.
  - Suppress a paralog name where the lifted gene is multi-copy or the stretch overlaps a segdup.
  - No published viewer labels off-reference sequence from per-assembly annotation.

---
name: jb2hubs-allele-frequencies-vs-callsets
description: Taken 9 December 2026: the eight cited alleles on jb2hubs' HPRC pangenome page held against gnomAD-SV (v4 and v2.1, weighted to HPRC release 2's ancestry mix) and the field's reference values. All eight fall inside the expected range; CFHR3-CFHR1 sits high against gnomAD and −α3.7 at the low edge. gnomAD cannot measure Hp1 and undercalls CYP2D6*5 in v4; All of Us SV frequencies are not public.
---

# The page's allele counts against outside callsets

Page counts are haplotypes of 461-462 on jb2hubs branch rows-as-written.
gnomAD figures are weighted to HPRC release 2 (AFR 30%, EAS 22%, AMR 19%,
SAS 16%, EUR 13%, tallied from `hprc_release2_sample_metadata.csv`), since
gnomAD's overall frequency is mostly European. HPRC's AFR samples are largely
unadmixed West African, gnomAD's `afr` largely African-American.

| Allele | Page | gnomAD, weighted | Expected for the panel | Reading |
|---|---|---|---|---|
| GSTM1 deletion alone | 305, 66.0% | 62.0% (v4 `DEL_chr1_7ab3bc7b`) | 57.9-65.8% | top edge |
| GSTT1 gene absent | 247, 53.6% (the gene is in 214) | 50.7% (v2.1 `DEL_22_181682`; no v4 call) | 46.6-58.9% | inside |
| CFHR3-CFHR1 deletion | 138, 29.9% | 22.5% (v4 `DEL_chr1_04532a11`) | 18.5-31.5% | inside, 7 points over gnomAD |
| RHD deletion | 86, 18.6% | 19.8% (v4 `DEL_chr1_759a6e5b`) | 13.7-20.6% | inside |
| CYP2D6*5 | 21, 4.5% | 4.0% (v2.1 copy numbers; v4 undercalls at 0.6%) | 4.0-4.5% | inside |
| Hp1 | 189, 40.9% | not measurable | 35.8-49.0% | inside |
| −α3.7 | 30, 6.5% | 7.2% (v4 `DEL_chr16_e447ef44`) | 6.1-13.4% | bottom edge |
| UGT2B17 deletion | 229, 49.6% | 47.4% (v4 `DEL_chr4_e841862e`) | 46.4-50.2% | inside |

- GRCh38's primary assembly has no GSTT1 (NCBI places it on alt scaffold
  NT_187633.1), which is why the page shows the gene as an insertion; the
  absent share is one minus the carriers and depends on every other haplotype
  being called there
- CFHR3-CFHR1: MLPA studies put West Africans at 40-55% where gnomAD's `afr`
  reads 36%; the page's number fits the former. gnomAD splits the locus into
  several overlapping calls
- −α3.7: a depth caller cannot tell −α3.7 from −α4.2; check whether the page
  counts −α4.2 and α0 chromosomes apart
- RHD: a deletion count is not a D-negative count in African samples
  (RHD*psi is the gene present)
- Hp: HPdel, a whole-gene deletion at 1-4% in East Asia, is a third allele
- Literature values are mostly null-phenotype frequencies of people; allele
  frequency is their square root
- All of Us: no SV frequency reachable without login. gnomAD v4's exome CNV
  set leaves out common polymorphic CNVs
- HPRC release 2 lists 232 individuals; the page counts 462 haplotypes

---
name: jb2hubs-sv-callset-own-merge-rules
description: The HPRC structural-variant track the pangenome page and its JBrowse launches read is HPRC's vcfwave VCF merged by jb2hubs' own rules (alleles within 5% in size and 50 bp, snarl anchors within the event's size), published under HPRC's name; host vcfwave's output unmerged or merge with truvari at stated parameters.
metadata:
  repo: jb2hubs
---

# The hosted HPRC SV callset is merged by rules of our own

- `website/pangenome-config/buildHprcSvCallset.sh` builds
  `hprc-v2.1-mc-grch38.sv.v4.vcf.gz` from the release's `wave.vcf.gz`:
  one allele per record, then `collapseSiteAlleles.py` (alleles at one POS and
  REF length, one SV type, sizes within 5%, deletions' leftovers within
  50 bp; `PCTSIZE = 0.95`, `RESIDUAL_BP = 50`) and `mergeSnarlEvents.py`
  (one snarl's records of one type and size starting within the event's size
  of each other). 696,361 records where the split file had 1,460,052
- The track is named "HPRC2 pangenome structural variants (464 haplotypes)"
  in `hprc-grch38.json`, with no word that records were merged
- It is a third rule for "the same change", beside the walk page's rows
  (written alike to two figures, within 500 bp) and @gmod/gfa-tabix's forms.
  `checkSiteAlleles.py` and `checkSnarlEvents.py` audit each merge against
  the rule itself, not against an outside callset
- Established merges test more than size: truvari collapse takes distance,
  size ratio and sequence similarity together; vcfwave and vg deconstruct
  merge nothing
- To do, one of: host the split wave VCF unmerged (the FLNA/EMD inversion is
  then 64 records of one or two carriers); or run `truvari collapse` with its
  parameters stated in the track's description; either way the description
  says what was done to HPRC's file

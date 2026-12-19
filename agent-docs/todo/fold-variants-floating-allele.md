---
name: fold-variants-floating-allele
description: foldVariants leaves a kept allele apart from the reference where every way back from its ends runs into the allele itself (chr4:45.5-50.5 Mb on the hosted HPRC coarse tier); the fix is being built in core and gfa-to-tabix's fold, and the hosted tiers would change only on a rebuild.
metadata:
  repo: bandage-core, gfa-to-tabix
---

# A folded allele floats free of the reference at chr4:45.5 Mb

Found 12-19 checking core `coarse-cut-2` (9108c3e0) over the hosted
fold10000 tier. Cause proven on the cut (`ada:~/claude-scratch/opus-float-1219/`):

- **Seen:** chr4:45,465,309-50,465,309 keeps the 32,562 bp allele
  s202316…s202380 with s195842-s195844 and no reference node. Released was
  not right there either: it drew s201685 (79,974 bp), which lands only at
  chr4:44.97 Mb, left of the window
- **Cause:** both ends lead only into s195842-s195844, whose way back runs
  into the allele, and a kept node counts as joined. The allele's real exit
  is s208850 (3,257 bp, into s202380's start), reaching the reference
  s175295 at 49,096,257; s210772 is not a way out
- **Fix being built:** after the end walks, a kept piece holding no
  reference keeps the way back from its nearest unkept neighbour
  (`strandedExits`), in core and in gfa-to-tabix's fold, with a parity
  golden that fails when only one side is fixed. Over 1,180 windows only
  chr4 changes
- **Left after it:** rebuilding the hosted HPRC tiers with the port changes
  fold10000 (90 rows out, 122 in) and the 30 kb tier, and files four
  alleles on GRCh38 at chr1:2.65, chr2:87.43, chr5:0.74 and chr16:15.36 Mb:
  a hosted-file change for the owner. Separately, 71 pieces with no
  reference remain in the whole-graph fold, 52 of them a dropped link
  between two segments of one sequence, since that fold lacks the cut's
  bridges rule; they are filed off GRCh38 and not drawn

---
name: fold-variants-floating-allele
description: foldVariants leaves a 32 kb allele apart from the reference at chr4:45.5-50.5 Mb on the hosted HPRC coarse tier, since its way back from the allele's ends loops through a short run into the allele itself; core and gfa-to-tabix share the fold.
metadata:
  repo: bandage-core, gfa-to-tabix
---

# A folded allele floats free of the reference at chr4:45.5 Mb

Found 12-19 checking core `coarse-cut-2` (9108c3e0) over 1,180 windows of
the hosted fold10000 tier (`ada:~/work/coarse-cut-2-1219/`).

- **Seen:** chr4:45,465,309-50,465,309 folds into two pieces: the
  reference, and a 32,562 bp allele (s202316…s202380) with s195842-s195844
  and no reference node. Released core (`cut` true) drew it joined: there
  `leavesCut` kept what led on; with the anchored cut's `wholeBubbles` it
  folds away
- **Cause:** both ends of the allele lead only into the 161 bp run
  s195842-s195844, which has no other link in the cut. `foldVariants`'
  way back to the reference from the allele's ends (`nearestOutside`,
  `distancesFromBackbone`) goes through that run and back into the allele,
  never reaching the reference, and ignores the allele's interior link to
  s210772, which does lead on
- **Wanted:** the way back searches from every node of a kept allele, not
  only its ends, so a kept allele always reaches the reference. Port to
  gfa-to-tabix's fold together (`foldParity.test.ts` holds them equal)
- Also split, on released too: chr15:28.4-88.4 Mb, two reference pieces

---
name: straight-turns-loses-true-changes
description: >-
  Branch straight-turns (ADR 0025 on it) takes false deletions out of a tier and also some true deletions and inversions. Not to be merged until the faults below are mended and fly's tier passes check-tier-losses.py.
metadata:
  repo: gfa-to-tabix
---

# straight-turns drops changes that haplotypes carry

Reviewed 2026-12-29 at b7699690, merged onto 39ccb8e4. The unit tests and the planted faults pass.
On 9,000 small random graphs it took out 1,485 false deletions that main draws, lost 7 true ones that main keeps,
and drew 281 that no one haplotype carries. How often any of this happens in a real graph is not known.

Each case is `build --reference ref --tier 10000`:

1. **A true deletion goes when another haplotype has a gap near it.** Reproduced twice. Segments 1, 4, 6 of 20, 40 and
   20 kb, 100 of 30 bp, 102 of 10 bp, 99 of 100 N; ref `>1>4>6`, h1 `>1>102>99`, h4 `>1<100<102>6`. h4's 40 kb
   deletion is in main's tier and not in the branch's. `content` in src/fold.rs leaves out the link beside the
   gap, and src/fold_routes.rs looks for other ways only at size 0. check-tier-source.py passes the tier,
   check-tier-losses.py fails it
2. **The same with no gap.** Segment 3 of 40 kb; ref `>1>3>5`, walks `>3>102`, `>100>103`, `>1<103<3>106>102` and
   `>1>100>102>5`. The last one's deletion goes. Main keeps it through an allele beside it, so this may be
   [fold-loses-changes-that-end-in-a-kept-allele](fold-loses-changes-that-end-in-a-kept-allele.md)
3. **Every inversion goes when the reference's is the only path.** Reproduced twice. Reference `>1>2>3` of 50 kb each, with links
   `1+ 2-` and `2- 3+` that no path takes. src/fold_turns.rs goes by the walks as soon as there is one path
4. **Half a turn is drawn** at a 30 kb inverted tandem copy, `>1>2<2>3`: a lone `1+ 1-`
5. **Slow at a node with many links:** 4,000 on each side take 12 s, where main takes 0.2 s

**Before it can land:** 1 and 3 mended, 2, 4 and 5 mended or accepted by the owner, a fuzz with gaps that judges by the walks, the rows in
docs/output-changes.tsv at the release it will be, and fly: fold
`https://jbrowse.org/demos/fly_pangenome/fly-dm6-mc3.gfa.gz` (473 MB) and hold the tier to its walk file with
check-tier-losses.py. No loss but the known one at chr2L:21.44 Mb passes.

**It still matters:** every site config has a track that always draws the tier, and `build` writes no events file, so its
users see the tier whenever they zoom out.

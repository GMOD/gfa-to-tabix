---
name: jb2hubs-same-length-replacement-mark
description: On jb2hubs' pangenome page a row named "2.61 kb replaced by 2.61 kb" draws the "longer sequence here" mark for a net of a few bp, and a merged row whose members gain and lose draws its commonest member's look; a 9 December user-view review proposes one plain mark wherever a replacement's two written lengths are equal, keyed "different sequence, same length to the precision shown". It is a new mark, so the owner sees it before it ships.
metadata:
  repo: jb2hubs
---

# A mark for replacements written with equal lengths

- chr1:146,949,995-146,999,994: "2.61 kb replaced by 2.61 kb", 59 haplotypes,
  drawn lilac and keyed "longer sequence here"
- Rows merge by written name (jb2hubs branch truth-fixes-now), so one row can
  hold 2,607 bp replaced by 2,610 and by 2,606; a half-and-half mark for it
  was built and cut: at a glance it read as two neighbouring changes
- A replacement of net exactly 0 draws as "shorter sequence here"
- Proposal: a neutral bar where the two written lengths are equal; a mixed
  row can only arise there (inferred from `mergeWritten`, ranged names
  unchecked)
- Staged picture of the cut mark: session scratchpad
  `truth-fixes-now/mixed-mark-staged.png`, also on the 9 December results page
- 9 December, bases checked: chr1:146.95 Mb's replacing alleles align to the
  replaced stretch at 98.8-99.8%, so the proposed key "different sequence,
  same length" is false there; a key that claims only size is in
  `jb2hubs-equal-size-pairs.md` ("replaced by about as much sequence")

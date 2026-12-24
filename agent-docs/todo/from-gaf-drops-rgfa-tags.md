---
name: from-gaf-drops-rgfa-tags
description:
  from-gaf writes segments without the rGFA's SN, SO and SR tags, so a tier folded from its GFA lays alleles out in another order and loses changes the rGFA's tier has, 1,179 in tomato.
metadata:
  repo: gfa-to-tabix
---

# from-gaf drops the rGFA's tags

`from-gaf` writes each S line with `LN:i:` alone. `fold` then has no `SO` to order a
bubble's routes by, and which one it keeps changes. In tomato, 1,179 changes of 10 kb
and over that the rGFA's tier holds are not in the tier folded from from-gaf's GFA.
With the tags put back by hand 18 are lost, and the tier lacks 1,500 of the walk
file's changes, not 2,061 (counted 12-24).

First move: write the tags on, on a cut segment's parts with `SO` moved on by the part's
offset, and rebuild one species. It matters once a tier is folded from this GFA, which
none is yet (`from-gaf-adds-changes-that-are-not-there.md`). `--walks` reads a reference from W lines and `fold`
from `SN`/`SR` where a GFA has both, so check that `--reference` still means the same.

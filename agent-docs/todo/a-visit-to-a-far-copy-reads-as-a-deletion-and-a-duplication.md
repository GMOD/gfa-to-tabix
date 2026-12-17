---
name: a-visit-to-a-far-copy-reads-as-a-deletion-and-a-duplication
description: walkDepartures reads a walk that visits a distant copy and returns as a deletion and a tandem duplication of everything between, and calledOver gives no call over it; measured on the mouse walk file, HPRC unchecked, not started.
metadata:
  repo: graph-walks
---

# A visit to a far copy reads as a deletion and a duplication

A contig whose short stretch aligns to a copy far off on the same chromosome
walks there and back. `walkDepartures` reads the way out as a step back, a
tandem copy of all it steps back over, and the way back as a deletion of the
same stretch, so `calledOver` is false across it.

**Example, the hosted `mouse-mm39-minigraph.mm39.walks.gz` of 2026-12-17**
(gfa-tabix 14.1.0): a cut of chr4:79,750,000-81,250,000 gives AKR_J a
deletion of chr4:34,505,821-146,470,435 and a duplication of 110,989,627 bp.
Its walk leaves at 145,494,122, follows 1.3 kb at 34,504,495-34,505,821 and
rejoins at 146,470,435.

**How often**, in the structural-variant VCF that `export_sv_genotypes.mjs` of
the BXD demo writes with these functions, over 18 strains:

| Walk file | Sites with a duplication over 2 Mb | No calls |
|---|---|---|
| 2026-12-05, gfa-to-tabix 5.2.0 | 84 | 9.7% |
| 2026-12-17, 6.1.0, whose walks are more complete | 97 | 16.4% |

The BXD demo still serves the VCF of the older file for this reason.
`from-gaf` 6.2.0 leaves out the alignments astray by its own rule
(`docs/subcommands.md`), which brought the mouse build to 77 sites and 13.5%:
the rest are visits longer than a tenth of the alignments beside them, or in a
run of several.

- Check how often HPRC's walks do this: jb2hubs' page calls these functions.
- Read the visit as sequence of the walk's own where it leaves, with the
  copy's place kept in `passedTwice`.
- Then write the BXD demo's VCF again.

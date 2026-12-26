# ADR 0025: A tier has the turns of inversions, each as one link

- **Status:** proposed, 2026-12-25
- **Decides:** `fold --straight-turns`, which `build` and the hosted tiers use. A turn is where a
  haplotype goes over from reading the reference one way to the other, and joins two ends of
  reference segments, or two starts
  - **a tier has a turn only of an inversion.** Two turns make one where a walk takes both and reads
    what lies between them backwards. It leaves the reference at x, lands at y, reads back to
    x', and lands at y', and `--below` or more is in both x to y' and x' to y. A turn pairs with
    the nearest before it. Where a walk goes on within `--below` of where it left, it read a
    copy, and the two turns are none
  - **where an assembly breaks off between the two, or the graph has no walks, their places say it:** an
    end-to-end turn at p and q and a start-to-start one at r and s, with p <= r < q <= s. In a graph with
    walks both have to be of one haplotype
  - **an inversion that leaves out a gap beside it is none.** Where its two turns are `--below` or more apart at one
    end, a track draws what lies there as deleted, and at least half of it is N
  - **each is a link** between its two places, whatever sequence is on the way. Of those with both
    places within `--below` of each other's one stays, the graph's own first
  - **an allele at a turn replaces no reference.** It counts for its own length
  - **a way round a turn with less sequence than lies between its places says nothing,** as one across a gap
    with less sequence than the gap says nothing (ADR 0024). A track would draw either as reference lost.
    The fold takes a link out of it, but only one that no true change of `--below` or more runs through,
    by the ways it searches: the shortest, and the one that changes sequence the fewest times. Where each of
    its links is on such a change, the way stays. What hangs by one end after a cut goes
  - **an allele that hangs from two ends or two starts of the reference is kept for a change through it, or for
    none.** The distance between its places is no size of it. Where its nearest ways back make no change of
    `--below`, the fold looks at its other ways
- **The fold without the option** stays bandage-core's, byte for byte

## Context

- The fold sized an allele by the reference between its two feet, which is right for a skip. The
  haplotype of a turn still has that reference. So 20 bp at an inversion's end stood in for
  1 Mb, and a track drew a loop over it with no label: 251 of them in the tiers live on 2026-12-25
  for rice, dog, Arabidopsis and fly
- **A turn alone is worse than none.** Written as a link without its partner, one at dog
  chr2:16.19-16.98 Mb was paired by the track with a small turn beside it, and drawn as an inversion with 700 kb deleted
- **The places alone can mislead.** Two turns of an inverted copy that replaces other sequence have the same
  order, and fly's In(3R)Payne, whose ends are repeats read both ways, breaks it. A walk tells each. Of the 557
  turns of 10 kb or more that order alone makes an inversion's in dog, rice, Arabidopsis and fly, 10
  are none by the walks, and it misses 15
- **Half an inversion can be a real one.** Rice chr6's of 5.24 Mb is in 11 assemblies, none of which
  reads through it. Three have both its ends, on two contigs

- **What it costs in human's tier: 9 stretches of 10 kb or more, 392 kb.** Each leads from two ends of the
  reference to each other, or from two starts, and is shorter than what lies between, so it was
  drawn as that much lost. Zoomed in, the graph still has them

  | where on GRCh38 | bp | of |
  | --- | --- | --- |
  | chr5:69.85-70.12 Mb | 82,594 | HG02602 |
  | chr7:144.24-144.30 Mb | 36,749 | HG00235 |
  | chrX:155.40-155.45 Mb | 26,817 | HG00438 |
  | chr22:18.2-18.8 Mb, repeats | 78,951 | HG01175 |
  | | 76,571 and 20,624 | NA19776 |
  | | 35,467 | HG03453 |
  | | 22,357 | HG03139 |
  | | 11,565 | HG03470 |

  84 kb of HG03654 go with them, at chr22:18.24-18.36 Mb, for no turn. It has 109 kb where the reference has 100 kb of
  N. The fold measures it to the furthest place it is linked to, 21 kb on, by another haplotype's link, and against that it is
  shorter than a stretch mostly N, which says nothing (ADR 0024)

## What remains

- **A graph with no walks goes by the order of the places,** which is wrong for about 2 turns in 100. Human, mouse, cattle and
  tomato have such graphs
- **Fly's tier lacks 10,088 bp of B6 at chr2L:21,455,172,** beside a gap in B6's own assembly. It goes with 80 kb whose
  link it shares (agent-docs/todo/deletions-lost-beside-reference-gaps.md)
- **A page draws fewer small deletions inside an inversion that has both its turns.** It folds what is under its own threshold,
  60 kb where 6 Mb are in view. Rice chr6's of 5.24 Mb had 13 deletions of 10 to 21 kb drawn in it at that width while the tier
  had one of its turns, and none with both. The tier has them all, and at 2 Mb they are drawn

## Alternatives rejected
<!-- record -->

- **A tolerance between the two turns' places.** Arabidopsis Chr4's 1.17 Mb inversion has a turn
  162 kb from its partner's
- **Cutting an allele from the inner place before the fold,** at the last link that walks take on turns alone.
  It took 130 more lines and left 12 loops that passed more reference than they held in human, fly
  and Arabidopsis, where the way round is of several haplotypes
- **Leaving an allele to hang from the outer place.** 71 more ends hung free in Arabidopsis and 42 in human, and a
  segment that hangs by one end pulls a loop into a tangle
- **Pairing a turn with the last one open and no other.** Two that make nothing between it and its partner then part
  them, as at the 344 kb inversion of five rices on chr10

# ADR 0024: A line ends at a run of N inside it

- **Status:** accepted, 2026-12-25; amended the same day for `bubbles`, and for `fold` in 6.8.4, below
- **Decides:**
  - `--walks --gaps` ends a line at each segment where the contig has a listed run
    of N and the graph has N too, or no bases. The segment is in no line, and the
    departure across it counts its bases in `missingBp` and its N in `nBp:i:`. The
    reference's own lines stay whole in its file, since they place every other's
  - `fold --drop-n-skips` leaves such a segment and its links out of a tier. A tier is
    folded without the walks, so there a gap is a run of 10 N or more along one
    sequence, in however many segments. A segment of the reference stays, and a link at
    a base of it in a gap goes, but for the reference's own
  - from 6.8.4 `fold --drop-n-skips` also leaves out a way through alleles that skips more
    reference than it has sequence, where at least half of that reference is gaps, or where
    the paths that take one of its links all have a gap there. N adds nothing to the size
    of a skip. 6.8.0 to 6.8.3 did this for links alone. Where alleles that stay make such a
    way, the link of it that the fewest of them need goes, those that needed it come back to
    the reference another way, and one with no other goes
  - `events` writes no row for a departure with `nBp:i:`
  - `bubbles` leaves an allele with a run of 10 N or more out of a bubble's shortest and longest
    alleles, and counts it in column 9. A bubble with no other allele but the reference's gives
    way to the bubbles inside it, and keeps its row where there are none
  - `gaps` lists the runs of a graph's own paths, and `build` marks them
  - no row or tag of a walk file changes. A reader of
    [ADR 0023](0023-a-departure-counts-its-n.md)'s tags needs nothing new
- **Rejects:** ending a line at every listed run; sparing the runs on the reference;
  a tag on the `route` row; finding N in the segments' letters, with no list

## Context

- **Minigraph-Cactus keeps a run of N inside a contig's walk,** as a segment of
  its own or part of one. ADR 0023 marks a run between two lines of a contig, so
  it marked none of these
- **So the reference across one is drawn as deleted,** as mouse's was:

| graph | gaps drawn over 10 kb of reference or more, where that is not itself half N | of those, with own sequence under a tenth of it | the largest |
|---|---|---|---|
| dog | 458 | 262 | 3.7 Mb, Wolf_GW#2 chr2:55,614,131-59,313,320 |
| HPRC v2.1 | 169, in 124 haplotypes | 49 | 3.6 Mb, NA18879#1 chr16:30,311,847-33,912,805 |
| fly | 136 | 41 | 252 kb, BS1_A3#1 chr3R:2,806,373-3,058,177 |
| Arabidopsis | 33 | 9 | 1.2 Mb, Areeiro-1#1 Chr1:14,123,903-15,288,809 |
| rice | 9 | 2 | 70 kb, CW06#1 chr11:26,295,998-26,366,087 |
| cattle | 0 | 0 | |

- **Where the graph has N, the path has N.** A walk of these graphs spells its contig,
  so a segment's N under a listed run is the gap itself. A walk that `from-gaf` makes
  from an alignment can step a segment with bases of its own while its contig has N:
  it states no change there, and goes on

- **What it takes away is changes, not only bases.** 196 of dog's 458, 120 of HPRC's
  169 and 95 of fly's 136 have own sequence of a tenth of the reference they replace or
  more. The haplotype may well differ there, but with a gap in the middle its length is
  not known, and neither is which side of the gap the reference is missing on

## What was measured

- **The rule is the one in the GFA.** Scripts that share no code with the writer end the
  lines in the GFA instead, and from that 6.7.0 writes the same bytes as this writer does
  from the graph as it is, but for the count of lines left out: on fly's and
  Arabidopsis's graphs
  ([cut_lines.py](../walks-container/checks/gap-lines/cut_lines.py)), and for one to three
  references of 12,000 random ones
  ([fuzz.py](../walks-container/checks/gap-lines/fuzz.py)). Without a list this writer
  and 6.7.0 write the same bytes
- **Little is left out.** Minigraph-Cactus segments are 1,024 bp at most, so a gap takes
  one or two with it, up to 1,948 bp in fly. In all that is 949 kb in dog's 25
  assemblies, 280 kb in HPRC's 462, 148 kb in fly's 29, 28 kb in Arabidopsis's 26 and
  18 kb in rice's 47
- **A minigraph graph loses next to nothing.** None of the eight behind the hosted tiers
  has a segment off the reference with a gap, and one, fly's, has 3 links at a reference
  base in one
- **pggb is not measured.** Its segments have no greatest length, so a segment left out
  can hold more than its N
- **Mouse loses 17 segments,** 278 bp apart from their N. They are insertions of 3 to
  49 bp beside a gap, which `from-gaf` leaves in, as it looks only at those of 50 and
  over. A walk it makes is within 1 kb of where its contig is, and not on it, so some may
  hold no N

- **A bubble that only gaps make says nothing of what varies in it.** 746 bubbles of four
  graphs have no allele but the reference's and ones with a gap. 6.8.0 wrote none of them, and dog's
  chr11:8,560,078-10,955,747 read as 2.4 Mb where nothing varies. 6.8.2 wrote them whole, and it
  read as the most variable stretch in sight, one bubble of 79,365 segments. 24 have bubbles
  inside, which are written in their place, among them every one of 10 kb or more. The other 722
  are most often insertions of unknown length after one reference base, 606 of dog's:

| graph | such bubbles | kept | replaced | by |
|---|---|---|---|---|
| dog | 718 | 704 | 14 | 66,896 |
| Arabidopsis | 9 | 4 | 5 | 65,431 |
| fly | 16 | 11 | 5 | 5,477 |
| rice | 3 | 3 | 0 | 0 |

  In all four VCFs each nested record lies in the span of its parent, comes after it, and overlaps no
  sibling, 8,526,227 records in all

- **What 6.8.4 takes out of the tiers.** Alleles and routes drawn as a deletion of 10 kb or
  more, over reference at least half N: 57 in human, 20 in mouse, 3 in fly and 1 in
  Arabidopsis, and 9 in dog and 1 in Arabidopsis that only a path with a gap there takes.
  None is left. What goes with them:
  - deletions of known reference, 10 kb or more past what the haplotype has there: 15 in
    human, 8 in mouse, 1 in fly. The gap's own length was drawn as deleted with each
  - sequence that fills a gap of the reference and is shorter than the gap is stated to be:
    in all 1.7 Mb in human, 0.6 in mouse, 0.2 in fly, 0.1 in dog, 0.04 in Arabidopsis
- **Why the fold starts again without a link it cut.** Cutting alone left 18 ends in human and 2 in
  mouse that hung free, where no end had, and one pulled chr17:26.8 Mb into a tangle. Taking any link
  and starting again leaves none, but 85 alleles of 10 kb or more go in human, 3.6 Mb. Taking the one
  the fewest need, 10 go, 0.2 Mb, and 23 come back, 0.4 Mb. The ends that still hang free, 8 in fly,
  are each at a gap in their own assembly
- **What remains: reference that is partly N.** 63 deletions of 10 kb or more are 10 to 50% N,
  40 in human, 21 in mouse and 2 in fly. Each is drawn as wide as the gap's stated length makes
  it, most often the 50 kb given to a gap of unknown size, and so are the few with less N. In rice,
  cattle, dog, tomato and Arabidopsis none is over 10% N. Leaving out every deletion with a gap
  in it would take 426 of dog's 1,598, over gaps of 100 bases

## Alternatives rejected
<!-- record -->

- **Ending a line at every listed run.** In mouse it would take 0.59 Mb of reference
  that aligns, in 133 segments, out of the walks
- **Sparing the runs on the reference.** An aligner can lay a haplotype's N on the
  reference's own. In fly 6 such paths go on to a jump of 10 kb or more, the largest
  165 kb, and that would have stayed a deletion
- **A tag on the `route` row.** It keeps the segment, for a change to the format
  and to every reader
- **Finding N in the letters, with no list.** An S line can state `*`, as those of
  `from-gaf`'s insertions do, and the runs between lines need the list anyway

## Consequences
<!-- record -->

- **The file no longer holds every step of its GFA.** A check that compares the two
  has to end the lines first, as `cut_lines.py` does
- **The GFA, its VCF and its bubbles still hold the alleles.** A bubble across a gap
  gives the gap's length as its shortest allele. So a VCF made from the graph confirms
  nothing here: HPRC's has NA18879's 3.6 Mb, and the hosted list of confirmed events
  took it from there
- **A stretch between two gaps is placed by itself.** Where it lies wholly in a repeat
  the reference passes more than once, it goes to the first pass, though what lies past
  the gaps showed 6.7.0 which. No Minigraph-Cactus graph hosted has such nodes
- **The list decides.** A run of any length in it ends a line, so it should hold gaps
  alone, runs of 10 and over, and not every ambiguous base
- **`gaps` needs the unclipped graph for a whole list.** Minigraph-Cactus's
  `.full.gfa.gz` has every contig whole. For rice, Arabidopsis and fly it gives what the
  assemblies' FASTA does, but for 4 runs on a contig the graph lacks, and the right names,
  which FASTA headers can lack

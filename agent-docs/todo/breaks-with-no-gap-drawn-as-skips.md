---
name: breaks-with-no-gap-drawn-as-skips
description:
  Mouse drew a deletion wherever a contig's alignment broke off and another picked up further along, 189 false of 490. bandage-core 40.1.3 draws none across a break of under 10 kb, and gfa-to-tabix 6.8.1 states a break where two alignments touch. Left are an inversion now named wrongly at one mouse place, some inversions and repeats beside a break cut short, and guesses at 2 Mb zoom.
metadata:
  repo: gfa-to-tabix, bandage-core
---

# Breaks with no gap in them are drawn as deletions

ADR 0023 marks the breaks that hold N, and a reader joins none of those. In the hosted
mouse file, of the breaks a 400 kb view joins across 10 kb or more of reference, 465
go forward and 1,040 go back with no N between the two W lines. An example is `skips
59.6 Mb` at chr6:20,152,600, 418 bp.

**Counted by copies, 12-25.** Where a stretch is gone, the assembly's chromosome holds fewer
copies of it than mm39's. 31-mers sampled from each of the 465 stretches were counted in both
([copies.c](../../docs/walks-container/checks/copy-count/copies.c)), less what divergence
takes from random stretches of the same strain:

| the 465 forward breaks | all | C57BL/6J T2T and C57BL/6NJ |
|---|---|---|
| fewer copies than mm39 by a half or more | 245 | 12 |
| as many, or more | 179 | 23 |
| under 200 countable 31-mers | 41 | 4 |

- **Fewer copies means the assembly lacks it,** so the skip is what the assembly has. Whether the
  mouse lacks it is another question: an assembler can collapse a repeat, and at 4 of them a second
  assembly of the strain has the reference unbroken
- **The two C57BL/6 assemblies are not a set where every break fixed is a gain,** as this file said.
  At chr14:69,491,735-69,709,985 mm39 has two copies in a row and all 18 assemblies have about one
  fewer, C57BL/6J's own T2T among them
- **The check:** it calls 15 of 15 planted stretches right, cut, doubled or left alone, and all 7
  breaks a second assembly confirms have fewer copies. Of random stretches with one copy it calls
  73 of 4,184 changed
- **The 179 are in arrays of copies.** 50 are at chr4:145-150 Mb. 141 have a jump back on the same
  contig within 1 Mb, against 86 of the 245: the walk hops between copies, and each hop forward is
  drawn as a deletion

**The rule, released 12-25 in bandage-core 40.1.3: reference skipped across a break between two alignments
is not drawn as deleted.** `withBrokenSkip` in `src/threadFold.ts`. Each W line from-gaf writes is one
alignment, and none of the 465 breaks is one alignment split in two, so none has an alignment that makes the
skip. A skip under the fold's threshold is still joined. The answer is the same at both ends, and no format
changed. `walkEvents.ts` and `departureAlleles.ts` already counted only jumps with no missing bp

**Only a break of under 10 kb counts.** Minigraph-Cactus clips 10 kb or more out of one alignment, so its breaks
are not between two: of those with no N, 2 of 236,409 in HPRC v2.1 are shorter, 11 of 1,370 in fly, 24 of 9,351
in rice, and 13,460 of 19,168 in mouse. Without the limit, 18 human windows of 2 Mb changed 220 events, among them
a 2.9 Mb deletion 411 haplotypes share at chr2:92.5 Mb. With it they change none

**Live 12-25:** graph plugin 14.5.2, and mouse's walk file `mouse-mm39-minigraph.parted.mm39`, with
`.gapmarks` still hosted to go back to. Seven mouse pages opened live read as the pictures the owner approved, and at
chr4:145.1 Mb `skips 637 kb` is gone too. Pictures: https://claude.ai/artifact/QkMZBJe2oigk47V4r8Qoon

| distinct deletions drawn in 597 mouse windows of 400 kb round the skips' ends | 40.1.2 | 40.1.3 | and the 6.8.1 file |
|---|---|---|---|
| one alignment steps over it | 1,215 | 1,215 | 1,215 |
| in the walk's own steps | 3,674 | 3,674 | 3,674 |
| over a break with bp missing | 444 | 0 | 0 |
| over two W lines that touch | 16 | 16 | 0 |

Nothing is newly named deleted and the same bp off the reference is drawn. LP_J loses 2.9 kb, under
the fold, at chr13:119.9 Mb. Eight repeat and inversion
events go and 15 appear, at four places. Measured with `events2.mjs` in
`ada:~/claude-scratch/walked-elsewhere/`, into `e5/`

- **What it costs:** the real ones go too. All 18 assemblies lack one of two copies at
  chr14:69.49-69.71 Mb, and the drawing now thins there with no word of why
- **Why not sort real from false:** every rule tried is a trade. By copies, of 490 (the 465 and 25 more
  with nothing missing or uncounted before), 258 are real, 189 false and 43 not countable

| | false left | real left |
|---|---|---|
| hosted file, 40.1.2 | 189 | 258 |
| the contig walks the stretch 0.75 times or more elsewhere, whole skip, of the 465 | 61 of 179 | 242 of 245 |
| from-gaf without strays off a contig's heaviest colinear chain, under 100 kb | 92 | 183 |
| the same, under 500 kb | 25 | 175 |
| the same, any size: 429 Mb of alignments left out, one of 11.8 Mb | 11 | 170 |

**Where the false ones come from, traced 12-25.** Most are return trips: the strain has sequence mm39
lacks there, the aligner puts it on a similar copy elsewhere, and the way back looks like a deletion.
from-gaf's `astray` filter is for these and misses them at contig ends, within 1 Mb, and with no
neighbour 10 times longer on both sides. 106 of the 465 are over half N in mm39

**From bandage-core 40.1.6 nothing is said across any break,** at any zoom, however much the contig has
there and however much of it the graph lacks. To 40.1.5 mouse chrX:31.4 Mb said `57.9 kb in place of
90.7 Mb` across a break of 7 bp, and human windows past 1 Mb joined what Minigraph-Cactus clipped. The key
says where such threads stop. The rows on 2 Mb views and on two lines that touch, below, are answered by it

**What it leaves:**

- **A jump to the other strand is still joined,** and reference beside the inversion it opens can be named
  deleted: JF1/MsJ at mouse chr1:85,164,577-85,227,836, `deletion 63.3 kb, 1 of 9 spanning haplotypes`, where the
  contig's next alignment starts 3 bp on at 85,324,736 on the other strand. Read alone at their ends, 1 place of
  10 kb or more is left in mouse and about 15 in tomato. Parting the thread there too changes the names of
  inversions and repeats: in 55 human windows 412 haplotype labels of inversions went and 680 others came, so it
  needs a review of its own
- **Jumps inside one alignment can be of sequence the strain has elsewhere.** Of 3,640 of 10 kb and
  over, 2,618 have fewer copies, 928 have as many or more on the chromosome, and 94 can't be counted.
  Whether the sequence is still at that spot was tested too, but the test is weak: of the 106 breaks
  known false that it could judge it calls 14 still there, 49 partly and 43 absent
- **An inversion named wrongly, new in 40.1.3,** LP_J at mouse chrX:168.6-169.0 Mb:
  `-168856818-168859022 + 168909035-168910796`, then a skip. 40.1.2 names the reversed 2.2 kb, 40.1.3 the 1.8 kb
  read forward, since graph-fold turns a piece the way most of it reads. 40.1.2 does this at about 10 other mouse
  places. A trial in graph-fold's `prepare-walks.js` takes the strand both ends' departures state: it fixed this and
  most of those, but some inversions it added look doubtful. It needs a review of its own
- **Inversions and repeats beside a skip are named by the part on one side, or not at all.** Mouse chr17:38.79 Mb,
  FVB, 96.2 kb becomes 31.7; C3H's 48.5 kb at chrX:124.13 Mb and CAST's 26.9 kb at chr1:85.44 Mb go; three repeats
  at chr17:38.89-38.94 Mb go. Marking the link in place of cutting the thread, as `GraphEdge.swapped` does, would keep
  these, the inversion above and a swap
- **At a view of about 2 Mb** the fold joins breaks of 10 to 20 kb, so mouse still draws guesses there: 222 rows
  against 3,487 that go
- **Where a contig changes strand at the break,** reference beside the inversion can still be named deleted: LP_J's
  99 kb at chr4:147,792,784
- **Two W lines that touch** are fixed in from-gaf 6.8.1, which leaves a base between them: 24 jumps of 10 kb and over
  in mouse, and 181 pairs in all. On 12-25 it rebuilt the from-gaf graphs that jbrowse.org's configs
  read: mouse, tomato (1,640 pairs in 38,098 W lines), rice, C. elegans, Arabidopsis and E. coli. Fly's
  minigraph walk file is 6.2.0's, and no config reads it
- **A swap across a break,** contig records `a | c b d`, is called a deletion, where 40.1.2 says swapped.
  None found in a hosted graph
- **`haplotypeStructures` makes the same guess** (`skipOf` in `src/structures/structures.ts`). The JBrowse
  plugin doesn't use it
- **The key says nothing where a thread stops at such a break.** `breaksText` lists only those where the
  graph lacks the threshold or more

**Turned down: a tag on the departure row.** Three format reviews on 12-25 rejected storing how often the
contig walks the skip. It would not have been breaking, but a reader can count it from the tiles (a
median of 8.5 kB a skip, 1.23 MB at most), and passes are not bases: one contig walks a skip 0.76 times
over 7.5% of it. They also found that `docs/departures/scripts/spec8.py` fails a departure row with any tag,
`nBp` included (read, not run)

**Turned down: the 0.75 rule itself,** built on branch `walked-elsewhere` (4576e393). It held in rice (26 of
144 false removed, 0 of 123 real) and fly (34 of 54, 1 of 9), each rebuilt with 6.6.0's `from-gaf --gaps`.
A window sees part of a skip, so 46 of mouse's got a different answer at each end.
[skips.cpp](../../docs/walks-container/checks/copy-count/skips.cpp) lists a graph's skips and measures it

**Tried and turned down: draw only the net of hops near each other.** With hops within 1 Mb of
contig summed, 96 of the 179 go, and so do 31 of the 245 that are real.

The 1,040 jumps back were counted too: at 854 the assembly has more copies, as the drawing says.

Per-break counts: `ada:~/claude-scratch/place-by-neighbours/` (`cn.chr*.tsv`), beside the verdicts in
`ada:~/claude-scratch/tier-fix-1224/scripts/`. The other species are in `ada:~/claude-scratch/second-species/`:
`species.sh` lists and scores one with
[score.py](../../docs/walks-container/checks/copy-count/score.py), and
[table.py](../../docs/walks-container/checks/copy-count/table.py) prints its rows of the tables.

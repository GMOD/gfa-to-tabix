# ADR 0027: An events file holds the walk file's lines without their small changes

- **Status:** accepted, 2026-12-27, by the owner
- **Supersedes** [ADR 0026](0026-a-coarse-walk-file.md), a file of its own for the same views, which no
  release wrote
- **Decides:**
  - an events file has two units more per sequence: `changes`, each distinct place where some line leaves
    the reference and rejoins it, and `lines`, each line of the walk file as the numbers of the changes it
    takes ([Lines](../events-format.md#lines))
  - `gfa-to-tabix events` writes them unless it is given `--no-paths`. The event and cover rows stay as
    they were
  - which changes are there is ADR 0026's rule: those of 1,000 bp or more, groups under 50 bp apart that come
    to that, and smaller ones near the end of a run, inside another run of the strand or beside a place where a
    fold can cut a run. It is wider than ADR 0026's in three things: a point where a line adds a few bp inside another
    run is kept too, so is the group beside a cut, and the runs are those of every line that a reader can join to this
    one. **No change is made up**
  - what was folded away between two of them is two numbers, the bp it added and the bp it skipped
  - a break between two lines of a contig has the walk file's `missingBp` and `nBp`
  - each sequence has one pair of units, with no bins
  - a header with `floor:i:` and `apart:i:` says that the units are there. `nRuns:i:` is the walk file's
  - the subcommand `coarse`, its format and its checks go. The branch `coarse-format` keeps them
- **Rejects:** a separate file; coarse tiles inside the walk file; coarse tiles in the events file; no coarse
  data; the net of what was folded away; a change stated once for each way round

## Why

The owner asked for views of a few named haplotypes, and of all 463, over a whole chromosome of the hosted
HPRC file, with few files beside a walk file. ADR 0026's coarse file gives the views and is 407 MB. The lines
here give them from 22.5 MB in a file that a graph track reads anyway.

A coarse file is large because it has a walk file's rows: it repeats each change in every tile and haplotype, and has
reference nodes, routes and departures. A change that 200 haplotypes share is one row here, and an item of one
or two digits in each of their rows.

| | Walk file | Coarse file | Events file before | Its two new units |
|---|--:|--:|--:|--:|
| HPRC v2.1 on GRCh38 | 1,582 MB | 407 MB | 3.6 MB | 22.5 MB |
| Arabidopsis | 36.3 MB | 5.8 MB | 0.49 MB | 1.67 MB |
| fly | 23.7 MB | 3.4 MB | 0.44 MB | 0.69 MB |

## The designs not taken

- **A separate file** (ADR 0026). It is a third file to build, host, name, pair by hash and hand to each
  reader, at a hundred times the size of the events file. It also had made-up changes under the floor, so that
  positions on a contig were off by up to 3 kb between marks. A reader had to be kept from drawing its rows
- **Coarse tiles inside the walk file.** The hosted walk file's bytes and hash are frozen
  ([ADR 0016](0016-format-8-is-frozen.md)), and an events file is paired with it by that hash. It would also
  make a walk file up to a quarter larger for readers that never zoom out
- **Coarse tiles in the events file.** It keeps the coarse file's size: 407 MB in a file of 3.6 MB. A walk
  that leaves a window and comes back is joined or not by which tiles were read, which once lost an
  inversion of 135 kb in 8 haplotypes at chr5:69.7 Mb. A line that is held whole has no such edge
- **No coarse data, and a faster reader of the walk file.** That reader is being built too, and it is what
  draws up to a few Mb. For a chromosome it still has to fetch the tiles: chr1 is about 147 MB of the hosted file,
  where its two units are 1.5 MB
- **Bins within a sequence.** chr1's pair is read once in one request, and a pan then reads nothing. Bins would
  cut lines at their edges, as tiles do
- **The net of what was folded away.** It is one number in place of two and gives the place on the contig. It can't
  say how much was folded away, since a base that differs adds 1 and skips 1. On the HPRC
  file the two units are 13% larger with both numbers than with the net, and on fly 20%. The owner's limit was 30%
- **Made-up changes for what was folded away,** as in the coarse file. The two numbers say the same, and a
  reader can't take them for changes of the haplotype
- **Folding away bp added at a point that another run passes over,** as ADR 0026's rule did since nothing is
  skipped there. A fold can trim a repeat at any place in it, and then has to know on which side of that the bp lie.
  At amylase two haplotypes had a variant of 188 kb that was 4 and 8 bp short. Keeping such points made the
  two units 0.1% smaller on HPRC
- **A change stated for each way round,** and the small changes that ADR 0026's rule kept because no made-up one
  could even them out. With nothing made up there is none of those. The first trial had both, and 161,082
  distinct changes on chr1 where there are 124,140 now

## Where a fold cuts a run

graph-fold's `chain.ts` passes the reference that a walk jumps back over once. Where a run begins at `t`, behind the
place `s` where an earlier one of its strand stopped, and the reference from `t` to `s` is under the threshold, it
cuts that part off the later run. It works on the walk read from its end where that is mostly on `+`, and then it is the
earlier run that is cut, at `t`. It drops runs under the threshold in turn and joins what is left, so any two runs of
a strand can come to be neighbours. The bp in the part cut off count in the jump that is drawn.

A stretch that is cut inside has one pair of sums for both parts. So the sums of the part that goes have to be kept
apart, which one change does: the last before `s` in the later run, or the first after `t` in the earlier one. The
stretches further from the cut go whole. Before this clause a line that jumped back to before it began, with 900 bp
added three times on the way up again, lost those from a jump of 6,100 bp, and in HPRC a jump of
98,631 bp at chr7:144.3 Mb was 2 bp short.

- **Keeping every change between `t` and `s`,** in both runs, is simpler to say. It makes the two units 58% larger on
  chr1 and 43% on fly, since a contig that ends in a piece from far back keeps everything up to there
- **A place in the stretch where the sums divide,** with no change there, would do as well. It would be a change that
  adds and skips nothing, which every reader has to expect
- **No limit on the reference between `t` and `s`** is right at every threshold, so the clause has none

## Lines that a reader joins

A contig that the graph has in several lines can be folded as one walk. bandage-core does that where the lines have
less of the contig between them than it folds at. The rule first went by the runs of one line alone. A fold then
missed what another line of the contig reads over: over whole chr14 at 669 kb, HG002#1 had 562 small events missing and
881 that the walk file doesn't have. So the rule goes by the runs of all the lines that can be joined.

- **It keeps what a fold needs of any number of them joined,** and of each alone. How many a reader joins depends on
  the bp it folds at, which the file can't know
- **Two are never joined where the graph lacks some of the contig and the later one reads on further along.** That
  would draw a deletion that nobody knows of. Without this exception the HPRC file would be 28.2 MB in place of 26.1
- **It makes the two units 14% larger on HPRC,** and under 1% on fly and Arabidopsis. Most of that is chr9 and chr14,
  whose contigs are in many pieces near the centromere, over reference that other pieces read too

## What a walk file without a list of gaps gives

ADR 0026 refused one that states no `nRuns:i:`, since a coarse file that skips over a gap in an assembly says
that the haplotype lacks the stretch. `events` takes it. The event rows beside the lines
have the same fault from the same walk file, and assemblies without a gap have no list to give. The header then
has no `nRuns:i:`, and a reader knows as much as it does from the walk file.

## What a reader may not say

The hosted HPRC events file holds only the events that the project's VCF confirms
(`docs/walks-container/checks/events-marks/confirm.sh`). Its script copies the new units as they are, so confirmed
events and unconfirmed lines stand in one file. The format page says that a reader never presents a change of a
line as confirmed, and that a skip is not by itself a loss: the list of
[moved copies](../moved-copies.md) goes to the fold, as for a walk file.

## Checks

- [check-lines.py](../../scripts/check-lines.py) works out both units from the walk file and compares every row.
  It was written from the format page and shares no code with the writer, though one author wrote both. `check-lines-plants.py` plants 40
  faults, and each fails under its own name. Both run in CI, and the first on random graphs
  with holes in the reference, gaps, and lines on two sequences
- It agrees with every row of the three files:

  | | Rows | Distinct changes | Taken | Breaks |
  |---|--:|--:|--:|--:|
  | HPRC v2.1, 463 haplotypes | 53,649 | 2,102,321 | 21,507,357 | 36,003 |
  | Arabidopsis | 588 | 385,162 | 1,342,416 | 456 |
  | fly | 1,348 | 86,879 | 202,359 | 1,158 |
- **Folds.** [lines-folds.mjs](../../scripts/lines-folds.mjs) folds the walk file and the lines over a window with
  graph-fold and compares the variants by kind, place, haplotypes and bp. In 194 windows of the HPRC file,
  folded at 1, 3, 10 and 50 kb, none differs. Among them are the places where the coarse file or its trials went wrong:
  *SMN* at chr5:69.7 Mb in all 463 haplotypes, chr2:91.2 Mb and chr1:143.1 Mb in 100, and chr16:14.9 Mb in 463. Two
  are 10 Mb of chr1 in 4 haplotypes and 6 Mb of the MHC in 8. Every skip of 1 kb or more is at the walk file's exact
  place in the same haplotypes, which the list of moved copies is matched by, also at chr14:23.97 Mb and at amylase,
  chr1:103.6 Mb
- **Folds of random graphs.** [lines-folds-fuzz.mjs](../../scripts/lines-folds-fuzz.mjs) compares the same on random
  graphs whose haplotypes jump back, turn and go to a second sequence, on either strand, folded at 1, 2, 5, 20
  and 100 times the floor. In 8,000 windows of 2,000 graphs none differs. With contigs in several lines, joined where a
  reader can, none differs in 480 windows of 120 graphs, and the rule that went by one line alone fails 49 folds of 100
- **Whole chromosomes.** bandage-core draws the same of the lines and of the walk file over all 24 chromosomes, 2 or 3
  haplotypes at a time, at 10 or 50 kb, 100 kb and a 160th of the chromosome: 78 folds, with contigs in up to 32 pieces
- **The fold needs the two sums.** At amylase a fold of all 463 haplotypes at 50 kb had 35 variants lost and 21
  extra from the changes alone, since graph-fold groups haplotypes by their bp. With what was folded away in each
  stretch it has none
- A reader that has the lines alone can be off in the bp of a variant where the window cuts a stretch, since the two
  sums are of the whole stretch. `lines-folds.mjs` takes the part in the window from the walk file, so that it
  fails on every other difference
- @gmod/gfa-tabix 14.4.1 and 14.7.0 read the same events from the three files as from files without the units

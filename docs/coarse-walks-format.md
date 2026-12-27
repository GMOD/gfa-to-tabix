# Coarse walk files

A coarse walk file sits beside a walk file of [format 8](walks-format.md) and
holds the same lines with small changes taken out. A reader folds it to draw a
few haplotypes, or all of them, over megabases, where the walk file's tiles
would take seconds to minutes to read.

**It is not a walk file.** Its rows have format 8's columns, but some of the
changes in them are made up, and most positions on a haplotype's contig are off.
A reader takes from it a fold at `floor` or more and nothing smaller
([What a reader may conclude](#what-a-reader-may-conclude)).

[`gfa-to-tabix coarse`](subcommands.md#coarse) writes the file from the walk file
alone, or from the walk file and a list of gaps
([ADR 0026](adr/0026-a-coarse-walk-file.md)).

```
gfa-to-tabix coarse hprc-v2.1-mc-grch38.GRCh38.walks.gz --gaps hprc.gaps.bed
  -> hprc-v2.1-mc-grch38.GRCh38.walks.gz.coarse.gz and .coarse.gz.idx
```

Without `--gaps` it refuses a walk file that has no `nRuns:i:`, and with it one that
states another count than the list has. An empty list says that the assemblies have no gaps
([Gaps in an assembly](#gaps-in-an-assembly)). It also refuses a walk file whose
reference has holes, so a coarse file has no `#hole` line, and one with
`revisited:i:` above 0.

In this page the **walk file** is the file the coarse one was built from, and a
**change** is a place where a line leaves the reference and rejoins it, sized by
the larger of the bp it skips and the bp it adds.

## Header

The header unit's first line, and the directory's first line, which adds
`bytes:i:`:

```
#coarse-walks  rows:i:8  tile:i:65536  revisited:i:0  floor:i:1000  apart:i:50  nRuns:i:<n>  walks:Z:545a221ac3925a11  leftout:i:1698
```

| Tag | Meaning | A reader refuses |
|---|---|---|
| `rows:i:` | The walk format whose units, rows and columns the file has. Always 8 on this page | a file without it, or with another number |
| `tile:i:` | The tile size in bp, a multiple of 8,192. The writer uses 65,536, whatever the walk file has | a file without it |
| `revisited:i:0` | The reference passes no node twice, as in the walk file | a file without it, or with another number |
| `floor:i:` | Changes under this many bp were taken out, and changes under it may be made up | a file without it, and any fold below it |
| `apart:i:` | The writer took changes with fewer than this many bp of reference read between them as one | a file without it, or with a number other than the one the reader's fold joins changes by |
| `nRuns:i:` | How many runs of N the walk file was built with, by its own `nRuns:i:`, or are in the list given to `coarse`, those that overlap or touch counted as one | a file without it |
| `walks:Z:` | The walk file, as [an events file names it](events-format.md#header): FNV-1a 64 over the walk file's directory as stored | a file without it, or whose value is not the hash of the walk directory the reader holds |
| `leftout:i:` | The walk file's own, copied where it states one | nothing |

- **`#walks` and `format:i:` appear nowhere in the file.** A reader of format 8
  that predates this page refuses the first word. `scripts/walks-brief.py` does
  not look at the first word and looks for `format:i:8`, which is why the tag is
  `rows:i:`
- **There is no `graph:Z:`.** The nodes are in no GFA, so no hash of a GFA
  describes them. A reader that wants the graph takes `graph:Z:` from the walk
  file
- **The `#reference` and `#haplotype` lines** are the walk file's, byte for byte
  and in the same order. With `--gaps`, a haplotype whose every step on the reference is
  at a gap has no line left, and no `#haplotype` line
- **The directory** lists the walk file's sequences in its order, and each
  `#length` line states the walk file's length for the sequence
- A reader ignores a tag it doesn't know

## Units and rows

The container is format 8's ([Files and units](walks-format.md#files-and-units)),
and so are the columns, order and limits of its rows, with these differences:

- **Unit kinds:** `tile`, `departures` and `table`. There is no `abridged` row
  and no `detail` or `blocks` unit, so every line is read whole. A reader refuses
  a file that has one
- **Reference nodes** are the walk file's, merged between the places where some
  line leaves, rejoins, turns, starts or ends, up to 8,192 bp. Each starts and ends
  where a node of the walk file does, and one over 8,192 bp is a node of the walk
  file. None runs past the first bound of the walk file's nodes from a multiple of 65,536
  on. So the tiles start where those of a walk file with that tile size do, and a window
  is read from the same tiles of both. So a window widened to whole nodes grows by less than 8,192 bp at each end,
  or by what the walk file's own node there gives it
- **Node ids** are above the greatest id in the walk file, so an id looked up in it
  finds nothing, where a low one would find an unrelated node
- **Own sequence** is one node per place and length. The place is the pair of
  reference positions on either side. Two lines on one such node have the same
  length there and can differ in every base
- **There is no `SQ:Z:`** on any row
- **`nBp:i:`** is on a `departure` row as in format 8

## What the file promises

1. **Lines.** There is one line for each `walk` line of the walk file, with the same
   `path`, `fragStart` and end. A reference sequence is one line, from its first base,
   also where the walk file has it in several that follow on. Where the writer was given a list of gaps, the
   lines are those the walk file would have had if built with that list
   ([N in an assembly](walks-format.md#n-in-an-assembly)), where each segment that a
   run lies on has N or states no bases. A walk file doesn't say which do, so `coarse`
   ends a line at every one
2. **Marks.** A mark is where a line starts or ends, turns, changes reference
   sequence, or jumps back. At a mark the reference position and the position on
   the contig are both the walk file's
3. **Changes of `floor` or more** are the walk file's: the same breakpoints,
   strands, `ownBp`, `missingBp` and `nBp`. So is each group of smaller changes, with
   under `apart` bp read between one and the next, that skips `floor` or more in all,
   or adds it. `hapStart`, the position on the contig, is exact on a departure from one
   line to another, which starts at a mark, and on no other
4. **Folds.** A fold at `floor` or more, joining changes at `apart` bp, has the
   branches that a fold of the walk file has, with the same haplotypes. Two things
   can differ in a window ([Windows](#windows)). It takes a graph-fold that finds a
   walk's strand without the changes it folds away, as graph-fold does from its commit
   87d9bf6. In one without it, a coarse walk that reads about as much
   each way can turn: at chr22:17,932,000-18,632,000 an inversion of NA20503#1 came out on
   the other side of the walk
5. **Reference positions** are true everywhere
6. **Contig positions between marks** are off by less than three times `floor`, or
   3 kb. The most found is 1,850 bp over every line of chr22 in the HPRC v2.1 file,
   2,026 bp in fly and 2,997 bp in a walk made up to reach it. The changes taken out before
   a place come to under `floor`, so do the made-up ones, and so does the part of a group
   of changes that ends there

[scripts/check-coarse.py](../scripts/check-coarse.py) tests promises 1, 2, 3, 5 and 6 on
every line of a file, and
[scripts/coarse-folds.mjs](../scripts/coarse-folds.mjs) tests promise 4 on a window,
at the folds it is given.

## Gaps in an assembly

A coarse file has the gaps that its walk file has. A departure from one of the walk file's
lines to another keeps its `missingBp` and `nBp`, and a line that runs through a gap in the
walk file runs through it here.

- **A walk file with `nRuns:i:` can still have a gap inside a line.** gfa-to-tabix 6.7.0
  stated the tag and marked the runs between two lines alone. Since 6.8.0 a line also ends at a
  run inside it. The header is the same in both
- **It can also spare one.** `--walks --gaps` goes on where a segment under a listed run
  has bases and no N ([N in an assembly](walks-format.md#n-in-an-assembly))
- **`coarse --gaps` ends a line at every segment that a listed run lies on.** A walk file has no
  bases to tell those segments apart by. For a walk file with `nRuns:i:` the list has to have as
  many runs as it states. Where its lines end at all of them, the coarse file is the same
  bytes as without `--gaps`
- **`missingBp` with a list given late** is what the walk file's departures there say, with the
  bp of each segment a line is ended at. A run can also lie between two lines of the walk file
  where some of the bases are on a line it left out for having no step on the reference.
  Nothing says whether the run was on that line. So for each departure `missingBp` is at least the
  N listed over it, and can be short of what a walk file built with the list says, which counts
  the whole segment. `ownBp` and `nBp` are the same in both

## Windows

- **A branch at a window's edge can start or end elsewhere,** since the window is
  widened to other nodes than the walk file's. At chr22:17,932,000-18,632,000 an inversion
  over the edge ends at 18,632,732 in the coarse file and at 18,632,067 in the walk file
- **A junction where a walk leaves the window and comes back can have another
  size.** A reader that joins the two sides takes the size from the walk's positions
  at the window's edges, which are no marks, and the two files' edges are up to a node
  apart. So it is off by the sum of the two: 642 bp in a view of chr22:15.5-22 Mb, mostly
  about 1 kb in 8 windows chosen to end beside a tile, and 6.5 kb in one of them
- **A walk that reads about as much each way can turn over,** as the wider window tips which
  way is called forward. At chr2:91,194,633-91,594,633 and a fold of 20 kb, HG02145#2 has a
  117 kb inversion 70 kb inside the window in the coarse file, and an end and another
  inversion in the walk file
- **A walk's own sequence past a window can be one node of hundreds of kb,** where
  the walk file has it in many. In a contained read, which keeps to the window and the
  context round it, a reader cuts such a node at the context. The file states the node's
  whole length, as it does everywhere

## What a reader may conclude

| Question | From a coarse walk file |
|---|---|
| Which changes of N bp or more, N at least `floor`, do these haplotypes have? | Yes, by folding |
| Does this haplotype have a line over this stretch of reference? | Yes |
| Does this haplotype read this stretch in reverse? | Yes, after the same fold |
| Is there a change under `floor` here? | No. One in the file may be made up, and the file does not mark which. None in the file says nothing |
| How much was folded away in a haplotype? | No. What the file lacks was never counted |
| How many haplotypes step this base? | No. At chr22:35,001,633 the walk file has 1 and the trial's file 464 |
| Do two haplotypes have the same own sequence? | No. The node gives the length alone |
| What are the bases? | No |
| Where on the contig is this base? | To within three times `floor`, and exactly at a mark |
| Is this node the GFA's node? | No |
| Is a jump a deletion or a gap in the assembly? | A departure with `nBp:i:` is a gap. One without can be either, and so can a change inside a line: the walk file says no more ([Gaps in an assembly](#gaps-in-an-assembly)) |

**A reader never draws the rows as they are.** Where its fold refuses a window,
it reports that and draws nothing from this file.

**An events file is of the walk file.** `gfa-to-tabix events` refuses a coarse
one.

## When the walk file changes

| Change to the walk file | `walks:Z:` | What to do |
|---|---|---|
| Rebuilt with the same rows, compressed otherwise | differs | rebuild the coarse file |
| Rebuilt with another `--tile`, `--stay` or abridging budget | differs, though the coarse rows would be the same | rebuild; the new file differs in `walks:Z:` alone |
| Rebuilt with `--gaps`, or from another GFA | differs | rebuild |
| `#length` lines added to the directory | differs | rebuild |
| Rows changed and every unit's length kept | the same, so a reader can't tell | a hosted name keeps its bytes |

`coarse --gaps` on a walk file with no list has the rows of `coarse` on the walk file
built with that list, but for three things: `missingBp` as [above](#gaps-in-an-assembly), a line
that the walk file's writer let go on over bases, and the node ids where the greatest id in the
walk file is of a segment at a gap.

A rebuilt coarse file is hosted under a new name, as an events file is.

## What determines what

The rows are determined by the walk file's lines, the list of gaps, `floor` and
`apart`. The walk file's tile size and what it abridged do not change them: the
writer reads every `detail` unit. The greatest node id in the walk file sets where the
ids start. The bytes also follow the compressor and the
walk directory's hash. No date, version or thread count is in them.

# ADR 0026: A coarse walk file is a file of its own, and a reader takes folds alone from it

- **Status:** superseded by [ADR 0027](0027-lines-in-the-events-file.md), 2026-12-27, before any
  release. Proposed 2026-12-26. The `coarse` subcommand, its format page and its checks, which this
  record names, are in the tree of commit 2d1926a9. 0025 is taken on the branch `straight-turns`
- **Decides:**
  - a walk file can have a coarse walk file beside it,
    `<walk file>.coarse.gz` and `<walk file>.coarse.gz.idx`, which holds each line
    with its changes under 1 kb taken out
    (`docs/coarse-walks-format.md`)
  - its first line's first word is `#coarse-walks`. It is no walk file of format 8
    and no new number of that format, and `docs/walks-format.md` does not change
  - its header has to state the row format, the floor, the distance within which
    changes were taken as one, the count of gaps, and the walk directory's hash. A
    reader refuses a file without one of them
  - `gfa-to-tabix coarse` refuses a walk file with no `nRuns:i:` unless it is given
    the list of gaps with `--gaps`. So a coarse file has the gaps its walk file has, or
    those of the list
  - it has no abridged rows, merges the walk file's reference nodes up to 8,192 bp,
    and numbers its nodes above the walk file's
  - positions on a contig are off between marks, by less than three times the floor. The
    format says so, and nothing in the file corrects for it
  - @gmod/gfa-tabix reads it with a class of its own, which returns runs for a fold
    at the floor or more and has no call for a cut, a graph, counts or forms
  - no reader looks for one that its caller did not name
- **Rejects:** a tag on the `#walks` line; format 9; the tag name `format:i:` in the
  new header; a coarse file that says its gaps are unknown; new names for the
  simplified contigs; a mark on each made-up change; falling back to the walk file
  without saying so
- **Applies** [ADR 0011](0011-format-7-is-frozen.md)'s trigger, scope and burden
  through [ADR 0016](0016-format-8-is-frozen.md)'s route, as
  [ADR 0019](0019-an-events-file-beside-the-walk-file.md) did

## Why it is no walk file

The trial's chr22 file is a valid format 8 file: `verify7.py` and `spec8.py` pass
it. It is one because it was built from a GFA made for it. The statements it breaks are
the ones that tie a row to the graph and the contig a reader thinks it came from:

| [walks-format.md](../walks-format.md) | In a coarse file |
|---|---|
| `hapOffset`: "where the piece starts on that sequence" (329) | off by up to 1,012 bp in the trial |
| `hapStart`: "where the path's own sequence between the ends starts on its contig, right after the leave step" (492) | the same |
| "A file with `revisited:i:0` states every position and every departure as a fact of the graph" (743) | 26,195 changes are made up |
| "Nothing over a window is lost: a reader rebuilds every piece of every path over a window" (1107) | 97% of the stretches are gone |
| `graph:Z:`: "A hash of the GFA's segments, the one the full-resolution node and link index of the same GFA states" (244) | the hash of a GFA nobody has |
| "Together they hold every W or P line of the graph that steps on a node of that reference" (149) | true of the made-up graph alone |
| "A file's rows depend only on the GFA and the options it was written with" (986) | they depend on the walk file |
| "an addition doesn't change what a row this page gives means, so a reader that ignores it draws what it would without it. A change that can't keep to that is another format" (1208) | rules out a tag |

The checkers can't find any of this, since each compares a file with its own rows
or with its own GFA.

## The three ways to mark it

Each was made from the trial's chr22 file and opened with the released readers.

| | @gmod/gfa-tabix 14.4.1 and 14.6.0 | `gfa-to-tabix events` 6.3.0 | What has to change |
|---|---|---|---|
| Tag on `#walks` | opens it and returns no sign of the tag. `read_gfa()` at a fold of 100 bp then draws "insertion 999 bp, 1 haplotype" that the walk file does not have | writes an events file | no reader has to, and that is the fault |
| Format 9 | refuses: "update the viewer, or @gmod/gfa-tabix, to one that reads format 9" | refuses | every reader's one format check, and then each call of each reader |
| First word `#coarse-walks` | refuses: "This is not a walk file's directory: its first line starts "#coarse-walks…", not #walks" | refuses | the readers that want one |

- **The first word** is checked in all eight versions looked at, from 8.0.0, the first
  that reads format 8, to 14.6.0. The container code already takes the first word as a
  parameter, for events files
- **Format 9** says that a newer kind of walk file replaces the older. A reader that
  learns to read it would open it wherever it opens a walk file, counts and synteny
  among them. ADR 0016 also keeps format 8 frozen
- **`rows:i:8`, not `format:i:8`.** `scripts/walks-brief.py` looks for
  `format:i:8` and not at the first word. It printed the file with the new first word as if
  it held the contigs' walks

## Gaps

A line that runs through a gap in its assembly has a change there that nobody
knows. Built from a walk file with no list of gaps, a coarse file does two wrong things
(a 120 kb fixture, kept smaller in `tests/coarse.rs`):

- it keeps a skip of 20 kb across 100 N, and a reader draws "deletion 20 kb, 2
  haplotypes" where one of the two has a gap
- it takes out a gap that skips nothing, and adds its 100 bp to another change 50 kb
  away: 250 bp in the walk file, 350 bp in the coarse one

Built with the list, each line ends at the gap before anything is taken out. The
end is a mark, so nothing within 50 bp of it changes. The departure across it has the same ends, `missingBp`
and `nBp` as the walk file's, and the folds of the two are equal. So:

- **`coarse` ends the lines first,** by ADR 0024's rule, and then simplifies. The
  other way round, a gap's place on the contig is off by up to 1 kb and the wrong
  segment is left out
- **It refuses a walk file with no `nRuns:i:` and no `--gaps`.** The HPRC file hosted before
  its gaps were marked has no `nRuns:i:`. Its list exists (`scripts/hosted-graphs.tsv`), so its
  coarse file can be built without a new walk file
- **It takes `--gaps` with `nRuns:i:` where the two counts agree.** 6.7.0 stated the tag and
  ended no line at a gap inside it, and 6.8.0 does ([ADR 0024](0024-a-line-ends-at-a-run-of-n.md)).
  The header can't tell them apart. Give the list for a walk file of 6.7.0, or one of an
  unknown version. On one whose lines end there already it changes no byte. The count is a check
  on the list and no proof: another list of as many runs is refused only where a departure
  has more N than it lists
- **It carries `missingBp` and `nBp` over from the walk file's departures,** and works them out
  only where a list ends a line. A departure between two of the walk file's lines has the same
  ends in both, since they are marks. The first version shared each departure's missing bases out
  between the breaks it is over and added them up again. The breaks can't be told apart where
  a contig's lines take turns on two sequences, so it put bases at the wrong one
- **The coarse file is then right where the walk file is wrong.** Zoomed out, a gap
  is a gap, and zoomed in, a walk file with no list still draws a deletion. A rebuilt walk file
  ends that
- **A walk file has no bases to compare,** so `coarse --gaps` leaves out every
  segment that a listed run lies on. In a Minigraph-Cactus graph such a segment has
  N. In walks made from alignments it can have bases alone, which `--walks --gaps`
  keeps, by ADR 0024's exception. A coarse file of such a walk file made without `--gaps` goes on
  there too and says what the walk file says. For those graphs, rebuild the walk file with its
  list and leave out `--gaps`
- **A run can lie on a line that the walk file left out.** Such a line has no step on the
  reference and no row, so nothing says which bases it had. `missingBp` across it is then the
  walk file's, or the N listed there where those are more, for each departure by itself
- **An empty list is a statement** that the assemblies have no gaps, and the header
  then states `nRuns:i:0`

The simplification makes no gap where there is none: it neither ends a line nor changes
`missingBp`. A break between two lines with no N in it is drawn as it is from the walk file.

## Reference nodes, ids and abridged rows

- **A merged node is 8,192 bp at most.** The trial merged reference that no haplotype
  changes into nodes of up to 2,517,370 bp, and a reader widens a window to whole nodes.
  `read_gfa()` for chr22:13.0-13.2 Mb drew 2.5 Mb, from 12.64 Mb. With the
  cut it draws 13 kb more than was asked, and the walk file's own 3 kb more. For 32 haplotypes
  the file grows by 3.5%. In 14 windows it differs from the walk file
  in one, beside the 18 Mb duplications, by as many branches as the uncut file
- **It is cut where a node of the walk file ends,** and not at the multiples of 8,192 that
  the draft of this record gave. A cut inside a node would be a place where the graph has
  none. It would also save nothing in a Minigraph-Cactus graph, whose nodes are 1,024 bp at
  most. A walk file's own node of over 8,192 bp stays whole, and a reader of the walk file
  widens to it too
- **It is cut where a tile starts too:** at the first bound of the walk file's nodes from a
  multiple of 65,536 on. A reader joins the parts of a walk that leaves the window and comes
  back only where the tiles it read hold what is between. Until 2026-12-27 a merged node could
  run up to 8 kb over that place, so the two files' tiles started apart. At
  chr5:69,722,865-70,122,865 the walk file gave an inversion of 135 kb in 8 haplotypes, and the
  coarse file, which read one tile less, the end of 9 walks
- **Tiles are 65,536 bp whatever the walk file's are,** so its rows do not follow that
  setting. At 1 Mb the trial's reader lost branches
- **Ids start above the walk file's.** The trial's node 189006 is at 24.0 Mb of
  chr22, and the hosted graph numbers chr1 from 1 to 19,790,637. Higher ids add
  0.1%
- **No abridged rows.** A stretch that was not read makes ggtubemap leave the runs
  for a cut. The trial abridged 525 pieces. Read whole, chr22's largest tile
  comes to about 0.7 MB

## What each call of @gmod/gfa-tabix would return

From the trial's file, opened as format 8 with 14.4.1. The class for coarse files has the
calls marked *answers* and no other, so TypeScript and R fail before a request is made.

| Call | What is wrong | Coarse class |
|---|---|---|
| `getCountsForRange` | states 464 haplotypes, as exact, on a base that 1 has (chr22:35,001,633). 4,598 bases of chr22:50.0-50.2 Mb are off by 10 haplotypes or more. A node of own sequence counts those with a like length | none |
| `getFormsForRange`, `getWholeFormsForRange` | 561 of 826 changes of 50 bp or more at chr22:50.0-50.2 Mb are not in the walk file, and 4,226 of its 4,491 are missing | none |
| `getCutForRange`, `getGraphForRange` | made-up changes as nodes, ids of other nodes, two haplotypes on one node with other bases. `departures` under the floor may be made up | none |
| `sequences: true`, `departureBases` | no bases | none |
| `getReferenceNodes` | true places, false ids | none |
| `getRunsForRange` | runs under the floor may be made up; `hapStarts` and a stretch's place on the contig are off | answers, with a required `threshold`. Refuses one under `floor` |
| `ownRuns` | as the runs it is given | answers on those runs, for own runs of the threshold or more |
| `getEvents` | an events file is of the walk file | none |
| `getHeader` | | answers, with `floor`, `apart` and `nRuns` |
| `getSequenceName`, `getReferenceSequences`, `getSequenceLength(s)`, `getBytesForRange` | nothing | answers |

A fold at the floor or more has the right branches and carriers. What it says of the
changes it folded away is wrong: `insertedBp`, `skippedBp`, `foldedAwayBp` and the
label made of them. At chr22:24.0-24.2 Mb the label is "1 haplotype, nothing folded away"
where the walk file gives 380 bp.

## Discovery and use

- **The name** is `<walk file>.coarse.gz`. ggtubemap and ggbandage take a name
  ending in `.walks.gz` for a walk file, so this one is refused before it is read
- **`read_gfa(path, region, fold, coarse = NULL)`.** `coarse` is a path, or `TRUE`
  for the default name. With `NULL` nothing is looked for, and no message says that a
  file might exist
- **It is used whenever it is given,** at any width, and never chosen by the width of the
  region. From 10 Mb up it is needed, and below that the walk file reads in seconds and
  counts what it folds away
- **The requests** are the walk file's directory, for the hash, then the coarse
  file's directory, header, table and units. There is no `exists_at()`, whose answer the
  directory's own read gives, and no `stat()`: the length to compare with `bytes:i:`
  comes from the `Content-Range` of the header's read
- **It draws from this file or stops.** The other read can take minutes, so R does not
  start it unasked:

  | Case | Message |
  |---|---|
  | no `fold` | `coarse` needs `fold`: the file has no change under 1,000 bp that can be drawn unfolded. Known before any request |
  | `fold` under the floor | The coarse walk file holds changes of 1,000 bp and over: give `fold = 1000` or more, or leave out `coarse` |
  | absent | There is no coarse walk file at `<url>`: make one with `gfa-to-tabix coarse`, or leave out `coarse` to read the walk file |
  | another hash | The coarse walk file was made from another build of this walk file: make it again, or leave out `coarse` |
  | another `apart` | This version folds changes 50 bp apart together and the file was made for `<n>` |
  | the fold is refused | The fold's reason, as an error. The walk file's path draws the window unfolded there, which here would draw made-up changes |

- **What the graph lacks:** `folded_away_bp_*`, `inserted_bp_*` and `skipped_bp_*` in
  `tubes` are `NA`, and `label` is the count of haplotypes alone
- **`haplotype_genes`** is refused with `coarse` for now. A gene could be placed to within
  3 kb only, and the share of one in a branch ("holds 87% of C4A") would be wrong
- **The reader cuts a walk's own sequence past the window at the context,** in a contained
  read. Such a sequence is one coarse node and can be hundreds of kb. The file keeps the
  whole length, since a line's length is one of its promises
- **A junction where a walk leaves the window and comes back** is sized from positions that
  are no marks, so it can be off as they are, by 642 bp at chr22:15.5-22 Mb. This is
  documented and not fixed: a mark at every place a window could end is every place
- **The caption** gains a line: "Read from a coarse walk file: changes under 1 kb were
  taken out before the fold and are not counted, and places on the haplotypes' contigs
  are within 3 kb." The caption's line on the fold stays
- **JBrowse.** `GfaTabixAdapter` gets `coarseWalksLocation` and `coarseWalksIndex`,
  where unset means none and nothing is looked for, as for `eventsLocation`. `coarse` is
  the graph tier's name. `getSubgraphRuns` reads it where the fold is at the floor or more. The
  walk rows, lanes, cuts, counts and `GfaWalksSyntenyAdapter` never do. A browser has to
  draw something, so on a failure it reads the walk file within its byte
  budget and says which file failed and why

## What ADR 0011's rules say

- **Trigger:** the owner's request of 2026-12-26 for wide views of a few named haplotypes
  ([issues log](../issues-log.md))
- **Scope:** measured on chr22 of the hosted file. The other chromosomes are owed
  before hosting, chr1 and chr9 first
- **Cost to make:** chr22 in 463 haplotypes takes a minute and 0.6 GB on a busy laptop, and
  gives 8.0 MB. The whole HPRC v2.1 file, 1.58 GB, gives 407 MB. It took 39 minutes, 31
  of CPU, and 2.6 GB on 8 cores of a busy laptop
- **Burden:** all of chr22 in 4 haplotypes takes 2.9 to 3.5 s from the trial's 7.6 MB file. The
  time from the walk file after the two reader fixes has not been measured at that width and is
  owed
- **Briefs:** the trial was run by the session that proposed the file. Someone else has
  to run the folds on the Rust writer's output, with the test fixed first: no branch
  differs at 1, 3, 10 and 50 kb

## Checks

`check-coarse.py` reads every row of a walk file and its coarse
file and shares no code with the writer. `check-coarse-plants.py` plants 30 faults, and each has
to fail under its own name:

| Check | Planted |
|---|---|
| the container and row rules, by `verify7.py` told of the first word | a table with a tile's end off by 1 |
| each header tag is there and right, the hash among them, and the other lines are the walk file's | each of the eight tags left out, another hash, another count of gaps, a walk file that states another count than the list has, another `leftout:i:`, a haplotype's name left out |
| no abridged row and no bases | one of each |
| each reference node starts and ends where one of the walk file's does, and is no longer than 8,192 bp unless it is one of those | a node cut 1 bp off, one of over 8,192 bp |
| no id is the walk file's | the walk file with its ids 100,000 higher |
| the lines are the walk file's by path, start and end, or are those ended at the list | a line left out, lines ended at no gap, lines simplified before they are ended |
| each mark is at one place in both | an inversion that turns a node early |
| each change of the floor or more is in both | an insertion 1 bp short and made up for elsewhere, a made-up change of 1,000 bp |
| contig positions are within three times the floor | a base 3,600 bp off |
| each departure from line to line, with `missingBp` and `nBp` | `nBp` taken off, bases on a line left out counted as missing, and on a contig whose lines take turns on two sequences, missing bases and N put at another break |

`coarse-fuzz.sh` runs it on random graphs with random lists of gaps, and
holds four more things there: a walk file's tile size and abridging change no row, the list
gives the same rows given to `coarse` as to `--walks`, it changes no byte given to both, and the
events are the walk file's. Three haplotypes of each graph have lines that take turns on two
sequences.
`scripts/check-walks.sh` runs it in CI.

**On chr22 of the HPRC v2.1 file, 463 haplotypes, a list given late makes the same file.**
`coarse --gaps` of the unmarked walk file, with the 6,964 runs it was hosted without, and
`coarse` of the walk file marked with them give the same 528,442 rows and `#` lines, node ids
included, but for the first line and the tables' byte offsets. The gaps make 1,116 lines of 1,094.

`check-coarse.py` passes these, made from the walk files that state `nRuns:i:`:

| | Lines | Changes of 1 kb or more | Departures between lines | Furthest off | Walk file | Coarse file |
|---|--:|--:|--:|--:|--:|--:|
| chr22, HPRC v2.1 | 1,116 | 28,043 | 580 | 1,850 bp | 59 MB | 8.0 MB |
| Arabidopsis | 588 | 69,523 | 454 | 1,974 bp | 36.3 MB | 5.8 MB |
| fly | 1,348 | 59,322 | 1,155 | 2,026 bp | 23.7 MB | 3.4 MB |

`coarse-folds.mjs` folds both files and compares the branches, by hand. With graph-fold at 87d9bf6,
all of chr22 at 1, 3, 10 and 50 kb is the same for 60 haplotypes, five batches of 12 from across
the file's list. Those are of the file made with an empty list.

**On the whole HPRC v2.1 file** (2026-12-27) no line, mark, change, place or departure differs:

- `check-coarse.py` read the file made before tiles were lined up, a chromosome at a time. Split
  so, it faults the hash of the directory, the `#haplotype` lines where a chromosome lacks some
  haplotypes, and the pieces of contigs that lie on several chromosomes. The hash, the names, the
  ids and those 28 contigs are right over the whole file
- The file made since has the same lines in all 17,579 contigs, its 47,440 tiles start where the
  walk file's do, and each of its 3,861,808 reference nodes starts and ends where one of the walk
  file's 83,303,684 does
- The 121,315 departures of 1 kb or more, or over N, are the same in both files
- In 167 windows of 300 kb that end where the two files' tiles started apart, on haplotypes that
  come back over that place, a variant over 10 kb inside the window differed in 34 before and in
  8 now. Those 8 have the same variants of the same haplotypes with a length cut at the window's
  edge

## Alternatives rejected

- **Saying that the gaps are unknown.** The caption would be true and the picture false: HPRC
  has 169 gaps drawn over 10 kb or more, the largest 3.6 Mb (ADR 0024), and wide views are
  where they show
- **Names such as `HG002#1#chr6~coarse1000`.** They were for a file whose lines had
  other lengths than their contigs. The rule keeps the lengths, and a reader that takes a
  contig from a name would find none
- **A tag on each made-up change.** Lines share route rows, so one route can be true in
  one line and made up in another. A reader that draws nothing under the floor needs no
  mark
- **Splitting a line that steps on two reference sequences,** as 49 of HPRC's do. It
  would put a line's end where the contig has none. A change of sequence is a mark
  instead
- **A hash of the walk file's rows,** which would survive another tile size. A reader
  can't compute it without reading the file
- **A line in the walk file's directory that says a coarse file exists.** It would let a
  reader find one with no request, but it changes a hosted name's bytes and the
  hash that an events file is paired by

## Before a release

- graph-fold has to choose a walk's strand by the span of its runs, or two walks in
  a tie can turn (342 of 141,947 random folds). It does from its commit 87d9bf6, which is in no
  release yet. The format's fourth promise needs it: at chr22:17,932,000-18,632,000 an
  inversion of NA20503#1 turned without it, and with it the folds at 1, 3, 10 and 50 kb differ
  only at the window's edge
- graph-fold's joining distance is a constant it does not export (`broken-changes.ts:8`), and a
  reader has to compare it with `apart:i:`
- ggtubemap has to move from gfa-tabix 14.4.1 to 14.5.0 or later, the first that
  returns `nBp` and `nRuns`

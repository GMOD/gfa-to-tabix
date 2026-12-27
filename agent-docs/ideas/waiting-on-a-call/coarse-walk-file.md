---
name: coarse-walk-file
description: The coarse tier holds nodes and links and no walks, so a wide view of a few haplotypes reads every base-level step. Store each walk with its small, isolated changes taken out, for the reader to fold. A rule for that is proved but for one tie in graph-fold, and tests clean. Two reader fixes come first and may be enough; the owner sets how fast a 5 to 10 Mb map has to be.
metadata:
  repo: gfa-to-tabix, gfa-tabix-js
---

# A coarse tier with walks

The owner asked for this on 26 December, and ruled that it is Rust in
gfa-to-tabix. Four reviews that day (Opus, two rounds) settled the rule and the
file. What is open is whether the file is needed once the reader is mended.

[walk-file-overview-tier.md](walk-file-overview-tier.md) has the earlier work,
which ended in the events file. That draws whole chromosomes with counts over all
haplotypes. This is for tubes and rows of a few named haplotypes at 1 Mb and up,
and it keeps path order, which says what a path reads in reverse.

## First, the reader

Close to half of the wait is a decoder. For chr6:29-34 Mb with 4 haplotypes, bytes on
local disk, in R:

- **`TextDecoder` in ggbandage's `scripts/v8-host.mjs`,** which ggtubemap copies,
  builds its string a character at a time. ASCII in 8 KB pieces takes the read from
  15.2 s to 8.4 s, with the same result
- **`getRunsForRange` and `foldRuns`** read stretches in place of steps, as the
  JBrowse plugin does. ggtubemap reads steps. A reviewer has 5 Mb at about 6 s in
  R's V8, with the branches of the step path in 7 regions once both cuts are
  `contained`, and true positions. It refuses a file with revisited nodes, and
  `haplotype_genes` would need placing from runs

Do both, then time random windows of 5 and 10 Mb with 4 and 8 haplotypes. The file
is for what is still too slow: well past 10 Mb, many haplotypes, or a slow line.

## What it has to hold

**Folding the coarse walk at N gives what folding the fine walk at N gives, for
every N of 1 kb or more.** That is the test of the writer.

**A finished 1 kb fold fails it.** A fold joins pieces under 50 bp apart only where
each is under the threshold, so folding at 1 kb deletes a 900 bp piece that a fold
at 10 kb would have joined to its neighbours:

- chr9:137,300,000-137,360,000 at 10 kb, 8 haplotypes: 6 variants from the fine
  file, insertions of 10.4 to 11.1 kb, and none from the coarse one
- skips of 9,500 and 600 bp with 2 bp between: a 10,102 bp deletion at 10 kb, and
  nothing by way of 1 kb
- chr19:54.13 Mb at 2 to 3 kb: one insertion of 9,673 bp drawn as two
- 8 of 15 windows, many picked for their repeats, differ at some fold from 1 to
  50 kb. Folding at 100 bp first is no better: 56 of 969 variants missed, against 34

**So the writer simplifies and the reader folds.** Per walk, a mark is where one of
its runs starts or ends:

1. Group changes with under 50 bp read between them
2. Take a group out only where the most it inserts and the most it skips are each
   under 1 kb, it holds no length-only node, no mark is within 50 bp of it, and no
   other run of the walk has an edge in it, reads it, or skips it by under 1 kb
3. Between two marks the bp taken out come to zero. Where they do not, add one
   made-up change under 1 kb away from the rest, or keep groups until they do

`rule.mjs` is that in 127 lines; the tests beside it want a graph-fold checkout at `../gf`. With it, nodes, branches, tracks and their
haplotypes are equal at every fold of 1 kb or more. What lists the changes folded
away cannot be: `insertedBp`, `skippedBp`, `variation` and the like.

- **Proved, but for one case:** where a walk's first and last runs oppose and read
  nearly the same bp, taking changes out can turn which is called inverted.
  Counting each run's span in place of the bp it reads closes that, in two functions
  of graph-fold. Its golden tests have not been run with the change
- **Random graphs:** 0 of 141,947 folds differ with that change, and 342 without
- **Real windows, 8 haplotypes:** no branch missed or added in 417 folds, chr9:137.3
  Mb, chr19:54.1 Mb, AMY1 and HLA-DRB among them. A finished 1 kb fold misses 40 at
  the first and 34 at AMY1

## Measured

From the hosted HPRC v2.1 GRCh38 walk file, with finished 1 kb folds, so the sizes
and times are a floor:

- 5 Mb of the MHC with 4 haplotypes is 1,098,160 steps, 393 folded. Read and fold
  went from 24.7 s, over HTTP, to 0.18 s from local disk. Fetches were 0.7 s of it
- About 7.4 Mb with 8 haplotypes: 3.28 M steps, 2,318 folded. Keeping the pieces
  costs some of that
- With the rule, 26 random windows of 1 Mb with 12 haplotypes go from 8.89 M steps to
  2,743 pieces, about 9 for each haplotype and Mb, 39% of them in one window. For
  chr1 with 464 that is about 0.9 M, or 20 M if stored as steps on shared nodes
- A made-up chr22 of 464 haplotypes was 2.9 MB at 64 kb tiles and 0.26 MB at 1 Mb.
  Use 1 Mb tiles

## The file

- **Format 8's bytes, not its promises about a contig.** Rows give offsets on the
  contig, and each piece starts where the last ended, so simplified walks under the
  contigs' own names state false positions. At chr6:33.1 Mb they were off by 118 to
  4,090 bp, and a `haplotype_genes` gene was drawn 4 kb from its place with no
  warning. The writer also refuses a contig whose first line grew into its second,
  or finds missing bases between two that shrank apart
- **Name the simplified sequence as its own,** as `HG002#1#chr6~coarse1000`, its
  lines laid end to end with the true missing bases between them. Every row is then
  true, and readers still group it by haplotype. Tried on the MHC file: the reader
  opens it, and that gene gives a warning
- **True positions** come from the fine file until a reader knows a new unit kind
  that maps one to the other. That is an addition with an ADR of its own
- **Its first line has a word of its own,** as ADR 0019's `#events` does, so a
  released reader refuses it. A tag would be ignored, and the reader would say
  "nothing folded away"
- **The header states** the threshold and the fine file's directory hash, as
  ADR 0019's `walks:Z:` does
- **Merged nodes have ids of their own,** in neither the GFA nor the fine file, and
  one id for an insertion several haplotypes share. Say what `graph:Z:` states
- The plugin's synteny adapter takes the contig from a walk's name
  (`walkLanes.ts`), and no assembly has a `chr6~coarse1000`

## Built from the walk file

- `events` already reads one alone, in 120 s for the genome on one thread. Hosted
  files with no GFA at hand can then have a coarse one
- A walk needs from the others where they cut the reference and the ids of shared
  insertions, so two passes do. On chr1 that is an estimated 49,000 cuts and under 0.5 GB held
- **Refuse** a file whose `revisited:i:` is above 0. Split a line that steps on more
  than one reference sequence, as 49 of 51,257 do

## Assembly gaps

End a line at each gap before anything is taken out, and carry `missingBp` and
`nBp` over. A change across a gap is otherwise drawn as a deletion: ADR 0024 counts
169 in HPRC over 10 kb or more, the largest 3.6 Mb. The hosted file states no
`nRuns`, so its gaps are not marked, and a file built from it has to say so.

## Beside the graph tier

`fold` picks alleles by the graph's shape and this keeps what each walk does, so the
two disagree: 10 nodes against 63 at chr1:72.3 Mb. Draw a view from one of them.

## Order of work

1. The decoder, then runs in ggtubemap
2. Time 100 random windows. Stop here if the 90th percentile is within what the
   owner sets (10 s was suggested)
3. The strand change in graph-fold, against its golden tests
4. chr22 in Node with `rule.mjs`, all haplotypes. Go on if no branch or carrier
   differs at 1 to 100 kb over 200 random windows and the 15 known ones, and 5% of
   the steps or fewer are kept
5. An issues-log entry and an ADR, as ADR 0011 asks, then the Rust, held to the trial

## Not checked

A whole chromosome, more than 12 haplotypes with the rule, CHM13, a window edge
inside a group taken out, runs over HTTP or at 10 Mb, and the plugin on these names.

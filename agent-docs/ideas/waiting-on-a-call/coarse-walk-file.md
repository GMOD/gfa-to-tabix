---
name: coarse-walk-file
description: The coarse tier holds nodes and links and no walks, so a wide view of a few haplotypes reads every base-level step. Store each walk with its small, isolated changes taken out, for the reader to fold. A walk file of finished 1 kb folds was tried first and loses large variants, six of six at chr9:137.3 Mb. Rust in gfa-to-tabix, by the owner's ruling. Next is a chr22 trial.
metadata:
  repo: gfa-to-tabix, gfa-tabix-js
---

# A coarse tier with walks

The owner asked for this on 26 December, and ruled that it is Rust in
gfa-to-tabix. Two reviews that day (Opus) said go, with changes, all made here.

[walk-file-overview-tier.md](walk-file-overview-tier.md) has the earlier work,
which ended in the events file. That draws whole chromosomes with counts over all
haplotypes. This is for tubes and rows of a few named haplotypes at 1 Mb and up,
and it keeps path order, which says what a path reads in reverse.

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

**So the writer simplifies and the reader folds.** It takes a change out only where
it is small and alone. Changes with under 50 bp of reference between them that come
to 1 kb together are kept, piece by piece. A turn keeps what is near it.
`fix2.mjs` is a rough version. It cleared six of the eight windows and still fails
near repeats and turns, on chr4 and at AMY1, some of them new misses.

This is also less to write than a port of graph-fold, which is about 1,200 lines
for the steps alone.

## Measured

From the hosted HPRC v2.1 GRCh38 walk file, with finished 1 kb folds, so the sizes
and times are a floor:

- 5 Mb of the MHC with 4 haplotypes is 1,098,160 steps, 393 folded. Read and fold
  went from 24.7 s, over HTTP, to 0.18 s from local disk. Fetches were 0.7 s of it
- About 7.4 Mb with 8 haplotypes: 3.28 M steps, 2,318 folded. Keeping the pieces
  costs some of that: 5,400 small changes over eight windows of 1,829 steps
- Of 117 variants compared 117 were the same, which shows less than it seems. 93 of
  them are 47 distinct ones from one 5 Mb stretch, with no inversion or repeat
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
- **The header states** the threshold and the fine file's directory hash, as
  ADR 0019's `walks:Z:` does. Without the threshold a reader says "nothing folded
  away" of haplotypes that have up to 2.8 kb folded

## Built from the walk file

- `events` already reads one alone, in 120 s for the genome on one thread. The GFA
  build took 5,404 s. Hosted files with no GFA at hand can then have a coarse one
- A walk needs nothing from the others but where they cut the reference, so two
  passes do. On chr1 that is an estimated 49,000 cuts and under 0.5 GB held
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

1. **chr22 in Node, no Rust,** all haplotypes, line by line: settle the rule for
   repeats and turns, then the size and the misses over random windows. Stop here if
   the rule cannot pass the test above without keeping most of the steps
2. The rule in Rust, held to the trial's output
3. Reading the walk file in path order, on every fixture
4. Names, header tags and gaps, then `build`, the docs and `output-changes.tsv`
5. gfa-tabix takes the coarse file where the fold asked for is its threshold or more

## Not checked

A whole chromosome, HTTP for the coarse file, CHM13, megabase inversions, and what
the JBrowse plugin does with the names above.

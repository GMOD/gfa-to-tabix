# The list of moved copies

```
# Stretches of the reference that this graph has some haplotypes skip although their own contigs have them near by, turned round or further on. A haplotype named here has not lost the stretch.
# graph:Z:c9aa0d5f6907f27c reference:Z:GRCh38
#chrom  start    end      stretch          copies           haplotypes
chr11   5249062  5254035  5249062-5253982  5254009-5254035  HG00097#1 HG00097#2 HG00099#1 ...
```

GRCh38 has two hemoglobin genes side by side here, *HBG1* and *HBG2*, which are
nearly alike. HG00097's first chromosome 11 (`HG00097#1`) has both genes too.
The human graph has it skip 4.9 kb of GRCh38, from the middle of one gene to the
same place in the other, and gives it 4.9 kb of its own 27 bp further on. In the
graph this looks like a deletion and an insertion, and the haplotype has
neither. A program that names deletions reads the line and calls none here in
the haplotypes on it.

## Reading a line

- A haplotype on the line has the stretch near by, or could not be checked. Say
  neither that it lost the stretch nor that it gained the sequence at `copies`
- A haplotype that skips 1 kb or more and is on no line that holds the skip has
  lost what it skips
- A skip under 1 kb was not checked. In a haplotype on no line that holds it, it
  can be a loss or not

A line holds a skip that lies inside `stretch`, and sequence of the haplotype's
own that stands inside one of the `copies`.

| Column | Meaning |
|---|---|
| `chrom` | The reference sequence, `chr11` for the walk file's `GRCh38#0#chr11` |
| `start`, `end` | From the first of the stretch and its copies to the last |
| `stretch` | What is skipped, wide enough for the skip of every haplotype on the line |
| `copies` | Where on the reference the haplotypes have the stretch as sequence of their own, separated by spaces. One that has it turned round in its place has the stretch itself here |
| `haplotypes` | `SAMPLE#HAPLOTYPE` as in the walk file's header, separated by spaces |

Positions are 0-based and half open, as in BED. A copy can be the point between
two bases, `10000-10000`.

## The file

The list is a BED file compressed with `bgzip`, about 100 kB for the human graph,
beside the walk file it was made for. A program reads it whole, so it has no
index.

```
hprc-v2.1-mc-grch38.GRCh38.walks.gz                the walk file
hprc-v2.1-mc-grch38.GRCh38.moved-copies.v1.bed.gz  the list
```

Use no line of a list that does not fit its walk file. It does not fit when

- `graph:Z:` or `reference:Z:` differs from the walk file's header
- it has a sequence or a haplotype that the walk file does not have
- a line is broken, or a stretch does not end after it starts

Without a list that can be read and fits, nobody can tell which skips are
deletions. Say then that a haplotype skips the stretch, and no more.

A walk file for which no list was made is read as it was before there were lists.

In JavaScript, `MovedCopiesFile` of
[@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js) reads the list and
refuses one that does not fit.

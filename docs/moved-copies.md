# The list of moved copies

```
# Stretches of the reference that this graph has some haplotypes skip although their own contigs have them near by, turned round or further on. A haplotype named here has not lost the stretch.
# graph:Z:c9aa0d5f6907f27c reference:Z:GRCh38
#chrom  start    end      stretch          copies           haplotypes
chr11   5249062  5254036  5249062-5253982  5254009-5254036  CHM13#0 HG00097#1 HG00097#2 ...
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
- For a haplotype that skips 1 kb or more and is on no line that holds the skip,
  no copy was found. Most of these have lost what they skip, or have it there
  with its size changed, as the graph shows. A few have a copy further away than
  the program looks (see [Who is on the list](#who-is-on-the-list)), so being off
  the list is no proof of a deletion. Look first whether another contig of the
  same haplotype walks the stretch: the walk file shows that, so the list does
  not name it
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

## Who is on the list

A program asks each haplotype's own contig, in two steps. It names a haplotype
when sequence of its own near by holds 80% of the stretch and it has as many
copies of that as the reference. For all others it counts how much of the
stretch the contig has and how much the reference has, both between the same two
marks, one on either side of the stretch.

- A mark is a word of 31 bases that the reference and the contig each have once
  near by, at a base where the graph has the contig walk the reference
- Marks are looked for up to 100 kb outside of the stretch, and up to 500 kb
  where there are none
- A stretch of 20 kb or more that seems lost is counted once more between marks
  up to 500 kb outside, because large ones are moved further

A haplotype has lost the stretch when it is short of half a copy or more and has
under 70% of the words that the reference has in this stretch alone. The second
count of a large stretch goes by the amount only.

A contig can skip several like stretches and have fewer pieces of its own like
them. Each piece then makes up for one skip, the one it fits best, and the other
stretches are lost.

A haplotype that could not be checked, because its assembly has a gap there or
it has no marks, is on the list too.

The program is
[movedCopies](https://github.com/GMOD/jb2hubs/tree/main/website/pangenome-config/movedCopies)
in jb2hubs.

## The file

The list is a BED file compressed with `bgzip`, about 200 kB for the human graph,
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

Without a list that can be read and fits, say that a haplotype skips the
stretch, and no more.

A walk file for which no list was made is read as it was before there were lists.

In JavaScript, `MovedCopiesFile` of
[@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js) reads the list and
refuses one that does not fit.

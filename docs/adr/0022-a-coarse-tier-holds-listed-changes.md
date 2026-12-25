# ADR 0022: A coarse tier can hold large changes its graph has no link for

- **Status:** accepted, 2026-12-21. An independent review of the design ruled go
  with changes, all made here
  (`ada:~/claude-scratch/coarse-concept-1221/final-review/`). The owner gave the
  go-ahead on that condition
- **Decides:**
  - `fold --add <list>` adds listed changes to the graph before the fold, and
    `fold --drop-n-skips` takes out links over reference at least half N
    ([fold](../subcommands.md#fold)). A tier is `fold(graph, list)` and nothing
    else
  - **no format changes.** An added link is a link row like any other. The
    tier's rows, tags and header are the index's
  - a listed change is a skip or an inversion, made of links alone. A change with
    sequence of its own is not listed: its node would need a contig and
    coordinates that no list states
  - the hosted tiers' lists are committed
    (`scripts/coarse-tier-lists/`), a source on every line. A source is a callset,
    a publication or an assembly made apart from the graph. The graph's own VCF is
    none
  - the fold itself, held byte for byte to bandage-core's, does not change
- **Does not decide:** marks a track draws from an events file
  ([ADR 0019](0019-an-events-file-beside-the-walk-file.md)). They carry haplotype
  counts and changes with sequence of their own, which a tier does not

## Why

A minigraph graph holds an inversion only where its two ends aligned. The hosted
human tier lacked 8p23.1 and 17q21.31, and the fly's lacked In(2L)t and
In(3R)Payne, though haplotypes in each graph carry them. It drew 22 assembly gaps
as deletions.

Building the tier from the haplotypes' walks alone was tried and turned down: of
the 194 inversions of 50 kb or more it gave in human, mouse, fly and Arabidopsis,
other evidence contradicts 56, 46 of them in mouse.

An `inverted` row kind in the events file was drafted, reviewed and audited for the
same inversions (`ada:~/claude-scratch/inverted-audit/`), and is not needed: a list
adds them with no new row for a reader to learn.

## What a listed change has to show

- **An inversion:** an outside record it overlaps by 0.8 or more both ways, or an
  independent assembly of the strain; no record graded weak; and carriers that run
  reversed over at least half of it. 29 human, 4 mouse and 2 fly inversions do.
  Mouse chr6's 58 Mb inversion in C3H/HeJ is left out until its far end is settled:
  the walk's reversed run stops at 107.6 Mb, where the pair of ends says 120.8
- **An assembly has to join the DNA outside an end to the DNA inside it.** Most of
  these inversions end in two reversed copies of one repeat, and a contig that stops
  in a copy fits a genome with no inversion as well. A contig through one end is
  enough. So are two contigs that meet in a copy, where they overlap exactly and
  differ from the other copy, as DBA_JAX's do at mouse chr3's right end: the last
  1,204 bp of one are the first of the other, and 18 bases off the other copy.
  Mouse chr17:7,402,936-8,160,652 came off the list for want of either on 2026-12-25.
  Four of the graph's genomes hold it, and every contig of the three outside
  assemblies stops in the repeats
- **A skip:** a long-read call (HGSVC2, HGSVC3, dbVar nstd248) it overlaps by 0.8,
  or a short-read one by 0.98: gnomAD-SV v4.1, or for human chr11's a 1000 Genomes
  call in dbVar. 34 of 53 candidates do, against 3 of 2,650 placed at random
- **An inversion's ends, two rules** (2026-12-25), each give or take the 1 kb by which
  the list gives an end as a neighbouring change's:
  - **where the carriers turn.** The end lies between the last base they read forward
    and the first they read backwards, and no more than half of them read against it. A
    carrier that aligns near neither side isn't against it. Every inversion on the three
    lists meets the rule. `scripts/check-list-ends.sh` reads it from the walk file
  - **one place in both copies.** Where two reversed copies of a repeat hold the ends,
    they swap at one place, so the two ends are the same place in each. A line names its
    copies, 23 of human's 29 and mouse chr3's, or says why it has none.
    `scripts/check-list-sources.py` checks it

  The first alone passes an end far out where no carrier aligns: human chrY's ran through
  the centromere for that, and chr17's 246 kb past its repeat. The second alone passes
  two ends moved in or out together. A rule of 5% of the length and 10 kb was tried for a
  day and dropped. It never asked whether an end fell short, and passed chr8's, 229 kb in
- **Where the source and the carriers differ, the carriers.** Their turn is the place in
  this graph's genomes, and a source's can be a consensus or an optical map's

## What it costs

A tier is no longer its graph alone. A listed change shows zoomed out and is absent
once the fine index takes over. The track's description says so.

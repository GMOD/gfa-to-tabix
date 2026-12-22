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
  reversed over at least half of it. 29 human, 5 mouse and 2 fly inversions do.
  Mouse chr6's 58 Mb inversion in C3H/HeJ is left out until its far end is settled:
  the walk's reversed run stops at 107.6 Mb, where the pair of ends says 120.8
- **A skip:** a long-read call (HGSVC2, HGSVC3, dbVar nstd248) it overlaps by 0.8,
  or a gnomAD-SV v4.1 deletion by 0.98. 34 of 53 candidates do, against 3 of 2,650
  placed at random

## What it costs

A tier is no longer its graph alone. A listed change shows zoomed out and is absent
once the fine index takes over. The track's description says so.

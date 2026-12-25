# ADR 0023: A departure says how many of its missing bases are N

- **Status:** accepted, 2026-12-24
- **Decides:**
  - format 8 gains two later additions: `nBp:i:` at the end of a `departure`
    row, how many of the bases in `missingBp` lie in the assemblies' runs of
    N, and `nRuns:i:` on the `#walks` line, how many runs the writer read
  - the writer takes the runs as a BED file, `--walks --gaps`. The GFA
    carries nothing
  - a reader joins nothing across a departure that has `nBp`, and calls no
    change there
  - the rule for later additions says a reader that ignores one draws what it
    would without it. It said such a reader draws nothing false, which an older
    reader of this tag does
- **Rejects:** a rule in the viewer alone; one statement for the whole file; a
  yes in place of the count; a name for each piece of a contig; `missingBp`
  as `.`; stopping the walk further from the run
- **Applies** [ADR 0016](0016-format-8-is-frozen.md)'s route for later
  additions

## Context

- **A viewer joins a contig across a short `missingBp`,** since in HPRC's
  file those bases are a rare allele the graph left out. In a scaffold they
  can be a run of N, which says nothing of what lies there
- **So reference is drawn as deleted that is not.** In the mouse file, 974
  breaks across a run of N are drawn as deletions of 10 kb and over, in a view
  400 kb wide
- **Nearly all are false.** 76 are in the two C57BL/6 assemblies, the
  reference's own strain, and run up to 32.7 Mb. A second assembly of the same
  strain can check 155 others: it confirms the deletion in 1, has the reference
  unbroken in 107, and has something else or does not align in 47. The same
  check confirms 47% of the deletions several strains share, so about 2 of the
  155 are real

## What was measured

Mouse, 18 assemblies, 9,620 runs, walk file of 50.05 MB:

- 9,144 of 152,474 departures get the tag. The file grows by 0.11 MB, 0.2%
- With the two tags taken off, every row is the same byte for byte
- `@gmod/gfa-tabix` 14.4.2 and the viewer hosted on 12-24 read and draw the
  tagged file as they do the untagged one
- **A gap's length changes nothing.** With every gap in the file made 20 kb
  longer, the graph drawn, the changes named and the calls made are the same in
  each of 2,227 windows beside one
  ([gap-length](../walks-container/checks/gap-length/compare.mjs)). A reader
  that joins the two sides fails this in nearly every window

## Alternatives rejected
<!-- record -->

- **A viewer rule on size.** Of the 1,439 forward breaks, `missingBp` of 500 or
  less takes in 442 with N and 372 without. No cutoff on it, on the skip, or on
  the two together parts them
- **One statement for the file, that breaks are never joined.** It would end
  1,505 more whose bases are known
- **A yes.** The same bytes, and a count can be checked against the list and
  tells a reader of the hover that 100 is a placeholder
- **A name for each piece.** Older readers would draw it right, but `path` and
  `hapStart` would name nothing in the assembly
- **`missingBp` as `.`.** It breaks an integer column and loses a known length
- **Stopping the walk further from the run.** It takes out 114 Mb that aligns

Six reviewers wrote a design of their own before reading this one. All six put a
mark on each break, five with a count, and all six accepted the format's
section on it.

## Consequences
<!-- record -->

- **An older reader still draws the deletion.** The tag makes nothing worse there
- **`nRuns` does not show that a list covers every assembly.** One that misnames a
  haplotype's contigs leaves it untagged. The writer names such haplotypes
- **Breaks with no N are drawn as before.** Many of those are likely false too,
  but some are real, so ending the walk there is no fix
  ([todo](../../agent-docs/todo/breaks-with-no-gap-drawn-as-skips.md))

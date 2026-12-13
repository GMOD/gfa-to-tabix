---
name: graph-walks-coverage-varies-with-read
description: One haplotype's passedTwice and covered stretches differ between a window's read and a wider read (chr16 HG00232#2, chr22 HG01993#2), so a place can be called at one zoom and not another; and the page's second reads stop after one try, leaving haplotypes "not read whole" that one more read would hold.
metadata:
  repo: graph-walks, jb2hubs
---

# What a read calls depends on how far it reads

- Found triaging the first full claims sweep, 13 December
  (`claims-sweep-first-full-run.md`); reads in `ada:~/work/agent-pagetruth/`
- HG00232#2's `passedTwice` starts at 14,934,884 in the read of
  chr16:14,932,805-14,952,805 and at or before 14,928,651 in a wider read
- HG01993#2 has 18,659,564-18,776,026 outside `covered` in the read of
  chr22:18,707,622-18,807,622 and inside it in a wider read
- Not diagnosed: whether this is a budget (abridged walks) or a fault. A
  place in such a gap is called at one zoom and not another
- jb2hubs' second reads, one per edge, stop where the second read joins a
  run further out: 23 haplotypes at chr18:15.56 Mb and one at chr17:26.59 Mb
  are "not read whole" that one more read would hold. True as stated, lost
  coverage

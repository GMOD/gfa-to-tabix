---
name: walk-file-cannot-say-a-gap
description:
  A walk file states how many bp a contig has between two of its lines, not that they are a run of N of no known length, so the viewer bridges a short one and draws the reference it passes as a deletion, up to 284 kb in mouse.
metadata:
  repo: gfa-to-tabix, bandage-core
---

# A walk file can't say that a contig is broken at a gap

`from-gaf --gaps` ends a W line at a run of N that an indel lies beside. The writer
gives the departure between the two lines the run's length as `missingBp`, 100 bp or
less for 3,344 of mouse's 9,620 runs. bandage-core's `foldedEndKind` (`src/threadFold.ts`)
ends a walk where `missingBp` is at least the fold, 10 px of reference, and otherwise
takes the contig to run on. So the deletion beside the gap is drawn as before:

- chr19:39,767,671-39,971,170, 203 kb, FVB_NJ, 122 bp missing. Another FVB_NJ
  assembly has the reference there
- chr13:120,264,402-120,505,940, 242 kb, 140 bp missing

Counted 12-24 on the rebuilt mouse walks, by changes of 10 kb and over that another
assembly of the same strain covers (4 strains, 6 chromosomes), drawn where the fold is
3.6 kb, a view 400 kb wide:

| | live | with `--gaps` |
|---|---|---|
| insertions at a gap that it lacks | 287 | 2 |
| deletions at a gap where it has the reference | 214 | 64, of which 59 are bridged |
| changes it has too | 412 | 395 |

Another 278 it contradicts are not at a gap. Their cause is not traced.

The same join draws `skips 59.6 Mb` at chr6:20,152,600, between two alignments of one
contig 418 bp apart.

**The viewer can't tell alone.** HPRC's walks leave out rare nodes, so there a short
`missingBp` beside a long skip is a real deletion.

**Stopping the walk further from the gap is no fix.** It has to leave out as many bp
as the deletion skips: 114 Mb of sequence that aligns well, over the 18 assemblies.

The fix is a format change: a departure that says its missing bp are a gap, which a
reader never bridges. `from-gaf` knows which they are. The GFA between it and
`--walks` has to carry it too. Scripts: `split2.py` and `breaks.py` in
`ada:~/claude-scratch/tier-fix-1224/scripts/`.

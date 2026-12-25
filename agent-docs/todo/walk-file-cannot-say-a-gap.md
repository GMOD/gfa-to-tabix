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

## Design, for the owner to decide

`gfa-to-tabix <gfa> --walks --gaps gaps.bed` ends a `departure` row with the tag
`gap:i:1` where the bases it counts in `missingBp` hold a run of N. The BED file is the
one `from-gaf --gaps` takes. A reader ends the walk there at every zoom, and says "a gap
in the assembly, length unknown" on hover.

- **It is a later addition, not a new format.** Readers ignore a tag they don't know, so
  a file with it draws in an older reader as it does now, and no hosted file has to change
- **What it removes in mouse:** 59 of the 64 deletions at gaps above. Over the whole
  file, 1,002 of the 2,507 skips of 10 kb and over drawn across a break in a view 400 kb
  wide. The other 1,505 hold no N: they are where one alignment ends and the next starts
- **What it costs:** 8 bytes on each of 9,144 departures, before compression, in a file
  of 50 MB
- **The GFA needs nothing.** The writer reads the BED file, so a graph from
  Minigraph-Cactus or pggb can use it too
- **Three places change:** `--walks`, @gmod/gfa-tabix's departure, and bandage-core's
  `foldedEndKind`. An events file needs none, since its reader draws no row with
  `missingBp` above 0

Rejected: a larger `missingBp`, which is a false number; a contig name for each piece,
which no longer names a sequence in the assembly; and stopping the walk further from the
gap, above.

Not known: how much it removes in other species, whose N are not listed. Before it is
built it gets the three fresh reviews a format change gets, on whether it is needed and
on the tag.

Scripts: `split2.py`, `breaks.py` and `gaptag.py` in
`ada:~/claude-scratch/tier-fix-1224/scripts/`.

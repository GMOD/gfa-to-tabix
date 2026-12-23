---
name: contig-direction-in-walk-files
description: A walk file (or a file beside it) could state how many bp each contig reads along and against each reference sequence, so a viewer can tell a contig stored back to front from a larger inversion and count an inversion's carriers exactly. Parked on 2026-12-23 for want of a reader who needs it, not declined; the triggers that would reopen it are listed.
metadata:
  repo: gfa-to-tabix, gfa-tabix, bandage-core
---

# State which way each contig runs

Raised 2026-12-23 while fixing bandage-core's inversion labels. Colin: not now
doesn't mean ruled out, and a format change is fine, ideally not a breaking one.

## The problem

Inside one window, a haplotype that reads everything backwards is either a
contig stored against the reference or a carrier of a larger inversion. Nothing
in the window tells them apart.

bandage-core's branch `agreed-count` therefore prints "inversion, N hap." only
where as many haplotypes take the drawn links as read the stretch backwards, and
else the word alone. Of 177 hosted windows, picked in earlier inversion work and
not at random, 58 showed a count under 39.0.0, 9 of them wrong; under the branch
37 do, none found wrong. About 12 right counts are the price. At GRCh38
chr5:70.64-70.66 Mb, 203 of 356 have the stretch inverted and the label can't
say so.

## Why it waits

- **Few would read it.** jb2hubs draws the word with no count and lists an
  inversion's members in its rows, and the plugin's hover names who reads a node
  backwards. No user has asked, and [ADR 0011](../../../docs/adr/0011-format-7-is-frozen.md)
  and [ADR 0016](../../../docs/adr/0016-format-8-is-frozen.md) want an issues-log
  entry from one
- **Few contigs are stored so.** On the hosted graphs, by 12 windows of 20 kb a
  chromosome: both haplotypes of one dog, MexicanWolf, one rice accession,
  Changxianggeng1813, one Arabidopsis accession, 85-3, and no fly. The 8 human
  contigs found, all on chr9, were judged by one window at 40.4 Mb, and the two
  looked at more closely run both ways

## What would reopen it

- A user who needs the count on the drawing
- A second use of contig direction. jb2hubs' `turnedContigs`
  (`website/src/pangenome/pangenomeWalkCut.ts`) already guesses it window by
  window; a drawing it gets wrong would be the strongest case
- Hosted or users' own graphs where many assemblies are stored backwards, as
  draft assemblies may be

## The shape, if it is built

- **Bp along and bp against, per contig and reference sequence**, not a list of
  backwards contigs: 813 of 10,307 sampled human contigs had windows that voted
  each way, and a list hides them. A reader can then decline to call one
- **State what it covers**, since a missing line can't mean none
- **It wouldn't settle everything.** A contig that lies wholly inside an
  inversion still looks like one stored backwards

| Where | For | Against |
|---|---|---|
| A file beside the walk file | Walk and events files keep their bytes | One more file to host and pair (`side-file-pairing-rule.md`) |
| A `#` line in the directory | Where [ADR 0018](../../../docs/adr/0018-a-length-line-in-the-directory.md) put lengths | Breaks the pairing with an events file |
| A header line | One file | Breaks that pairing too, and moves the data file's bytes |
| Worked out by the reader, 12 windows a chromosome, once | No format change, and works on files already hosted. 0.14 MB at dog chr18, 0.40 MB at human chr1, 3.2 MB in 1.6 s at chr9 | Thin: one window decided the 8 on chr9 |

**None of these breaks a released reader.** A new header line, a new `#`
directory line and a file beside were each ignored by gfa-tabix 10.1.0, 13.4.0,
14.2.2 and 14.4.1, by `gfa-to-tabix events` 6.3.0 and by the checkers tried. An
extra field on a sequence's own directory line is refused by all of those
readers.

**What does break is an events file's pairing.** A header or directory line
changes the directory's hash, and the old events file then fails with
`EventsPairingError`. HPRC hosts one.

## Not chosen

- **Turning such contigs round** when the graph or the walk file is built: it
  changes their coordinates
- **A label "read backwards by N"**: true, but dog chr23:16.36 Mb would say 3
  where 1 carries the inversion, and chr5:20.69 Mb 0 where 2 do

---
name: contig-direction-in-walk-files
description: A walk file (or a file beside it) could state each contig's bp read along and against each reference sequence and where its two ends lie, so a viewer can tell a long contig stored back to front from a larger inversion and count an inversion's carriers. Not a list of backwards contigs, which denies real inversions on fragments. Parked on 2026-12-23 for want of a reader who needs it, not declined; the triggers that would reopen it are listed.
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
- **Few long contigs are stored so on the hosted graphs.** Over whole contigs of
  10 Mb or more, more than 0.9 of the bp read against the reference: 54 of 972
  in dog, 5 of 564 in rice, 2 of 132 in Arabidopsis (contigs of every size), none
  of 145 in fly and none of 12,437 in human. In dog most are the two haplotypes
  of MexicanWolf, and chr27 and chr32 have 8 of 25, probably since canFam4 turned
  both round from canFam3.1. Zero in human means someone oriented them upstream,
  which users' own assemblies won't have had

## What would reopen it

- A user who needs the count on the drawing
- A second use of contig direction. jb2hubs' `turnedContigs`
  (`website/src/pangenome/pangenomeWalkCut.ts`) already guesses it window by
  window; a drawing it gets wrong would be the strongest case
- Hosted or users' own graphs where many assemblies are stored backwards, as
  draft assemblies may be

## The shape, if it is built

**Not a list of backwards contigs.** A majority vote calls a contig that lies in
an inversion stored back to front, and so takes a carrier away with more
confidence than a window has:

- Correctly stored long contigs cut into 1 Mb pieces and voted on: 48-95% by
  genome of the bp in inversions of 100 kb or more falls in pieces the list would
  name, and 96-99% at 100 kb. Draft assemblies are such pieces
- 252 hosted human contigs would be listed, median 108 kb. At least 158 lie where
  five or more long, forward contigs read backwards too, as HG02523#1
  JBHDTT010000047.1 does, 55 kb inside 8p23.1
- Real inversions fill the middle: fly GUM_HiFi chr2L reads 0.454 of its bp
  backwards (2.68-12.67 Mb), and human HG01784#1 JBHDXH010000019.1 0.378

**Store numbers, and let the reader decline.** Per contig and reference
sequence: bp read along, bp read against, and the reference offsets of its first
and last placed bases in path order. A reader calls a contig inverted in a window
only where its two ends lie on opposite sides of the window and it reads against
that direction. Tried offline at six known sites, this gave the counts expected
but left 4 haplotypes undecided at chr5:70.64 Mb, 2 at 8p23.1 and one dog. It is
weak under 10 Mb.

**It doesn't separate nested inversions.** 30 of the 32 rice haplotypes that read
chr6:15.00 Mb backwards carry a larger one, 13.3-18.5 Mb, so a count there is
mostly of that. Which way a site is inverted, against the reference or against
what lies beside it, is also a choice: ShibaInu_2026 at dog chr8:67.45 Mb is
forward against canFam4 and turned against its own flanks. State what the file
covers, since a missing line can't mean none.

| Where | For | Against |
|---|---|---|
| A file beside the walk file | Walk and events files keep their bytes | One more file to host and pair (`side-file-pairing-rule.md`) |
| A `#` line in the directory | Where [ADR 0018](../../../docs/adr/0018-a-length-line-in-the-directory.md) put lengths | Breaks the pairing with an events file |
| A header line | One file | Breaks that pairing too, and moves the data file's bytes |
| Worked out by the reader, 12 windows a chromosome, once | No format change, and works on files already hosted. 0.14 MB at dog chr18, 0.40 MB at human chr1, 3.2 MB in 1.6 s at chr9 | 12 windows never saw about 3,170 of 13,475 human contigs, and the 8 it called backwards on chr9 rest on one window in an inverted repeat |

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

---
name: jb2hubs-page-review-leftovers
description: What the 9 December reviews of jb2hubs' pangenome page left open, each agreed by page and checker: the first row's joining rules and wording, runs near the window's edge and the second read's limits, the same-length grey outline's look and its unbuilt VCF check, and wording a first-time reader stumbled on at chr1:146,949,995-146,999,994.
metadata:
  repo: jb2hubs
---

# Leftovers from the 9 December page reviews

## The first row, "No change of 1 kb or more"

- In the first row though 1.2 kb is gone or replaced: 600 bp replaced by
  600 bp twice 10 bp apart; a 600 bp deletion 10 bp from 600 replaced by
  600; a 600 bp deletion beside under-50 bp deletions totalling 520 bp
  (same-length stretches never join each other or a neighbouring deletion,
  and size classes never join; by reading the code)
- A haplotype unaligned over a stretch most others are also unaligned to is
  in the first row (`walkedByMost`)
- One run, two windows: 1.2 kb replaced by 1.1 kb with 700 bp replaced by
  100 bp 30 bp on reads "1.2 kb replaced by 1.1 kb" where the window holds
  both and "1.9 kb replaced by 1.2 kb, starting before this window" where it
  touches only the second
- The spoken headline divides by placed haplotypes including those not read
  whole (79% where up to 84% is true, on a hand-built input)
- "Every haplotype read in full here has a change of 50 bp or more": the rows
  say "not read whole", and "read" suggests sequencing reads
- Summed runs that may be misread: a 950 bp inversion with a 60 bp insertion
  10 bp on reads "~950 bp replaced by 1 kb"; chr22:50.79 Mb has 143 newly
  listed runs such as 65 bp replaced by 53 bp in two pieces
- Checker: `first-row` restates the page's rule in separate code; haplotypes
  in "in no row above" are held only by `row-members`

## Changes crossing the window's edge (second read, release 20261209T205301Z)

- A run inside the window within 50 bp of the edge: neither page nor checker
  looks for a joining piece just outside (from reading the code, not run)
- A window ending in the 20 bp between GSTM1's deletion and its copy says
  "the deletion alone: 388"; the checker is green. The same for a window
  whose end falls between a same-length pair's parts where the run is not
  read whole
- `inPanel` text still goes out in the known-alleles GFF3
  (`pangenomeKnownAlleles.ts:189`)
- HG03521#2 at chr1:109,690,001-109,835,000 and chr1:109,545,001-109,690,000:
  its run spans the 18.4 kb deletion but its parts delete 36.9 kb, and its
  second read does not hold it whole, so the card gives no total there
- The bound is 75 kb: a 92 kb deletion (HG01943#2, chr2:242.06 Mb) and a
  183 kb change stay "not read whole"
- Plants `edgenarrow`, `cardpast`, `copyanywhere`, `nowalked` have no real
  window; a haplotype with two contigs meeting within 50 bp of a run's end
  could pass the walked-past test on the other contig's coverage (unrun)
- chr1:146.96 Mb at 25 kb: the panel's cap of 7 rows puts a row of 13 in
  "in no row above" now that five larger rows are read whole
- gfa-tabix sums small pieces at one site that the page lists apart: count
  it on the 27 windows

## The same-length grey outline ("about the same length here, sequence not compared")

- Look: before the key it reads as an empty frame, and a lit row's marks and
  the graph's gene box are outlines too; a faint fill inside the border was
  suggested. Any change of look is shown to the owner first
- Thin marks: with a 2 px border, a mark under about 5 px is a dark sliver
  unlike its key swatch (same-length changes of 50-100 bp in windows under
  25 kb)
- A pair's outline can cover up to 49 bp the haplotypes keep
- An insertion made of many small pieces pairs and its hover gives one place
- "About the same length" spans roughly a tenth (1,050 and 1,149 bp both
  read "1.1 kb")
- Pages without walk files use a three-figure test for the outline; unviewed
- The planned check of pair rows against the raw VCF's genotypes
  (`~/src/walks8-evidence/pairs-plan-20261209/vcfpairs.py`) is not in the
  gate; evidence for GSTM1, C4 and chr1:146.95 Mb is in that folder
- C4's deletion and insertion 12 kb apart stay two changes; both expert
  seats read them as a rotation by one module
  (`../ideas/waiting-on-a-call/jb2hubs-expert-seats-review.md`)

## Wording a first-time reader stumbled on (chr1:146,949,995-146,999,994)

- "4 not read whole here": suggested "4 with a change cut off at the window's
  edge"
- Three rows start "5.63 kb" or "5.18 kb replaced by…" and truncate before the
  part that differs
- "114 bp replaced by 14.2 kb +2 more" draws a red deletion that neither the
  name nor the hover names
- The merged-row hover "{n} versions grouped here, not identical in
  structure" says little: suggested "{n} forms that read the same are
  counted together"
- "{n} has a structure here that fewer than 1% share" (reading sentence, no
  floor stated): held between 0 and 1 at chr5, seen on no real window
- The share in no row is 40% at this window after rows merge by name

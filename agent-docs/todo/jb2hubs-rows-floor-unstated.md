---
name: jb2hubs-rows-floor-unstated
description: The pangenome page's rows and headline leave out changes under a floor that grows with the window (50 bp under 25 kb, 1 kb to 300 kb) and never say so, so a haplotype with a 541 bp change is put in the "GRCh38's structure" row of a 40 kb window.
metadata:
  repo: jb2hubs
---

# The rows' floor is unstated

The page reads its forms at graph-walks' `autoFloor` (`structuralForms.ts`:
50 bp under 25 kb, 1 kb to 300 kb, 10 kb past it). A change under the floor
makes no mark, and jb2hubs' `unmarkedChanges` restates only departures with a
side of 1 kb or more. The haplotype then sits in the row labelled "GRCh38's
structure" and counts toward the headline's "{share} of haplotypes here have
GRCh38's structure". Nothing on the page names the floor; its graph caption
("Differences under 1 kb are left out.") is about the drawn graph only.

- chr5:170,834,078, HG00097#1: its walk replaces 17 bp with 555 bp. Read over
  170,814,221-170,834,221 (20 kb, floor 50 bp) the row says "17 bp replaced by
  516-620 bp"; doubled to 40 kb (floor 1 kb) it is in the reference form with
  430 others, shown as the "GRCh38's structure" row.
- The gate's `row:reference-floor` family counts these: a haplotype a row
  gives the reference's structure while another read of the same place shows
  it a change under this read's floor.

## Proposed fix

- State the floor beside the rows whenever it is over 50 bp, in the words of
  the graph caption ("Differences under 1 kb are left out."), and scope the
  reference row's label and the headline to it.
- `claims-sweep/hubs.mjs` reads the headline for the floor sentence
  (`statesFloor`); if the sentence goes elsewhere, read it from there too.
- A visible change: BEFORE/AFTER first.

---
name: jb2hubs-edge-read-leftovers
description: What a 9 December review of jb2hubs' second read for changes crossing the window's edge (live in release 20261209T205301Z) left open: a run inside the window within 50 bp of its edge is never checked for a piece just outside that would join it; "the deletion alone" assumes the copy's place is in the read; a hand-written panel count still reaches users through the known-alleles GFF3; HG03521#2 stays not read whole at GSTM1's cut windows; four plants are proven only on hand-built cases.
metadata:
  repo: jb2hubs
---

# After the second read for edge-crossing changes

- A run inside the window within 50 bp of the edge: neither page nor checker
  looks for a joining piece just outside (from reading the code, not run)
- A window ending in the 20 bp between GSTM1's deletion and its copy says
  "the deletion alone: 388"; the checker is green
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

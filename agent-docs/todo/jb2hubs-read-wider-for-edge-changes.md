---
name: jb2hubs-read-wider-for-edge-changes
description: On jb2hubs' rows-as-written page a change that crosses the window's edge is written whole only where the walk is read 50 bp past its far end; the reader reads 1 kb either side of the window, so at chr7:73.08 Mb 386 of 462 haplotypes are "not read whole here" for a 28 kb deletion starting 1.5 kb before the window. A second, wider read over the crossing runs (the read the checker already makes) would put them back in a row; also the allele card leaves out carriers whose change starts before the window.
metadata:
  repo: jb2hubs
---

# Read wider where a change crosses the window's edge

- chr7:73,076,775-73,126,774: 386 not read whole; chr2:242.0 Mb 115;
  chr1:146.96 Mb at 25 kb 256; chr7:73.09 Mb 392
- With the wider read the chr7 row would read "28 kb deletion, starting
  before this window", about 381 haplotypes
- Bound the read (a change can run 90 kb past the edge: HG01943#2 at
  chr2:242.0 Mb shifted right); past the bound the haplotype stays "not read
  whole"
- The allele card: 40 carriers whose deletion is read whole but starts
  200 bp before the window are not counted (synthetic, from a 9 December
  review); its "an insertion of a copy beside it alone" label is given to
  any similar-sized insertion in the allele's span
- gfa-tabix sums small pieces at one site that the page lists apart: 40
  haplotypes with 30 bp insertions 100 bp apart read "ins 60bp" in its forms
  and "GRCh38's structure" on the page; count this on the 27 windows

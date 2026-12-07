---
name: jb2hubs-carriers-vary-with-sites
description: A jb2hubs change's count of carriers, and a haplotype's change size in a hover, still differ between zoom reads where the read's sites differ, as the count is of placed haplotypes whose own sides at the change's site make it, and a site's span and summing depend on the read. Printed only through the headline's lead share; 50 count claims and 128 name claims over the 480 windows.
metadata:
  repo: jb2hubs
---

# Carriers and sizes vary with the read's sites

On jb2hubs zoom-claims a change's carriers are the placed haplotypes whose own
sides there (`sidesAt`) lie within 50 bp or a tenth of the change's. Both
inputs depend on the read:

- chr17:26,617,101-26,667,101: "2.38 kb deletion" 130 at 50 kb, 134 shifted
  and doubled.
- chr7:157,729,977-157,749,977: "1.46 kb replaced by 1 bp" 0 carriers at 20 kb
  and 48 at 40 kb, and HG00128#2's hover reads 1.46 kb at one and 1.4 kb at the
  other, its site summed under 1 kb at one floor and read as one run at the
  other.
- chr16:14,932,805-14,952,805 and chr22:18,707,622-18,807,622: insertions of
  57 bp and 1.69 kb, 79 against 67 and 105 against 84.

The count prints only as the headline's "in N% of haplotypes aligned there".
Counting a change by its own place and sides, read once over the change's
span rather than the read's site, would make it the same at every zoom.

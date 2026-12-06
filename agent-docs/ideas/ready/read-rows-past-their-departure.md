---
name: read-rows-past-their-departure
description: Under laneRibbons neighbours a row's read stops where its walk leaves the window's reference range, so two rows that walk on into shared nodes elsewhere draw no ribbon there. Reading each departing row on would let those ribbons be drawn, at the cost of a second read per departing row.
metadata:
  repo: jbrowse-plugin-graphgenomeviewer
---

# Read rows past their departure

- Under `neighbours` a row's walk is read from the cut for the window's reference range, so the read stops where the walk leaves that range. Since the row-ends change, the row draws nothing past that point.
- At DEFB (chr8:7,880,000-7,960,000) HG01123#1, HG02055#1 and HG01960#1's second piece leave GRCh38 at 7,916,670 and rejoin it at 12,338,567, 4.4 Mb away. They share every node there in a read of that range.
- Reading each departing row on, from its departure's rejoin position, would let the ribbons between those rows be drawn across.
- The cost is a second read per departing row, at a reference position the window does not hold.
- The roughly 15 kb each of those rows walks between leaving and rejoining is sequence between two of the contig's W lines, which the graph does not hold, so it could never carry a ribbon.
- The row-ends change that came of the diagnosis is jbrowse-components bf00cd035e and plugin 7b05dd20; the walk steps past the stop are read by `lambda:~/src/row-ends-scripts/ends.mts`.

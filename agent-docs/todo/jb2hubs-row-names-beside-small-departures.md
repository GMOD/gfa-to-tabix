---
name: jb2hubs-row-names-beside-small-departures
description: A jb2hubs row names a change by the run its form's site states (an 18.8 kb insertion) while some members' own departures there also replace a few bp beside it (11 bp replaced by 18.8 kb), so "insertion" or a stated range is false of them. The claims sweep's row:size and row:size-ends find 466 claims over four windows.
metadata:
  repo: jb2hubs
---

# Row names leave out a member's small departures beside the change

The forms route of the claims sweep (`results-20261207-forms.tsv`) holds each
row's change, as its hover names it, to each member's own departures: an
insertion or deletion only where the other side is 0 bp, and each end of a
stated range some member's own size.

- chr11:61,154,047-61,204,047 (PGA): "18.7–18.8 kb insertion" merges a form at
  61,240,331 and one at 61,240,716 whose members run 18.8 kb of their own and
  skip 11 bp beside it; HG01969#1's own change is 11 bp replaced by 18,836 bp.
- chr2:2,175,866-2,275,866: "20–21 bp replaced by 960–990 bp", where
  HG00099#2's departures at the site sum to 26 bp replaced by 1,160 bp.
- chr2:64,275,430-64,375,430 and chr4:189,705,349-189,755,349: the same, and
  range ends no member's size.

Found on jb2hubs main of 7 December, where `sidesAt` summed a site up to 1 kb
wide and took one joined run at a wider one. jb2hubs b5ee72f (9 December)
removed `sidesAt` and writes a walk page's rows from each member's own
changes; `rangedName` still names a row by its spread
(`pangenomePanels.ts:205`). Rerun the forms route's `row:size` and
`row:size-ends` on these four windows: if they pass, this todo goes; if not,
decide which reading a row names and make page and sweep use it.

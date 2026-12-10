---
name: structural-forms-after-13-4
description: What @gmod/gfa-tabix 13.4.0 (released 9 December 2026: rare states that agree closely stand together, one place within a join, a small change across a window edge keeps its call) left open in structuralForms: which rare states stand depends on which haplotypes are left over, inversions of one span and different nets can stay rarer, and promoted-state membership is findable only through the forms.
metadata:
  repo: graph-walks
---

# After the rare-state release

- A state can regroup when the set of left-over haplotypes changes: with 4
  inserting 9,200 bp and 4 inserting 10,900 all eight are `~`; one more at
  10,000 makes "ins 10kb" of 9; one more at 9,200 makes "ins 9.2kb" of 6 and
  sends the four at 10,900 to `other`. The plugin reads forms once per pinned
  window and jb2hubs does not read states
- Two haplotypes inverting 5 kb with net +900, two with net -900 and two
  inverting 5.1 kb all stay `~` at a 1 kb floor, though an inversion keys on
  its span
- `unstood`'s stated-carrier test is looser than the library's (any carrier
  with equal net and kinds, against the median one)
- At LPA the plugin's "rarer" row went from 5% to 4% and "other forms" from
  52% to 53%: haplotypes that left `~` went to `other`, not to a named row
- Related: `structural-forms-kind-flip-rarer.md`,
  `structural-forms-read-alike-twins.md`

---
name: structural-forms-kind-flip-rarer
description: structuralForms calls one change rarer where its carriers split by kind: 3 haplotypes inserting 9,400 bp at a point and 3 replacing 2 bp by 9,402 bp there key `+9400` and `r+9400`, neither fits the other, and all six land in one `~` form though six make the change; found reviewing graph-walks branch rare-states (5fb9185), which pools rare states of one kind only.
metadata:
  repo: graph-walks
---

# A change split by kind is still called rarer

- Input: minCarriers 5, floor 50, 10 haplotypes with no change, 3 inserting
  9,400 bp at one point, 3 replacing 2 bp by 9,402 bp there
- `markTag` prints `ins 9.4kb` and `repl 2bp->9.4kb`; `describeForm` and
  `formTag` print `rarer` for the form of six
- `statesAgree` compares kinds first, so an insertion and a replacement whose
  left-out side is a few bp never agree
- Under the naming rule (insertion only where the reference side is 0 bp)
  the two are named apart truthfully; the fault is the six being unstated

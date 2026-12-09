---
name: structural-forms-read-alike-twins
description: Two common states either side of a two-figure rounding boundary are two forms that print the same tag: 10 haplotypes inserting 9,449 bp and 10 inserting 9,451 bp key `+9400` and `+9500` and both read `ins 9.45kb` in markTag, describeForm and formTag, so the JBrowse plugin shows twin labels with split counts; jb2hubs merges rows that read alike on the page, the library does not.
metadata:
  repo: graph-walks
---

# Two forms that read alike

- Input: minCarriers 5, floor 50, 10 inserting 9,449 bp and 10 inserting
  9,451 bp at one point: two forms of 10, both tagged `ins 9.45kb`
- Same class: 3,000 bp replaced by 3,057 and by 3,058 give two forms both
  `repl 3kb->3.06kb`
- A replacement's key is its net size, and `statesAgree` never compares its
  two sides: 5 haplotypes replacing 10 kb by 20 kb and 2 replacing 19 kb by
  29 kb share `r+10000` and all read `repl 10kb->20kb`
- Rule to hold: no two forms of a result print the same tag; the simplest
  answer for a reader is exact bp where two tags collide, the end state is
  the library stating each form's range of sides
- On branch rare-states two promoted states can also agree closely with each
  other (chr2:242.0 Mb, `r+9900` and `r+9200`), as two common states can

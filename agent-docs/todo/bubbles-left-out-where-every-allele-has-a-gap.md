---
name: bubbles-left-out-where-every-allele-has-a-gap
description: >-
  Where every other allele of a bubble has a gap in its assembly, 6.8.0's track is blank, up to 2.4 Mb in dog, and 6.8.2's is a solid block. 6.8.3 writes the bubbles inside in its place. Left are building the dog, fly, rice and Arabidopsis files with it, hosting them and switching the pages.
metadata:
  repo: gfa-to-tabix, jb2hubs
---

# The variability track is blank where every allele has a gap

The pages read 6.8.0's `.gapmarks.` bubble files, blank at 746 bubbles, 24 of them with bubbles
inside. [ADR 0024](../../docs/adr/0024-a-line-ends-at-a-run-of-n.md) has the counts and the rule.

**Left:**

- **Build the four files with 6.8.3,** host them under new names and point the pages at them. No
  page may read the `.gaprows.` files, 6.8.2's, which jbrowse.org also has
- **The graph plugin has been ready since 14.5.3:** its label says when a length is not known

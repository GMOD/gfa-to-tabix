---
name: pass-order-rows-figure
description: A static figure with one row per order of GRCh38 stretches a haplotype walks, arrows in its own order coloured by GRCh38 position; at chr16 NPIPA1 it shows what the times-walked band cannot, at chr22 18.7 Mb it overwhelms. Not a case to revisit "no walk lanes" until it meets the multiway-synteny minimum.
metadata:
  repo: gfa-to-tabix, jb2hubs
---

# Rows per pass order (amylase-paper style)

Drawn 2026-12-14 beside the jb2hubs times-walked band prototype (branches
`times-walked`), as a static figure only. Each haplotype's passes over the
window come off its raw steps (claims sweep `rawPasses.mjs`). They are clipped
to the window, joined across GRCh38 gaps under 1 kb on one strand, and dropped
under 1 kb. Their ends are rounded to 1 kb, and each haplotype is read the way
round most of its bp run along GRCh38. Haplotypes are grouped by the resulting
order. Each row draws its arrows in the haplotype's order, as long as their
GRCh38 bp, in the page's position rainbow. Script and data are in
`ada:~/work/walks8-gates/agents/times-walked/` (`patterns.mjs`, `figB/figB.py`,
`patterns.json`).

- chr16:14,932,805-14,952,805 (NPIPA1): 10 orders, four of which hold 456 of
  462 haplotypes. 210 walk none of the window, 102 walk it once along GRCh38,
  85 walk it against then along, and 59 walk only from 14,938,000. At a glance
  it shows the order, the direction and the inverted second pass, which the
  band reduces to "twice".
- chr22:18,682,622-18,782,622: 67 orders. The 14 with 4 or more haplotypes
  still make a tall, busy figure, and 68 haplotypes in 53 orders are left
  undrawn.

What it would need before it is shown to the owner as a reason to revisit
[[no-walk-lanes]]:

- Ribbons between adjacent rows and gene models per row, the minimum his ruling
  sets.
- A grouping held to the raw steps by a check, with a plant that fails it.
- A row cap.
- Arrow gaps that say what they are: a turn, a jump back, or a skip.
- Sequence not aligned to GRCh38 drawn in the row.

It is also a second grouping beside the page's rows, so the one-grouping
ruling applies.

Waiting on the owner's call.

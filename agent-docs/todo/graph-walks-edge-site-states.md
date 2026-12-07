---
name: graph-walks-edge-site-states
description: graph-walks' structuralForms gives an edge site no state, so a haplotype with a call and a change there gets no row; giving placed haplotypes whose run passes an edge, and edge sites, states would let the pangenome page name the change where jb2hubs now only counts it apart.
metadata:
  repo: graph-walks
---

# Edge sites get states

`structuralForms` marks a site `edge` when under half the window's haplotypes
have a call there, and no form key holds it, so a haplotype with a call and a
change at an edge site falls in the reference's form. jb2hubs' reference rule
(`referenceLeftOut` in `pangenomeWalkForms.ts`) now takes such a haplotype,
and one whose change runs past the read's edge, out of the reference row and
counts it in the row "{n} with a change past this window". That is a guard: the
page says nothing false, but it names no change for these haplotypes.

The end state is in graph-walks: a placed haplotype whose run passes a window
edge, and every haplotype with a call at an edge site, get a state there, with
a no-call state for the rest, so forms carry the change and the page names it.

## What the page shows at chr7:73,076,774-73,126,774 (50 kb)

The 28 kb insertion at 73,096,645 sits at an edge site (70 of 450 placed
haplotypes have a call); the 28 kb deletion over 73,075,315-73,103,351 runs
past the read's start.

- With the jb2hubs guard (now): the 37 carriers of the edge-site insertion
  land in the "with a change past this window" row with the 377 whose deletion
  runs past the edge; the 377 get no row of their own; the headline still
  leads with "3.31 kb replaced by 31.3 kb, in 1%".
- With edge-site states: the 37 get a named "28 kb insertion" row, the
  haplotypes with no call there a no-call mark, and the headline names the
  28 kb change.

## Checks

- The claims sweep's forms route (`claims-sweep/hubs.mjs`) holds the reference
  row to the reference rule (`referenceRule`) and to every other read of the
  place; the `nocrossing` and `crossingnet` plants (`hubs-plant.sh`) must
  stay red after the change.

---
name: jb2hubs-edge-site-changes-read-as-reference
description: At a site most haplotypes have no call at, graph-walks' structuralForms states nothing for anyone, so a haplotype whose walk inserts 28 kb there lands in the pangenome page's "GRCh38's structure" row.
metadata:
  repo: graph-walks
---

# Changes at an edge site read as the reference's structure

graph-walks `structuralForms` marks a site `edge` when under half the
haplotypes in the window have a call there (`structuralForms.ts` around
780-786), and no form key holds an edge site. A haplotype that does have a
call there, with a change, gets the reference state at every other site and
lands in the reference form. jb2hubs then shows it in the row labelled
"GRCh38's structure".

- chr7:73,096,645, HG00253#2: its walk inserts 27,989 bp at 73,096,645 (the
  same departure in both reads). Read over 73,076,774-73,126,774 the site is an
  edge site (70 of 450 placed haplotypes have a call: 29 r+28000, 14 +28000,
  26 reference, 1 r+14000) and the haplotype is in the reference form with 439
  others; over 73,051,774-73,151,774 the site is informative and its row says
  "28 kb insertion" for 32 haplotypes.
- The gate's `row:reference` family (changes at or over the floor) counts
  these. Probe: ada `~/work/walks8-gates/agents/zoom-inv/probe-site.mjs`.

## Proposed fix

- A haplotype with a change at an edge site is not in the reference form: give
  edge sites a state for the haplotypes with a call there, or put such a
  haplotype in a form that says its change at the edge site is not compared.
- jb2hubs: no reference row label for a haplotype with an uncompared change;
  the headline's share leaves it out.

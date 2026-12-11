---
name: claims-gate-windows-and-plants
description: The claims gate's 22 windows were picked where faults were once found, not by the claim families they cover, and leave out PGA, RHD, HP, HBA and GSTT1, whose rows the @gmod/gfa-tabix 13.4.1 release changed, and the two windows where the headline was false; its row membership re-implements the page's 500 bp rule, and some plants change with zoom, so a miscount steady at every zoom passes.
metadata:
  repo: gfa-to-tabix
---

# Gate windows by coverage, plants that miscount at every zoom

## Windows

- `gate.sh` reads 22 windows (`gate-windows.jsonl`). None is PGA (chr11:61.2
  Mb), RHD, HP, HBA or GSTT1, where the release of @gmod/gfa-tabix 13.4.1 with
  jb2hubs' truth-1210 changed rows and cards, so the gate held those changes
  to nothing.
- Choose windows by greedy set cover over the claim families each window
  shows in the full sweep's log (`claims-sweep.mjs:686`), about 8-10, plus
  chr8:40,885,235 and chr17:26,848,696, where the headline was false.

## A second rule for rows

- `hubsTruth.mjs` groups alike changes at one place into one row by the same
  rule the page uses (starts and ends within 500 bp, `SAME_CHANGE_BP`), so a
  flaw in that rule passes both. Hold row membership to a rule of its own,
  such as the raw VCF's allele per haplotype at the site.

## Plants

- Faults that are wrong at every zoom: carriers +1 everywhere, aligned and
  placed swapped, an inversion's size × 1.1, a `readingSentence` count +1,
  and `row:headline-carriers` once the headline's lead sentence returns
  (`jb2hubs-headline-names-one-size-counts-all.md`).

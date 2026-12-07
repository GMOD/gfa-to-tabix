---
name: jb2hubs-carriers-leave-out-rare-forms
description: The pangenome page's "n of m haplotypes aligned here" counts only haplotypes whose form states the change, so a carrier lumped into the rare forms is left out, and the count for one change moves with the window.
metadata:
  repo: jb2hubs
---

# Carrier counts leave out haplotypes in the rare forms

A change's hover says `{change}: {n} of {m} haplotypes aligned here`
(`PangenomeMap.tsx` `changeTitle`), with `n` from `changesByCarriers`
(`pangenomePanels.ts`). It counts the members of each form whose marks state
the change. A haplotype whose whole form is too rare to stand alone goes in
the `other` form, which states no marks, so it is not counted even though its
walk makes the change. Which forms are rare depends on the rest of the
window, so the same change gets a different count at another zoom.

- chr7:113,218,521, the 351 bp insertion: 159 carriers read over
  113,217,293-113,227,293, 157 over 113,212,293-113,232,293. HG00408#2 and
  HG03816#1 are in a form stating the insertion in the narrow read and in
  `other` (19 haplotypes) in the wide one; their departures there are the
  same in both reads (295 + 45 + 5 bp inserted at 113,218,521-113,218,590).
- chr1:146,956,985, a 2.61 kb replacement: 110 or 111; HG00558#2 moves to
  `other`.
- Probes: ada `~/work/walks8-gates/agents/zoom-inv/probe-carriers.mjs`,
  `probe-h.mjs`.

## Proposed fix

- Count a change's carriers over every placed haplotype whose own departures
  make it, the `other` form's members included, from the departures
  `walkFormsResult` already holds by haplotype.
- The gate's `row:carriers` check (`claims-sweep/hubs.mjs` `compareForms`)
  holds each count across the window's half, double and shifted reads; it
  passes once the count no longer depends on the rest of the window.

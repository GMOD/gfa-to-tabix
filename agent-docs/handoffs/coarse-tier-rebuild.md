---
name: coarse-tier-rebuild
description: 12-21 - the eight hosted fold10000 tiers are to be rebuilt anchored with gfa-to-tabix main, together with a bandage-core drawing change so whole chromosomes show their large sites; the filing-by-points change was dropped after three reviews; nothing is uploaded yet.
metadata:
  repo: gfa-to-tabix, bandage-core, jbrowse-plugin-graphgenomeviewer, jb2hubs
---

# Coarse tier rebuild and whole-chromosome views (12-21)

## Found

- Seven hosted tiers (mouse, rice, bovine, tomato, fly, arabidopsis, dog)
  were built `--layout contig`; cut through reader 14.4.0 they draw alleles
  meeting the reference outside the view, floating pieces, and miss alleles
  over the key's size. HPRC's is anchored and clean. Audit:
  `ada:~/claude-scratch/coarse-review-1221-audit/`
- Anchored tiers built with main pass the tier check in every window
  (mouse 0/2,016, rice 0/273, dog 0/1,713):
  `ada:~/claude-scratch/fbp-review-a/`
- Whole chromosomes draw as a plain line: core's `smallSitePx` collapse
  (37.7 px, 9.2 Mb at chr1) hides every site, not the tier. Baseline beside
  PangyPlot: `ada:~/claude-scratch/overview-baseline-1221/` (harness reruns on
  candidate tiers: `run-candidate.sh`). Anchored tiers alone paint fewer
  whole-chromosome sites (tomato chr1 20 to 0), so they ship with the drawing
- PangyPlot (`~/src/vendor/pangyplot`, run on ada:
  `ada:~/claude-scratch/coarse-pangyplot-1221/`): shows none of chr8:39.37,
  chr15:23.18 or MUC12 at chromosome fit; its bubble "Length" sums alleles.
  Taken from it: size a site by its whole bubble

## Decided

- **Filing by points (branch `file-by-points`) dropped.** Reviews
  `ada:~/claude-scratch/fbp-review-{a,b,c}/`: the reader already filters far
  alleles; point filing loses the backbone link at a cut edge (HPRC chr7 13
  of 569 windows unjoined, 0 on main) and grows the .tbi 10-48%
- **`build` keeps contig for a plain GFA.** See
  `../todo/build-layout-by-reference-link-depth.md`
- Hosted tiers: rebuild all eight `fold --below 10000 --layout anchored`
  with main, upload under new names, switch `coarse.uri`, update
  jb2hubs `website/pangenome-config/hosted-files.tsv` in the same commit

## In flight

- `scripts/check-tier.sh` is on main (487250e): hosted contig tiers red,
  main's anchored tiers green save fly chr3R:20-22 Mb
  (`../todo/allele-spanning-cut-drawn-detached.md`)
- bandage-core and plugin `overview-marks` (off 33.2.1 / 13.13.0): keep the
  largest site per 12 px column, draw a kept site under 37.7 px, key line,
  strip-tick key entry; plan `ada:~/claude-scratch/overview-plan-1221/`,
  work `ada:~/claude-scratch/overview-impl-1221/`. Rebase on core 33.3.0
  (`ref-ticks`, another session); exon outline step held for that rebase

## Owed, in order

1. overview-marks pairs at HPRC chr1, chr8, tomato chr1
2. Naive reader and critic on the AFTER pictures, one Fable go/no-go
3. The owner's BEFORE/AFTER page (25 views, PangyPlot beside HPRC)
4. Core and plugin releases, `pnpm dep`, then the tier upload
5. `../ideas/waiting-on-a-number/hprc-tier-from-base-level-graph.md`

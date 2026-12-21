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
- Large inversions in the mouse tier stay missing after the rebuild: the rGFA
  has no breakpoint links for them, only walks (`mouse-inversions-coarse-tier.md`)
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
- bandage-core and plugin `overview-marks` (on 33.3.1 / 13.14.1, to be
  rebased onto 33.4.0): per 24 px column the largest site is kept; sites
  too small for their own size draw as rings of three size steps, deletions
  as open arches, inversions floored; the pick applies to anchored cuts only.
  Three review rounds (naive reader, critic, Fable go/no-go "go with named
  fixes": `ada:~/claude-scratch/overview-{critic-1221,critic-r2,gonogo}/`).
  Rounds 4-7 done (round 7: exons restored below 4.5 px gene spacing, ring
  labels dropped, key heading over arches, ring links follow the ring):
  `ada:~/claude-scratch/overview-impl-1221/pairs-r7/`, `r7/zoom-r7.mp4`.
  Still open: GOLGA8S nodes drawn 1-3 px smaller than live at chr15 10 Mb,
  two overlapping rings near THSD4, arch length labels touching the arch
- Mouse inversions: the coarse tier, rebuilt or not, holds none of mouse's
  large inversions (walk file only): `mouse-inversions-coarse-tier.md`.
  The rebuild neither loses nor restores them; the fix is events marks

## Owed, in order

1. Round 7 inversion check (no inversion the tier holds is ringed)
2. The owner's BEFORE/AFTER page (25 views, PangyPlot beside HPRC)
3. Release order (go/no-go): upload the eight tiers under new names and
   check SHA256SUMS (inert), release core, release the plugin on it,
   `pnpm dep`, then at once switch jb2hubs `coarse.uri` and
   hosted-files.tsv in one commit; then check-tier.sh and live pairs.
   The new plugin on today's contig tiers is guarded (no pick)
4. `../ideas/waiting-on-a-number/hprc-tier-from-base-level-graph.md`

## Owed first: a comprehensive review of the whole coarse tier concept

The owner asks that whoever picks this up starts with a review of the
coarse tier as a concept, not only its open defects. It grew by patches:
a fold under 10 kb, anchored filing, a 37.7 px collapse, rings and arches
drawn larger than scale, walk-event marks from a second file, and (planned)
`inverted` rows from a third. Judge it whole, with fresh independent
reviewers and no anchoring on this file's conclusions:

- **Purpose:** what a reader needs from a whole-chromosome view of a
  pangenome, and whether a folded graph tier is the right source for it at
  all, against the walk file, the events file or a summary built for the
  purpose. Compare PangyPlot (`~/src/vendor/pangyplot`) and other tools
- **Truth:** what the tier can and cannot claim. Sites it folds away, sites
  only walks hold (HPRC chr8:39.37 Mb's 155 kb deletion, every large mouse
  inversion), the key's "Not every change is drawn at this zoom", and
  whether a first-time reader can tell what is missing
- **Layers:** tier marks, rings and arches, walk-event marks and inverted
  rows. Is any change drawn twice or by two rules? Could one source and one
  rule replace them?
- **Build:** contig against anchored layout and choosing by reference-link
  depth (`../todo/build-layout-by-reference-link-depth.md`), the fold
  threshold, pggb graphs (chrY), and building HPRC's tier from the
  base-level graph (`../ideas/waiting-on-a-number/hprc-tier-from-base-level-graph.md`)
- **Checks:** whether check-tier.sh, the file check, the dropped-site check
  and the claims sweep fail when the picture is false, with planted faults
- **Cost:** draw time and bytes per whole-chromosome view on all eight
  pangenomes

Deliver one recommendation (keep, simplify or replace), the evidence for
it, and BEFORE/AFTER pairs for the owner wherever a picture would change.
Format changes follow the usual rule: an alarm, three fresh reviews, the
owner's go-ahead.

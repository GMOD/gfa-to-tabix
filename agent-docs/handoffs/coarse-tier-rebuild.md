---
name: coarse-tier-rebuild
description: 12-21 - core 33.6.1, plugin 13.16.0 and the eight anchored tiers are live. The concept review says keep the tier, add confirmed large changes at build and check each build against its source; three questions wait on the owner.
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

## Released (12-21, 23:20 UTC)

- **Core 33.6.1** (2f677562) and **plugin 13.16.0** (24f8466e) are on npm;
  jbrowse.org serves npm's 13.16.0 bytes. The page-freeze gate passes on the
  hosted build (69cfa6d4 mended its `--published` mode)
- **All eight configs read the anchored tiers** (jb2hubs c1694eb0faaa, stamps
  de7e671d6757), each live config.json compared with main. Rollback: the old
  tier files are still hosted. `check-tier.sh` on the files as served: six
  pass, fly 1 of 96 windows and tomato 3 of 611, as before the upload
- **Upload race:** two sessions ran `upload.sh` seconds apart and the older
  configs won, while the stamps said otherwise. Since jb2hubs fa1c3b8146f0
  it refuses when a live file is neither the checkout's nor the stamp's;
  `--check` only compares. check-pangenome-launches passed on the
  re-uploaded configs: all 152 launches
- **panbandage** main is 89d2ead6; both remote `core-next` branches are gone

## Concept review: the verdict (12-21)

**Keep the coarse tier; add confirmed large changes when it is built; hold
each build to its source graph. No format change.** Page, with pairs:
https://claude.ai/artifact/Pg1sE5wd4VwRwnJb1iQ4UM. Three questions wait on
the owner there: this design, the key in the corner on whole chromosomes
(marks on chr1 stand a median 155 px off today, 12 px then), and reinstalling
jb2hubs' node_modules. Nothing below is built until the first is answered.

Evidence, all in `ada:~/claude-scratch/coarse-concept-1221/`:

| 185 VCF sites of 50 kb or more | today | recommended | from walks only |
|---|---|---|---|
| in the file | 145 | 158 | 157 |
| drawn | 71 | 75 | 78 |

- **From walks only is not safe:** 56 of its 194 inversions are contradicted
  (46 of mouse's 72), 5 of today's 50 (`truth/verdicts.jsonl`). No rule on
  the events rows alone separates them
- **Prototype of the recommended tier:** `events-tier/addtier.py`, output
  `gfa4/`, `tiers4/`. It adds 38 human, 6 mouse, 3 fly and 2 arabidopsis
  inversions with an outside record and 138 changes from the confirmed events
  file, and takes out 22 human skips at least half on N gaps
- **Source check:** `ada:~/claude-scratch/improve-1221/tiersrc3.py`, by the
  "Coarse tier and snarl-awareness improvements" session, fails all 9 planted
  faults `check-tier.sh` passes. It needs the added changes and the gaps as
  allowed differences, and a plant that drops one skip. Not run on dog, fly
  and rice
- **Same folder, for the build:** the fold drops deletions of 10 kb or more
  whose route runs through several short segments (HPRC 12, mouse 26, tomato
  314 walked by a haplotype)
- **Layers** (`machinery/`): 31 draw-or-drop rules; the pick supplies all but
  about 280 of 5,161 marks. The walk-event overlay draws nothing on whole
  HPRC chromosomes and can go once its changes are in the tier. 37 of 42
  drawn inversions keep one of their two breakpoint links

## Open

- Rings are being replaced by the "Circularized UI elements" session (core
  34.0.0); the owner finds them ugly
- The inversion glyph is a thin grey line, easy to miss; 242 sites draw as
  unkeyed blobs under 6 px; the key does not name a ring; deletion length
  labels touch their arch
- pggb: a 16-assembly chromosome has no layout after 600 s
- Whole HPRC chromosomes fetch genes they do not draw
  (`../todo/whole-chromosome-fetches-genes-it-does-not-draw.md`)
- jb2hubs site build: delete both node_modules in ~/src/jb2hubs and reinstall
  with the frozen lockfile, after the owner's go-ahead
- Local worktrees named core-next remain: the plugin's holds 16 commits of
  12-18 that main lacks; ask before removing it

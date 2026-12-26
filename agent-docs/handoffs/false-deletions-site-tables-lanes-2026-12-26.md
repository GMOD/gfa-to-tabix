---
name: false-deletions-site-tables-lanes-2026-12-26
description: State of the site's rows, the variant tables, the haplotype lanes and the known-places check when ada went down in the middle of the site's deploy. What is published, what is not live yet, and how to go on with or without ada. Read before deploying jb2hubs, uploading a variant table or changing the lanes.
---

# Site rows, variant tables, lanes: state on 2026-12-26, 00:30 EST

The graph, its tiers and cattle are in `false-deletions-2026-12-26.md`. This is
the other half. The owner's words: "do whatever is needed to squash these
'false deletions'. get further review if needed".

Notes, lists and scripts named here are on the laptop in
`~/claude-scratch/false-deletions-2026-12-26/` (called N below).

## The rule

A haplotype has lost reference only where all of these hold:

1. its two sides lie next to each other in one unbroken, gap-free placement
2. both sides run the same way
3. the skipped reference is not N (10 or more in a row)
4. no other walk of the haplotype steps on it, and none lacks contig there
5. it does not have the stretch as sequence of its own near by. GSTM1: 84 of
   391 have it 20 bp on. C4: 109 of 155 have it 11.9 kb before

For 5, length decides nothing: a transposon that is absent here and present
near by is a true loss (fly chr3R:25,725,879 and chrX:3,493,141, proven by
their target sites). `N/checks/inline.py` asks whether the lost bases stand at
the same distance from the outer anchor, which settles GSTM1, C4 and HBG. In a
tandem array it does not (fly chr2R:3,239,923), and only an end-to-end
alignment of the haplotype's contig tells.

## 1. The site's deploy: finished, on main, not live

- jb2hubs main: 58ec4038 (mouse's and tomato's sidecars v3), 7ede8979 (the walk
  pages), 9d913f87 (known places). gfa-tabix 14.6.0 is on npm, the sidecars are
  hosted. With them go SMN1/SMN2, PGA and the multi-way change of other sessions
- ada stopped answering at about 22:20 EST, four minutes into the UCSC config
  build of `run.sh --configs-only`. Staging and production serve the release of
  25 December, 18:06 EST
- **ada back:** the last section of `N/no-false-deletions/NOTES.md` has the
  steps: kernel log first, then the claims gate against plugin 14.8.0, then
  `run.sh --configs-only` with nothing else on the machine
- **ada stays down:** deploy the site from the laptop. `website/deploy.sh` needs
  `ssh myserver` and aws, `scripts/pangenomeGate.sh` needs Chrome, and the
  claims gate runs here in 35 minutes (`false-deletions-scripts/claims-gate/`).
  Revert aac1810f9a63 on the deploy branch: it needs UCSC configs that only ada
  can build. Nothing else beside it, the laptop has 30 GB
- Then tell the sessions that wait: the mouse session, "Graph plugin 14.3.1
  release notes review" (SMN, PGA), "LinearSyntenyView hg38 multiway alignments"
  (lands the removal of all.json after it), "C4 tube map key placement"

Left for the deploy after it: `jb2hubs agent-docs/todo/gap-rules-left-on-the-pages.md`,
points 6 to 8 of `N/no-false-deletions/review/REPORT.md`, dog's and rice's moved
copies (`N/tables-v7/lists/dog.beside.tsv`), cattle's rows (239 of 319
alignments were done, on ada), and a general rule in place of
`pangenomeMovedCopies.generated.ts`.

## 2. The variant tables v7: not built, live is v6

v6 is wrong in about 1 loss in 10 (fly, 300 at random against the assemblies).
It says GSTM1 is lost in 390, and draws a loss of 108 bp as 85 kb at
chr13:111,697,177, as about 1 in 8 of human's losses.

- Branch `tables-v7` of jb2hubs (9607bbbb, on the laptop only), brief and notes
  in `N/tables-v7/`. BRIEF2.md overrules the notes
- One test decides each loss from 50 bp up: does the haplotype's contig fit the
  reference better with the loss than without? A second check with minimap2 on
  300 random losses does not know the graph
- Fly first, looked at by a person or a fresh agent, then the other four, then
  the event marks and `demos/hprc_haplotypes`, which still reads v4
- v7 only takes away and trims. UGT2B17 and RHD are missing from the tables, and
  adding them from the walks comes after, shown to the owner first

## 3. The haplotype lanes in JBrowse

- Branch `lanes-plain` of jbrowse-components: no box "Not in lane", no "X
  replaced by Y", no length for a lane without a step. Brief
  `N/lanes-true/BRIEF-PLAIN.md`. It lands when its review is through
- Branch `lanes-true` (0aa37b1f) decides the box exactly, in 1,250 more lines.
  Not to be landed. If the owner wants the mark for true deletions, bandage-core's
  `skippedReference` should answer and the plugin pass it on

## 4. Checks

- `scripts/checkKnownPlaces.ts` in jb2hubs (190 places) runs every 6 hours, on
  pushes and in the staging gate. It reads the hosted files with the code of
  main, not the site as served: it is green while an old release is live
- Rows with `until` have to fail until then. When a release mends one, take the
  word out in the same push, or the next deploy stops at the gate

## Questions that wait for the owner

- The word: keep "deletion", meaning that this haplotype lacks the reference's
  sequence at this place? No wording changes before the answer
- What may be deleted: `N/NOTES.md`, "Leftovers"

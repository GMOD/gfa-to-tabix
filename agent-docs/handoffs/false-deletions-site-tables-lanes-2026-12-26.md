---
name: false-deletions-site-tables-lanes-2026-12-26
description: State of the site's rows, the variant tables and the haplotype lanes after the deploy of 2026-12-26. What is live, the false losses still on the site and who mends them, what was tried and dropped, and how to deploy without ada. Read before deploying jb2hubs, uploading a variant table or adding a rule about what counts as deleted.
---

# Site rows, variant tables, lanes: state on 2026-12-26, 14:30 EST

The graph, its tiers and cattle are in `false-deletions-2026-12-26.md`. The
owner's words: "do whatever is needed to squash these 'false deletions'. get
further review if needed".

Notes, lists and scripts named here are on the laptop in
`~/claude-scratch/false-deletions-2026-12-26/` (called N below). `N/NOTES.md` is
the running log.

## Live

- The site since 13:22 EST: release 20261226T181755Z, jb2hubs 9d913f87 without
  aac1810f. Before and after are on the owner's page "False deletions",
  https://claude.ai/artifact/Xtx9Q43CyhvMb76qErqLNi
- jbrowse-components main 51aaad46bc: a multi-way lane is blank where nothing of
  it is aligned, and says no more than that. Don't land branch `lanes-true`

## Still false, and being mended

The pages call DNA lost that a haplotype has near by, turned round or a few kb
off. `pangenomeMovedCopies.generated.ts` in jb2hubs lists such places, but it was
tested only the same way round and within the stretch's own length. Of the 200
most shared human places tested so far, at least 78 are no loss, among them
chr11:1,894,044 (462 haplotypes), chr14:23,972,445 (445) and chr16:1,232,338
(302).

- Branch `turned-copies` of jb2hubs makes them "no call" in human, dog, fly, rice
  and Arabidopsis. Brief and notes are in `N/turned-copies/`
- `known-places.tsv` row `site-chr11-21kb` demands the false loss and changes in
  the same commit. The claims gate here holds the list a second time
  (`claims-sweep/moved-copies.tsv`) and gets a branch of its own
- To check one place by hand, `N/turned/place2.py` reads people's contigs by
  range and gives the share of a stretch they have, both ways round.
  `N/turned/pair.py` lays two pieces on each other end to end, which finds copies
  that have drifted apart, where minimap2 alone misses them

The variant tables come after that. v6 is live and says GSTM1 is lost in 390
haplotypes, where 307 lack it, and it draws a loss of 108 bp as 85 kb at
chr13:111,697,177. The plan is to filter v6 with the finished list, for each
haplotype by its walk, without a rebuild. `checkCalls.py` on branch `tables-v7`
(065267ef) holds any VCF to the assemblies, so measure with it before and after.

## Tried and dropped

- **PAV's calls stored beside the graph.** The assemblies bear out 174 of 200 of
  its losses and contradict 4, and it misses losses at CFHR and LCE3. It is good
  as one check among several
- **Loops painted with the reference they match.** Three reviews did not clear
  it, and its own C4 picture was false. Counts for fly and Arabidopsis are in
  `N/loops/`
- **Variant tables v7** (branch `tables-v7`), which test every loss against the
  contig while building. The filter above replaces them

The rules of bandage-core 40.3.0 stay, and so does every word on main, until the
owner picks others. At 1,193 human places the pages say "1.1 kb replaced by 4.9
kb" where the 4.9 kb still holds the 1.1
(`N/turned-copies/find/human.in-place-same.tsv`). "3.8 kb longer" is suggested to
the owner, with pictures first.

## The next deploy

It takes `turned-copies`, core 40.3.0, astro 7.5.3 and the protein browser
commits of 26 December.

- ada is dead, and lambda is reached only through it. The site goes out from the
  laptop in about three hours: `N/no-false-deletions/BRIEF-LAPTOP.md`, and
  `laptop-deploy/NOTES-LAPTOP.md` there, whose end lists each step that differs
  from `run.sh`
- Revert aac1810f on the deploy branch again. It needs UCSC configs, which are
  built from downloads that only ada has
- The claims gate has never passed with the site's pages on core 40.3.0. The one
  run was red on a text the gate has known since 68e212f. Off ada it needs local
  copies of the walk files
- `scripts/.pangenome-checks-passed` on main names an older state, so the browser
  gate runs in full, which takes an hour

Left for later:

- `jb2hubs agent-docs/todo/gap-rules-left-on-the-pages.md`, and points 6 to 8 of
  `N/no-false-deletions/review/REPORT.md`
- cattle's rows, which need lambda
- eight JBrowse docs figures whose lanes print "replaced by" (end of
  `N/NOTES-PLAIN.md`)
- what may be deleted, with the owner's yes (`N/NOTES.md`, "Leftovers")

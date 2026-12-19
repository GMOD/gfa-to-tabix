---
name: overview-tier-plugin
description: The overview tier is held and being redesigned as a coarse fold of the graph drawn by the track's own pane; what is out, what is kept, the plan the owner approved 12-18 and its release order.
metadata:
  repo: bandage-core, jbrowse-plugin-graphgenomeviewer, graph-fold, jb2hubs
---

# Overview tier: held for redesign, 2026-12-18 late

Plan history: `ideas/waiting-on-a-call/walk-file-overview-tier.md`. Git
history holds the earlier versions of this handoff.

## Why it is held

The owner rejected the ruler-only overview (straight rainbow line with arcs,
key along the bottom). Three Fable reviews (an audit, a first-principles
design, an engineering salvage) agreed on the faults:

- **An owner request was reversed without asking.** 3d5f803 records "a
  Bandage-style graph, not a straight reference with arcs"; c9fb414 and core
  af70a3d9 turned "very crazy" about one force picture into removing the
  force path. Graph genomes cannot always be linearized
- **The overview ignored the track's conventions:** no reference strip, key
  at the bottom where the track has a right column (plugin `GRAPH_TRACK.md`)
- **What it leaves out vanished from the screen:** core 07cfd36e and
  adefa995 deleted the "N rarer changes / joins not drawn" caption with no
  hover to replace it; revisits appear nowhere. adb0d8b4 dropped stacked
  capsules and unlabelled turns uncounted
- **graph-fold 4.3.0 went to npm before core's claims gate ran**, which then
  failed (`todo/joined-gap-drops-a-walker.md`)

## Approved plan (owner, 12-18)

- **Past 5 Mb the track draws a coarse fold of the graph itself** through
  its own pane: stress layout, staggered rainbow reference strip, right key
  column, morph on re-cut. The events file is annotation only (widths,
  hover, gaps where the graph lacks sequence)
- **The key states what is not drawn** ("variants under N kb not drawn (M
  here)"), changing with zoom
- **Fallback if the fold is too big or tangles:** the events-built graph
  through the same pane (core `e9d489ba:src/overview/overviewLayout.ts`,
  `overviewGfa`), with the key saying it is built from changes against
  GRCh38. pggb gets no overview that way
- **Measured 12-18** (`ada:~/work/fold-overview-measure-1218/`): a whole
  chr1 cut of a 30 kb tier is 1,374 nodes, 207 kB, ~250 ms; size is no
  bar. Blockers: the coarse cut's false alleles
  (`todo/coarse-tier-draws-outside-alleles.md`), and inversions are absent
  from the .sv graph. In the base-level graph the hosted walk file comes
  from, 221 haplotypes read 8p23.1's reference reversed and 42 read
  17q21.31's, through non-reference nodes; 1 reference-to-reference link
  switches strand in each. So an overview's inversions come from the walks:
  turn links keyed as haplotypes turning (owner approved 12-18)
- **Earlier plan:** fold sizes ~30/100/300 kb, whole chr1, chr8, chr17
  and 5–50 Mb windows: nodes, bytes, cut and layout time, a still each.
  `ada:~/work/fold-overview-measure-1218/`

## Out, and fine

gfa-to-tabix 6.3.0 (`events`), @gmod/gfa-tabix 14.3.0 (`getEvents`),
graph-fold 4.3.0: rows and readers, no drawing. The chr22 miscount predates
4.3.0. Published core 32.0.0 and plugin 13.4.0 lock graph-fold 4.2.1.

## Kept from the branches

Core: `overviewGraph.ts`, `overviewFaults.ts`, `types.ts`; the 17q21.31
record join (`fad3bdeb`, graph-fold `5b4287f`, `431b03a`); chosen-haplotypes
key line (`39306182`, `ae3b3747`); inversion-label fix `b8c0448a` with test
`cd361161`. `turnRise` `227a381f` and the naming `6fc8a1ed` need rework or
the owner's sign-off. Plugin: `eventsLocation`, `getOverviewRows`
(`7a4a4531`), `GetGraphOverview` (`2f8aacf5`), chosen-haplotypes
`0013679a`, turn row and hover (`05d1f398`, `96b433fc`).

Dropped: core `overviewScene.ts` and its test, `a0d6491f`, `af70a3d9`,
`07f38ac2`, `adb0d8b4`, `2c8f5bf5`, `e7002d9e`, `014216f8`, `92b80b7b`;
plugin `OverviewCanvas.tsx`, `60036f1a`, the scene assertions.
`todo/overview-ruler-aligned.md` is deleted with this handoff.

## Release order

0. The coarse tier's false alleles, branches `coarse-cut` (core off
   `cut-fixes`, plugin, graph-walks); they ride the releases below
1. graph-fold 4.3.1: the walker-credit fix with the four-node toy as its
   test, after a second reader confirms the cause
2. Core: `cut-fixes` 3c50a738 (join, key line, turnRise, label naming and
   fix; matches the owner's approved cut-after still); full `preversion`
   and claims gate
3. Plugin 13.6.0 (13.5.0, out, already has the key column): `cut-fixes`
   8dd68d08, push it as `core-next` for core's CI, release with CI on the
   published core
4. Overview: core then plugin, after naive reader, critic and the owner's
   BEFORE/AFTER in JBrowse
5. Host the events file, retake a still from published packages, jb2hubs
   `eventsLocation` with the plugin in one deploy

## Branch tips, 12-19 (nothing pushed or released)

Two Fable reviews 12-19 sent both fixes back; the reworks below replace
the 12-18 tips (`walker-credit` de28373, the `coarse-cut` branches).

- **graph-fold `walker-credit-2`** 46ea3bd, e81d3b1 on main (2a33105
  dropped: it broke `foldProblems` and undrew a ≥ threshold detour).
  A read the track has no step for goes in new optional
  `FoldedWalk.passedNodes`, never in `tracks[].sequence` (core draws every
  sequence entry as a stop). Rule on reference nodes:
  `length - skippedBp - clippedBp + passedBp > 0`. Corpus: 0 missed,
  0 wrongly counted; drawn output equal to 4.3.0. In flight: a zero-length
  node counts the walks that step it (my call: "0 haplotypes" under
  visible threads reads false), and core branch `walker-credit` off
  `coarse-cut-2` reading `passedNodes` and the rule. Then one Fable review
  of the field, then 4.4.0
- **`coarse-cut-2` on all three** (reader 7edee1f, core 9059d724 9108c3e0,
  plugin bf147f00): the anchored cut's header carries `wb:i:1` and core
  reads it as `Graph.wholeBubbles`, turning off only `leavesCut` (bridges
  stay); `foldedCut`'s `cut` option is gone; key row rule limited to rank;
  moved stubs kept. Hosted tier, 1,180 windows split into pieces: 181 on
  released, 2 now. chr4:45.5-50.5 Mb still floats a 32 kb allele
  (foldVariants' way back to the reference loops through the allele;
  shared with gfa-to-tabix's fold, `foldParity.test.ts`); file it.
  Plugin still needs its floors raised and age-guard entries after the
  reader and core are on npm
- **Claims gate on core `coarse-cut`:** with graph-fold 4.3.0 red on the
  chr22 depth row and 26 own-cut claims at chr1:103.61 Mb; with the
  graph-fold fix chr22 passes and the 26 remain, so they come from core's
  branch. Bisect in flight (`ada:~/work/own-cut-103-1219/`). Core cannot
  release until it is green
- **Still owed before release:** BEFORE/AFTER of core and plugin figures
  on the final tips (rGFA tracks without walks may fold short dead-end
  alleles at fine zoom too); the full gate; then graph-fold 4.4.0,
  @gmod/gfa-tabix 14.3.1, core 32.1.0, plugin 13.6.0. The video-tours
  session waits on `coarse-cut-2` landing for an off-cut arc idea

### 12-19 late, when usage ran out (no agents running)

- **graph-fold `walker-credit-2`** now 46ea3bd, e81d3b1, 163f0f5 (a
  zero-length node's walkers are the walks whose folded tracks step it).
  Corpus 0 missed, 0 wrong. Open: in 228 pairs the drawn track and the
  input disagree on a zero-length node (91 counted where the fold fills a
  short skip, 137 not where a dropped run steps it); the corpus check is
  self-referential there. Decide, or accept and document (folding.md
  already says the dropped-run case adds no walker)
- **core `walker-credit`** 7cc2ae60 off `coarse-cut-2` 9108c3e0: counts
  `passedNodes` and the rule; chr22 toy from the joined-gap todo added;
  core figures byte-identical. Needs `^4.4.0` after release (typechecks
  only against the tarball, `ada:~/work/walker-credit-core-1219/`).
  Seen: a haplotype known only from `passedNodes` read backwards is listed
  "runs through this opposite to ref" with no thread drawn; core's link
  rule `skippedBp >= length` leaves zero-length nodes' walkers off their
  links
- **Claims gate:** the 26 own-cut reds were the check's (4abab97); ada's
  `~/src/gfa-to-tabix` needs a pull before the next gate run
- **Next:** one Fable review of `passedNodes` + the zero-length rule +
  core 7cc2ae60; BEFORE/AFTER of core and plugin figures on the final tips
  (coarse-cut-2 may fold short dead-end alleles on rGFA tracks without
  walks); full core `preversion` with the gate; then graph-fold 4.4.0,
  @gmod/gfa-tabix 14.3.1, core 32.1.0, plugin 13.6.0 (raise floors, age
  guard). Tell the video-tours session when coarse-cut-2 lands

### 12-19 evening: reviews in, fixes being built

Reviews: Fable on walker-credit (`ada:~/claude-scratch/review-wc-1219/`),
Fable on coarse-cut-2 (`review-cc2-1219/`), Opus on zero-length nodes
(`opus-zero-1219/`) and on chr4 (`opus-float-1219/`), BEFORE/AFTER stills
(`beforeafter-1219/`, pairs in its `out/`). Corrections to the above: against
the real releases (reader 14.3.0, core 32.0.0) 537 of the 1,180 windows are
false, 226 in pieces and 381 with an allele from outside the window (the 181
was against the first-round reader); chr4:45.5 Mb was false on released too.

Decided (my calls, each after a Fable and an Opus read):

- **Zero-length reference nodes** count the walks whose input steps them,
  not the drawn track; direction in `passedNodes` made exact, also for
  overlapping both-ways reads (86 corpus pairs); core's link test skipped at
  0 bp. 163f0f5 is replaced. Being built: `ada:~/claude-scratch/impl-wc-1219/`
- **chr4:** `strandedExits` in core and gfa-to-tabix's fold (branch
  `fold-stranded`), parity golden; no tier rebuild in this release
- **Flank pieces** (chr15:28.4, chr19:51.47 and six more): a reference
  segment wholly outside the window that no kept link reaches is not drawn;
  not "drop any piece", which would hide a floating allele
- **Moved stubs** (`mv:i:1`) stay judged by `leavesCut` under `wb:i:1`: the
  branch folded 231 linked stubs at chr1:2.7-3.0 Mb on the demo's fine tier
- **The fold's own count** joins the key's "N variants under X hidden" line
  for graphs without walks; at chr1:1-30 Mb the branch said nothing and
  released said 11 while hundreds were folded
- **Rank key row** only where a non-reference node is drawn (chr13:108 Mb)
- Being built: `ada:~/claude-scratch/impl-cc-1219/`

Release, revised: graph-fold 4.4.0; @gmod/gfa-tabix 14.4.0 (new
`formatSubgraph` argument, not a patch); gfa-to-tabix with the port, then
core's parity pin (`.github/actions/gfa-to-tabix`, v5.0.0 today); core
32.1.0 (`^4.4.0`, `^14.4.0`); plugin 13.6.0 (`package.json` ranges, lockfile,
age guard). Before them: rebase core `walker-credit` on the new
`coarse-cut-2`, retake the stills, naive reader and critic, one Fable
go/no-go, the claims gate, and the owner's BEFORE/AFTER page. After: a
check over a fixed list of fold10000 windows (one piece, no outside allele)

---
name: graph-draws-every-change
description: Making the pangenome graph draw every change of 1 kb or more, sequence missing from the graph as a hollow node and a far end past the window as the edge arrow, with a per-change gate; stages, branches and what waits on the owner. Started 2026-12-18 from a Fable plan.
metadata:
  repo: graph-fold, bandage-core, jbrowse-plugin-graphgenomeviewer, jb2hubs
---

# The graph draws every change

The fault: `todo/jb2hubs-graph-drops-clipped-and-edge-changes.md`. The owner,
12-18: "aim for the ideal fix not interim solutions", so no refusal of the graph.

## What the plan found (Fable, 12-18)

- Core `cut-fixes` / fad3bdeb's join fires at chr7:13.5 Mb but draws the
  length-only node as none (`threadFold.ts:853-857`, 1146-1149): the picture is
  today's. A plain link across a same-strand gap reads as a deletion
  (chr10:133.41 Mb, 116 kb). The hollow node (a29d68d1, 4d0073ef) was replaced
  by the link at 18:07 for the inversion; it is kept on core branch
  `hollow-node-1218`.
- (a') is not joined: `recordJoin` needs `betweenBp === gapBp` and both
  `missingBp === gapBp` (chr2:205.04, chr16:32.28, where the contained cut's
  1 kb context trims in-graph steps).
- (b') chr1:2.63 and chr15:20.29 are `beyond` ends with `missingBp > 0`,
  which graph-fold `openEnd` never opens (`prepare-walks.ts:84`); the page also
  drops past-edge haplotypes from a rows-withheld graph
  (`pangenomeGraphLayout.ts:107-114`). (b): an open branch gets a node only
  with own sequence over the threshold (`walk-branches.ts:77-83`), and core
  hangs the arrow tip on it, so a deletion past the edge draws none.

## Rules chosen

- Join consecutive records of a contig wherever both facing ends state the
  same departure (place, strand, `ownBp`, `missingBp`), any size, through one
  length-only node of the pieces' gap carrying `missingBp`; hollow where every
  walker lacks all of it, else solid with the hover line.
- A far end past the window: the existing "continues outside the region"
  arrow tip on the leaving thread (a zero-length end node where there is no
  own sequence); a `beyond` end with `missingBp > 0` opens. No widening of the
  cut.
- Heading-only windows draw the graph once the gate is green: one line only
  where every aligned haplotype is in the cut and none has a departure of
  1 kb or more touching the window. No new text.
- The gate (jb2hubs `checkPangenomeGraphs`): truth from `getFormsForRange`
  departures, subject the drawn geometry; per change, and the converse; 16
  examples, 300 seeded windows, fixed cases with expected counts; 13 planted
  faults.

## Stages

1. graph-fold `walker-credit` → 4.3.1. Cause confirmed by a second reader
   12-18 (reproduced on ada; the todo's "first record stops at 23,971,740" is
   23,969,110). Another session owns this branch and committed de28373 at
   21:39 ("every walk is on each reference node it reads 1 bp or more of");
   `walker-credit-4.3.1` (a9c3f65, on 2a33105) is stale, do not release it.
   walker-credit changes a visible fold: `a:300` drew a 3,200 bp replacement
   at 2,500 and now folds to two 1,500 bp insertions.
2. graph-fold `open-ends` (0d2baab end rule rechecked after drops, 955fabb
   `beyond` ends with missing bp open and nodes carry `missingBp`, f60993e
   zero-length end node), on 2a33105; rebase onto walker-credit's release.
   Three Fable reviews, then 5.0.0, not 4.4.0: released core 32.0.0 takes
   `^4.2.1` and would draw a wholly missing node as solid sequence (my call,
   12-19). Review 1 (12-19, scratch `ada:~/claude-scratch/review-oe-1`): go on
   0d2baab and f60993e, go-with-changes on 955fabb. A partial walker's
   `Math.min(missing, inserted)` can mark a node wholly missing
   (`walk-branches.ts:88-91`); `missingBp` is only a per-carrier bound;
   `foldProblems` never recomputes it; four mutants survive all but goldens.
   Fixed at 1f07f7e (`missingBp` never above any walk's lack, recomputed in
   `foldProblems`, mutants caught). Review 3 (go with changes,
   `review-oe-3`): replace the number with a boolean `allMissing`, since no
   haplotype has that quantity and core reads `ends`; mark 955fabb and
   f60993e breaking for cliff; drop a9c3f65; add `docs/upgrading-to-5.0.md`;
   seven doc sentences to fix. Review 2 (publish after changes,
   `review-oe-2`): no false fold on valid input across seven windows and
   12,000 fuzzed graphs; `foldProblems` misassigns a walk's two ends sharing a
   far position; `missingBp > ownBp` input yields an unflagged whole node; the
   field has no consumer. Decided (my call, 12-19, all three reviews): drop
   `FoldedNode.missingBp` and its machinery, keep the opening rule and 0 bp
   node, reject `missingBp > ownBp`, a throwing pass bound in `chain()`,
   `docs/upgrading-to-5.0.md`. Built at 12bcb9a (d9baabe..12bcb9a, 288
   tests, nine mutants killed, window goldens unchanged; `held` counts loaded
   sequence only, not length-only steps, my call). Core reads no
   `FoldedNode.missingBp`. Left for the rebase onto walker-credit's release:
   drop a9c3f65, mark 955fabb and f60993e breaking, regenerate goldens, rerun
   the real windows; then 5.0.0. Core fixtures stating `missingBp > ownBp`
   now come back unfolded. Open for core: chr10:46.80 gains seven
   wholly missing 0.5-1.1 Mb branches leaving past the window's edge inside the
   read's context; chr1:2.75 Mb's cluster grows from 5 to 171 haplotypes; a
   clustered node's `missingBp` is a lower bound. A short end run holding an
   insertion over the threshold is still dropped to `outerBp`.
3. Core `not-in-graph` (eef75705, pushed; green on graph-fold 4.3.0, not
   reviewed): the record join, hollow only where every walk lacks all of its
   own (read from each walk's end, not graph-fold's `missingBp`), solid hover
   plus `notInFileText`, 0 bp end nodes counted and unlabelled. The four
   hosted cuts hold as tests. With open-ends linked: chr10:46.80's 12 kb
   deletion is tipped; chr15:20.29 and chr1:2.63 draw. The previous session's
   `gapFolds` and hollow-width changes were rejected (they merged alleles and
   implied depth); its diff is in `ada:~/claude-scratch/not-in-graph-2`.
   Waits on graph-fold 5.0.0: `^5.0.0`, five tests (HLA-II counts, four
   `looseEnds` tests, the short reversed run), the three edge loci as fixtures.
   chr10:46.80's seven 0.5-1.1 Mb departures past the edge squeezed the
   window: settled (Fable, my call 12-19) as a drawn-length cap, an
   off-backbone `continuesPastRead` node drawing at most span/8 in layout and
   `meanDepth`, true bp everywhere else (renders
   `ada:~/claude-scratch/huge-branches/pics`; rejected: a page-window filter,
   capping in graph-fold). Built at 46be9a77; 752e27c0 fixes hollow nodes
   dropping the Thickness key (`passesUncounted` treated a fold's hollow node
   as an unread one; not live on main or cut-fixes). Green on 4.3.0. Renders
   `ada:~/claude-scratch/cap-thick/pics`. Settled by Fable
   (`ada:~/claude-scratch/thin-hollow`), being built as three commits: the
   hollow test requires every walk of a haplotype to lack (latent bug);
   hollow where every walk holds under the fold threshold, so chr10's 1.1 Mb
   node holding 696 bp is hollow; and, for the owner to approve since it
   changes every folded picture and splits the key into Node and Link
   thickness, folded node widths [6, 14] px against links' [1, 14]. Without
   the floor, nodes of 1-8 of 455 haplotypes draw as hairlines that read as
   links. Not fixed: a node holding over the threshold but little of its
   length (chr1's 297,519 bp holding 14,922) draws solid; the true picture is
   a graph-fold split.
   Built (12-19): 2435072b (hollow per walk), b9626f30 (hollow under the
   threshold; also hollows chr2:205.04's 16,449 bp node holding 371), and
   the floor as 5cd39d36 (87a1c261's clamp reverted in e0537189): new
   `scale.zero` on width scales, false on the folded node channel only, so
   width = 6 + 8·n/most and the key wedge matches (test). 3445 tests green on
   4.3.0. Renders `ada:~/claude-scratch/floor-hollow/pics/5cd39d36`. For the
   owner page: 17q21.31 and chr7 1-haplotype nodes go 7 to 10 px; HLA-II's
   2-haplotype reference stretches thinner but less so than before; chr1's
   1-haplotype rings heavy; 0 bp deletion stubs read as dark blobs. Not yet
   reviewed (naive reader, critic, Fable go/no-go owed).
   Then one core release with `cut-fixes`, and the owner
   BEFORE/AFTER page (chr7:13.5, chr10:133.41, chr2:205.04, chr16:32.28,
   chr10:46.80, chr15:20.29, chr1:2.63, 17q21.31 retaken) after naive reader,
   critic and a Fable go/no-go.
4. Plugin: key row and hover, on the same owner page. Its main holds another
   session's four unpushed key-column commits: the owner's call.
5. jb2hubs `change-gate` (54421204d64c, pushed, not reviewed):
   `scripts/checkPangenomeChanges.mjs`, node-only, judging the page worker's
   `painted()` against `getFormsForRange`; wired into `pangenomeGate.sh`.
   HPRC run 511-546 s on ada; 13 of 13 planted faults fail it. Against
   released packages it lists 26 windows in
   `scripts/pangenomeUndrawnChanges.json`, among them the examples gstt1, kir,
   nphp1, smn, defb, 17q21.31, chr16:32.28, plus dog amy2b and rice pstol1.
   Spot-checked: missing-sequence joins, gstt1's walker-credit site, and
   haplotypes cut by `readWhole`'s past-edge filter. `loaded: false`
   departures are not held to a branch, since gfa-tabix says they state no
   change (my call 12-19). Not judged yet: changes spanning the whole window,
   `leavePasses`/`rejoinPasses` placement, chr16's four converse flags,
   chr4:189.69's tandem copy drawn as two threads. Leftover on ada:
   `~/claude-scratch/change-gate-2/jb2hubs` (detached worktree), and the
   earlier session's uncommitted `~/src/jb2hubs-wt-change-gate` on a local
   branch also named `change-gate`: never push it. Then `graph-whole`: adopt
   releases, delete `readWhole`'s past-edge filter, strand-aware route test,
   the gate's list empty, the graph at heading-only windows; owner
   BEFORE/AFTER; one deploy.

## 12-19 evening (session eb1d3f)

- Core `not-in-graph` CI green at cb2d5371 (the HLA-II open-node test has
  60 s).
- Trial rebase of open-ends onto walker-credit-2 163f0f5, not pushed:
  laptop graph-fold branch `open-ends-trial`; ada
  `~/claude-scratch/oe-trial/graph-fold` branch `t2` (60a597c) adds the
  oxfmt of `docs/result.md` and goldens regenerated at each commit
  (`bin/regolden.sh` as `rebase -x`). Conflicts: goldens, and
  `docs/result.md` (kept walker-credit's text plus open-ends' `clippedBp`
  clause). With 2a33105 gone two open-ends tests change: read-ends "keeps its
  own sequence…" draws `a ins:a:3200:p p~q`, "the outermost comes back at the
  end the walk starts at" `a ins:a:3050:p p~q` (the end run still comes
  back). Each commit's golden count equals its message (97, 721, 3,130, 231,
  395, 52); 292 tests, lint, format, typecheck green. Core 5cd39d36 linked to
  it (`oe-trial/core`) draws the six loci byte-identical to
  `floor-hollow/pics/5cd39d36`; all nine owner loci in `oe-trial/pics/trial-1`.
  For 5.0.0: replay on walker-credit's release the same way.
- jb2hubs change-gate review (Fable, `ada:~/claude-scratch/review-change-gate-1`):
  go with changes. Before the filter deletion: spanning departures kept and
  counted (3,086 in 32 windows, dropped today), `covered` used both ways
  (chr16's two converse lines are the check's), `loaded: false` judged
  (17q21.31's inversion haplotypes undrawn, unreported), refusals a listed
  state, every thread end judged. Fixed at `change-gate` b1ec29dd484b
  (pushed; `ada:~/claude-scratch/change-gate-3`), not yet re-reviewed: ask
  the same reviewer to check the fixes (`review-change-gate-1`'s plants all
  fail now, 22 of 22). The list is 53 windows, 143 problem lines (90 "no
  thread leaves and rejoins there", 38 thread ends with no tip, 10 changes
  not drawn, 3 unloaded not drawn, 1 record, 1 converse) plus per-window
  `spanned` (3,051 haplotypes, 31 windows), unloaded counts and a `drawn`
  state (refused: amy1, arabidopsis knob, rpp1, rpp5). 456 s. chr14:104.24
  was the check's error: HG03831#2's spanning departure is another contig.
  Newly seen false pictures: no tip at chr13:83.91 (201 haplotypes after a
  5.1 kb deletion), MHC-HLA (18), rice PSTOL1 (16), chr16 (50); chr16
  NA20129#1's second pass in two unjoined pieces; 17q21.31's 39 inversion
  carriers undrawn. Holes: departures no record names where no call; the 1
  kb drawn margin; KIR's truth shares the runs reader; breaks under 1 kb.
- Outside check done (`ada:~/claude-scratch/outside-notinfile/claims.jsonl`,
  407 claims at seven windows, each haplotype's HPRC r2 assembly by minimap2
  plus the 63.6 GB source GFA's W lines): every bp and every hollow-or-solid
  matches the GFA, but 118 disagree with the assembly by 1 kb or more on the
  place or nature of the stretch. chr10:46.80 all 29: an inversion of
  GRCh38 46.84-47.46 Mb between segdups, clipped; chr15:20.29 16 of 19: the
  stretch starts with 9.6 kb of GRCh38 20,310,432-20,320,026, so the
  haplotypes leave 9.6 kb later than drawn; chr10:133.41: 3.5 kb of reference
  first; chr1:2.63 72 of 354 on another copy of a tandem array. Agree: chr7
  (a 38 kb tandem copy around 24.6 kb of N, no new bases: see
  walks-release-path.md), chr2, chr16. Whether to ship, change
  or hold the drawing: Fable review (`review-leftout-fable`) and an
  independent Opus read (`review-leftout-opus`) done; both say not as built.
  Fable: the place the record stops is true (407/407 against the GFA); what
  fails is "where the sequence parts from GRCh38" and "not GRCh38". Its fixes,
  all removals: (1) hollow is the left-out bp alone, the held steps either
  side stay solid nodes (156 of 371 partly held nodes draw solid with over
  half left out; solid is keyed as held off the path), dropping the 1 kb
  hollow rule and the "N bp here, M bp of it" hover; (2) row text never calls
  left-out bp "its own" (core `departures.ts`, live: "658 kb of its own, 658
  kb of it left out of graph" is false at chr10:46.80); (3) the page puts no
  hollow branch on a thread in a "No change of 1 kb or more" row (chr10:46.80
  after-page). Opus: joined records (4.3, chr7, chr2, chr16, chr10:133.41) are
  placed right; the two worst falsehoods (chr10:46.80 inversion, chr15's 9.6
  kb) are open ends past the window, graph-fold 5 only; an end whose walk is
  on GRCh38 for under 90% of its last 200 bp flags 7 of 8 bad distinct ends
  and 3 of 15 good (thresholds post hoc, 7 windows): state no departure there,
  as `placementChoice` does; docs say the haplotype's copy is what is missing.
  **My call (12-19):** hold core's release; build Fable's three removals and
  Opus's docs line; validate the end-on-reference signal on a fresh sample of
  windows and adopt the gate if it holds; the open-end question goes to the
  owner page with BEFORE/AFTER (chr15, chr10:46.80, chr1), one checkbox. The
  owner said 12-19 "we are low on tokens ... no more subagents after that":
  this session started none after the three in flight. Core 3b992955
  (local) fixes test comments that had chr10:133.41 and chr2:205.04 going
  back over the reference; their records are forward.
- AFTER-page harness: `ada:~/claude-scratch/after-page` (jb2hubs change-gate
  clone, website's core linked to `oe-trial/core`, `astro dev` on port 4391,
  `shot.mjs <base> <out> name=region…`).
- Core d47a4c20 (pushed): key row, hover and lifted-walk key say `left out of
  graph`, as released `departures.ts` does, in place of the 12-18-rejected
  `length known, sequence not in the file`. 3445 green on 4.3.0. Against the
  trial graph-fold eight fail: the five owed (HLA-II, four `looseEnds`), the
  two `threadFoldGaps` fixtures stating `missingBp > ownBp`, and
  `index.test`'s entry walk (the symlinked path; recheck on npm 5.0.0).
  Gotcha: the trial graph-fold also says 4.3.0, so vitest's cache served it
  under 4.3.0's name until `.vitest-cache`/`.vite` were moved aside
  (`oe-trial/moved-caches`). Add `left out of graph` to the claims sweep's
  `templates.tsv` before the jb2hubs deploy.
- Plugin branch `not-in-graph` (608270a6, local, unpushed until core is on
  npm): `foldedNodeTip` adds `notInFileText`. Owes a HoverTooltip test.
- The plugin's "four unpushed key-column commits" are on origin/main and in
  13.5.0: no owner call left there.
- walker-credit (session b09c9e) went idle 12-19 16:22 with its fixes
  committed locally, nothing pushed or released, one blocker left: graph-fold
  5.0.0 still waits on it.
- Page with packages alone (`after-page/shots`, mixed states, retake):
  chr15:20.29 draws its 29 kb departures past the edge; chr7, chr2 heading
  only, chr16, chr1 "Changes here are not listed." with no graph, as live.
  graph-whole is what changes them.
- Video tours told 12-19: K12's 7.1 kb deletion (CFT073#1, 93 bp own,
  missingBp 0, leaving past the left edge) changes only by the node floor with
  small sites on; with them off the 0 bp end node takes the tip. It refilms on
  released packages once core and graph-fold 5 are out: tell it then.

Waiting on this thread: the video-tours session holds an arc in place of
the tip (`looseEnds.ts`) until not-in-graph lands, then offers it as one more
pair on the owner page. Tell it when core lands, and what the branch draws for
the pggb K12 cut chr:1,004,500-1,004,961 (node 416848+, a 7.1 kb deletion past
the edge, today a '93 bp' stub).

Open: an outside check for sequence the graph lacks (the source GFA's W
lines or an assembly-based callset) before stage 3's owner page; `recordJoin`
ignores `leavePasses`/`rejoinPasses`.

## Left in place

jb2hubs worktrees `quiet-window` (reverted note), `quiet-graph` (rejected
prototype, 36b71ef) and `graph-refuse` (dropped refusal, unfinished): none
merged; delete with the owner's go-ahead. ada: `~/claude-scratch/graph-loss`,
`graph-loss-plan`, `gf-open-ends`, `change-gate`, `exec`, `quiet-graph`;
`~/scratch-quietreview`. The owner's brief: claude.ai artifact
1yVzuWVgDePCDouUvJh94F.

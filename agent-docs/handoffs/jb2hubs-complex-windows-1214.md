---
name: jb2hubs-complex-windows-1214
description: What is still open on the jb2hubs pangenome page after the complex-window and inversion deploys of 16 December - the plugin release that carries the corrected hover counts, the fly and rice pages on hold, and the AMY1 view. Read before releasing bandage-core or touching the page's refusal rules.
---

# jb2hubs complex windows and inversions

The page is live with the refusal rules, the inversion rows and the inversion
drawing. How each came about, with every log path, is in this file's history
(`git show 368082e:agent-docs/handoffs/jb2hubs-complex-windows-1214.md`). What
the page does is in jb2hubs `agent-docs/reference/PANGENOME_PAGES.md`, and how
the drawing works is in bandage-core's ADR-009.

## Live

- jb2hubs main 91e18f8c on bandage-core 31.2.1. It needs no bump to 31.3.0: of
  its 15 examples folded at 1 kb, none draws differently, and the page has no
  hovers
- bandage-core's claims gate is green, with no red to read past
- 31.2.0 drew no mark for GSTT1's row "GSTT1 gene, 2.2 kb inversion": the
  lane's 3 px change of place over a 10.5 px run failed the straightness test.
  31.2.1 measures the nodes
- Nothing had caught it. The claims sweep asks for a step only where the
  inversion fills 3% of the window (GSTT1's is 1.4%), the fixture held the
  plain row, and the click check clicked the first match.
  `checkPangenomeGraphs` now asks for one on every plain inversion row of
  1.25% or more; it failed on that row alone on the live page before the fix

## Open

1. The plugin's hover counts are right on its main (bandage-core 31.3.0 on
   graph-fold 4.2.0: 464 and 91 at GSTT1 over 300 kb) and reach users with its
   13.0.0, which ships with gfa-to-tabix 6.0.0. The plugin's
   `agent-docs/todo/next-release-is-major.md` says what to show the owner first
2. `../todo/fold-turned-beside-drawn-change.md`, what those counts still miss
3. jb2hubs `fly-mc` and `rice-mc`, local only, hold those two page deploys.
   Their rows wait on each dataset's callset and the VCF names check
4. AMY1's copy-number view went live on 17 December (jb2hubs 8698f5e,
   release 20261217T204401Z). Its gates, reviews and known limits are in
   jb2hubs `agent-docs/reference/PANGENOME_PAGES.md`. The two leftovers are
   jb2hubs todos `lanes-failure-plain-reload` and `cli-to-rc2-after-v4-check`

## Settled

- Inversions are marked under stress only, at their true length. FMMM keeps its
  layout and marks nothing
- A window's rows and graph are refused separately. With its rows withheld
  (AMY1, LPA, SMN, NPHP1, DEFB) it says "Changes here are not listed." and
  points to no other view
- A window wholly inside an inversion reads the haplotypes that carry it as the
  reference (graph-walks `docs/structural-forms.md`, "Limits"), so
  chrX:154350000-154380000 shows a heading alone
- Before any page goes to the owner, a naive reader walks every window and
  every link on it

## Superseded branches

bandage-core `inversion-bow`, `inversion-direction`, `inversion-highlight` and
`inversion-step`; jb2hubs `inversion-bow`, `inversion-rows`, `unplaced-count`
and `core-31-1`. None is to be merged.

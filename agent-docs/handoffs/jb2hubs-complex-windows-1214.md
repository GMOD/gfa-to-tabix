---
name: jb2hubs-complex-windows-1214
description: What is still open on the jb2hubs pangenome page after the complex-window and inversion deploys of 16 December - the hover counts that keep bandage-core's gate red, the plugin's bump, the fly and rice pages on hold, and the AMY1 view. Read before releasing bandage-core or touching the page's refusal rules.
---

# jb2hubs complex windows and inversions

The page is live with the refusal rules, the inversion rows and the inversion
drawing. How each came about, with every log path, is in this file's history
(`git show 368082e:agent-docs/handoffs/jb2hubs-complex-windows-1214.md`). What
the page does is in jb2hubs `agent-docs/reference/PANGENOME_PAGES.md`, and how
the drawing works is in bandage-core's ADR-009.

## Live

- jb2hubs main 91e18f8c on bandage-core 31.2.1
- 31.2.0 drew no mark for GSTT1's row "GSTT1 gene, 2.2 kb inversion": the
  lane's 3 px change of place over a 10.5 px run failed the straightness test.
  31.2.1 measures the nodes
- Nothing had caught it. The claims sweep asks for a step only where the
  inversion fills 3% of the window (GSTT1's is 1.4%), the fixture held the
  plain row, and the click check clicked the first match.
  `checkPangenomeGraphs` now asks for one on every plain inversion row of
  1.25% or more; it failed on that row alone on the live page before the fix

## Open

1. `../todo/fold-drops-small-inversions-from-counts.md`, next. At GSTT1 over
   300 kb the plugin's hover says 375 haplotypes for 464, and 2 running
   opposite to GRCh38 for 91. bandage-core's claims gate stays red on those
   three claims until it lands, so each release is read against them by hand
2. The plugin's bump to 31.2.1 takes `docs/config.md` from its `core-next`
   branch, which bandage-core's CI tests meanwhile. Delete the branch once that
   lands
3. jb2hubs `fly-mc` and `rice-mc`, local only, hold those two page deploys.
   Their rows wait on each dataset's callset and the VCF names check
4. AMY1: `../todo/amy1-copy-number-view.md`. The owner gave the build a go, and
   the deploys it waited on are out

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

---
name: paper-graph-figures-and-timings
description: The paper's graph figures and pggb chrY timings were redone on plugin 10.6.0 (figure configs pin it; jb2bench 3dfbcca timed to drawn and 109fcc8 writes the numbers as TeX macros); what the resubmitted text and the four waiting text cards say is not checked here.
metadata:
  repo: paper, jbrowse-components, jb2bench
---

# The paper's graph figures and timings on one plugin release

Status, 10 December: jbrowse-components' paper figure configs pin graph
plugin 10.6.0 (6d84327349), Figure 5b's callout was moved off the arch
(9cdcb7a82d), and jb2bench holds the pggb chrY run timed to drawn on plugin
10.6.0 (3dfbcca, 23 November) with the numbers as TeX macros (109fcc8). The
local `~/src/gpupaper` copy (last commit 21 November) still says "a graph view
drew 15 in 0.4–1.3 s"; whether the resubmitted text and cards C6, C10, C12c,
C17b and C17c took the new numbers is not known from here. Below is the
record the work started from.

The paper session that started this ran out of quota on 22 November; its
scratch files are in
`~/src/walks8-evidence/sessions-20261122/paper/`, and its pages are private
to the `~/.claude` account, so a session under another config publishes
anew from `approve/` and `compare/` there.

## Figures

- Re-render Figures 2, 5 and S7 from their jbrowse-components specs
  (`website/scripts/specs/paper-cohort.ts`, `paper-hprc-workspace.ts` and
  `paper-hprc-minimap2.ts`) with the graph track's `key: 'overlay'` and
  `extent: 'view'`, which colours, labels and pins only the view.
  `~/src/jbrowse-components-keyoverlay` holds uncommitted changes to
  `graph-fixtures.ts` and the first two specs.
- Figure 2's graph track needs 320 px, not 270, so the key clears the
  drawing.
- Figure 5's callout box is clipped at the right edge and its arrow covers
  the 2.5 kb label.
- Figure 2c: the 114 kb detour's left end sits about 55 px early, since the
  layout places nodes by length, not position. Not asked to be fixed.
- Figure S7 is reshot with the walk rows as the upper track.

## Timings

- **The paper's pggb number is the time to load the graph, not to draw it.**
  jb2bench's `cutMs` stops when the view holds a graph; layout and drawing
  come after. The sentence "a graph view drew 15 in 0.4–1.3 s" and cards
  C17b and C17c quote it as drawing. Measured on ada on 2026-11-22
  (`~/work/scratch/cut-speed-prof/out/`, copied to
  `~/src/walks8-evidence/sessions-20261122/takeover/pggb-retime/`), until
  the layout is in place and two frames have painted, the eight dense
  windows of 14,000–17,600 nodes take about 2.6 s on plugin 9.0.0.
- **On 10.4.3 those windows take about 85 s, with the tab frozen.**
  bandage-core 14.3.4 does not change that. One profile puts 73 s in
  `runsAlong` and `distanceToSegment` (`src/util/edgeCurves.ts`), which test
  every sample of a deletion edge against every skipped node.
- **bandage-core 14.3.5 fixes that:** the same windows draw in 8.5–10.5 s on
  a plugin build with it, with byte-identical screenshots. What is left
  against 9.0.0 is the FMMM layout in the worker, 5.9 s against 1.3 s for
  the 14,142-node window, and about 1.9 s of main thread against 0.5 s. A
  laptop session is finding out why.
- **Load time is back to 9.0.0's with 14.3.4:** the drawn windows load in
  0.4–1.2 s (median 1.1 s) on the plugin's `cut-speed` build, where 10.4.3
  took 0.4–3.4 s (median 2.6 s). Nodes, requests and bytes are identical in
  every window.
- **The dense pggb windows are mostly not those windows.** Of the 14,142
  nodes drawn at `chrY:17,123,157`, 114 are the window's own graph; the rest
  come from megabases away, kept because their links' stored places lie
  either side of the window: `todo/dense-pggb-chain-joints-drawn-as-skips.md`.
  The paper's "up to 17,570 nodes" counts them.
- jb2bench's `scripts/pggb/index.sh` indexes with the bare command, which
  writes the anchored layout; `gfa-to-tabix build` writes a plain GFA in the
  contig layout because of this fault. After the fix, measure both layouts,
  nodes drawn against nodes joined to the window, the share of each
  window's reference steps drawn, and later-pass windows on their own.
- That run's load times are 0.4–0.45 s for six windows and 0.84–3.4 s for
  nine; where the paper's 0.4–1.3 s comes from was not found.
- **Measured since:** indexed with `build` (1 min 57 s, 10 GB peak), the
  same 19 windows draw 40–858 nodes each on released code in 0.5–0.9 s to
  drawn, none refused. That is the honest benchmark of this graph today:
  re-index in jb2bench with `build` and quote time to drawn.
- jb2bench e1e038c holds the 22 November rerun with 10.4.3. The hosted HPRC
  numbers are unchanged.
- To redo for the paper: time to drawn, on the released plugin, with
  `drawn-local.sh` there, and reword the sentence to say which clock it is.
  `scripts/pggb/trace.sh` takes only a released version, not a local build,
  and writes no store reference since beta.22 resolves one to the store's
  latest.

## The pggb re-measurement

Set up on 2026-11-22 and run on 23 November (jb2bench 3dfbcca, plugin
10.6.0); the steps below are how it was run.

- **Scripts:** jb2bench branch `pggb-drawn-clock`, d28834f, in
  `~/src/jb2bench-pggb-drawn`, unpushed, its message saying the run is
  partial. `index.sh` indexes with `gfa-to-tabix build` (`LAYOUT=anchored`
  for the bare command), `trace.sh` loads the plugin from its versioned URL
  and records time to loaded and time to drawn, and
  `scripts/pggb/reference-steps.mjs` counts how much of each window's
  reference the drawing holds.
- **The index:** ada,
  `~/work/scratch/graph-repro-2026-11-22/data/pggb/contig/`, the anchored
  one beside it. A quiet build took 1 min 57 s at 10 GB.
- **To run,** on ada at a 1-minute load under about 8, with the branch's
  scripts copied into the run copy and the plugin set to the current
  release: `cd ~/work/scratch/graph-repro-2026-11-22 && export
  PATH=~/.local/node/bin:$PATH && PLUGIN=<version> LAYOUT=contig
  scripts/pggb/trace.sh && PLUGIN=<version> LAYOUT=anchored
  scripts/pggb/trace.sh && LAYOUT=contig nice -n 10 scripts/pggb/index.sh
  && LAYOUT=anchored nice -n 10 scripts/pggb/index.sh`. Then commit the
  rows, fast-forward jb2bench main and push.
- **To check against:** on plugin 10.6.0 the 17.12 Mb window drew 114
  nodes and 155 links from the `build` index and held all 71 of its
  reference steps; the 21.92 Mb window held 153 of 1,075.
- The revisited-reference study's advice: time the walk file too, on
  seeded windows of each kind, since this times the index. The owner's
  note asked for a spread over many windows and called the number "not
  super critical".
- The record of 2026-11-22 is
  `git show 16374b2:agent-docs/handoffs/2026-11-22-laptop-takeover.md`.

## A spread on ordinary windows, 2026-11-22

Rows on ada in
`~/work/scratch/cut-speed-prof/out/spread-2026-11-22/rows.jsonl`; the report
is `reviews/timing-spread.txt` in the evidence folder. Three runs a window,
builds interleaved, plugin 9.0.0, 10.4.4 and the 10.5.0 code.

- **Hosted HPRC Minigraph-Cactus, graph view, 186 windows of 10 kb to 1 Mb:**
  loaded in a median 0.47 s and drawn in a median 0.6 s on every build,
  under 1.4 s for every window. The 10.5.0 code against 10.4.4, window by
  window: 1.00 (0.91–1.08).
- **The graph track in a linear view, 26 windows:** drawn in a median 0.56 s.
- These graphs are small: 174 of the 186 hold under 500 nodes and the
  largest 2,655, since the hosted track folds small variants. Time to
  drawn passes 1 s near 1,000–1,300 nodes.
- **Its pggb rows are of the anchored layout** and say nothing of the graph;
  the machine was at load 10–28 for them.

## Text cards waiting on the release

In `approve/cards.js` and `approve/index.html`:

- C6, Code availability: one plugin version for every graph figure and
  measurement.
- C10, Figure S7's caption: the upper track draws the rows of Figure 5.
- C12c, the response letter's "Graph plugin" item.
- C17b, the Results' pggb chrY timings, and C17c, the letter's "Plain GFA"
  line for Reviewer 1's comment 3. C17a, the hosted graph timing, does not
  wait on the release.

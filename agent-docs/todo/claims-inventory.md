---
name: claims-inventory
description: List every sentence and mark the fold and the graph readers can show, each with the condition in the data that makes it true and a checker that fails when it is not, run over a randomized genome-wide window sweep against the VCF. Anything without a provable condition is removed. Next after the fold-from-runs release.
metadata:
  repo: gfa-to-tabix
---

# A claims inventory for the readers

## Status, 7 December

- **Zoom invariance:** the sweep reads each window again at half, double and shifted a quarter each way (`zoom.mjs`) and adds jb2hubs' rows and graph (`hubs.mjs`); `gate.sh` is the few-minute subset, `scheduled.sh` with `claims-sweep.service`/`.timer` the weekly full run (not installed). Results: `results-20261207.tsv`. The plugin's and panbandage's text holds; their unstated fold threshold is `fold-threshold-unstated.md`. jb2hubs' rows carried four false claims (a hover naming one member's sizes, carriers leaving out rare forms, an unstated floor, edge-site changes read as the reference), fixed on jb2hubs main a7e75e21, where the full forms route still finds rows named without a member's small departures beside the change and carriers that vary with a read's sites (`results-20261207-forms.tsv`, `jb2hubs-row-names-beside-small-departures.md`, `jb2hubs-headline-names-one-size-counts-all.md`); the sweep also holds each range's ends to a member's own size, the headline's share to the reference row, the reasons of the row of left-out haplotypes ("not read whole here" past the read's edge, "change of 1 kb or more, not split out" inside it; jb2hubs main 7eb787fd) to each haplotype's walk, and fails on a lost read (`expected-lost.tsv`). `gate.sh --hubs` runs from jb2hubs' `presync`, and the reader's and bandage-core's `preversion` run `scripts/claims-gate.sh`, which packs the package and gates the tarball on the plain routes and on jb2hubs main's page (graph-walks 72f6202, bandage-core f66aaed6); a label renamed in bandage-core turned it red, one the gate's three windows never print (the key's "%" line) did not.

## Status, 6 December

- **The 27 November fix order has shipped,** except one guard: hover event lines out (plugin bf918fba, bandage-core 72f47c2), clustering only sites with identical breakpoints (graph-fold 16bd317, 5eb5840), "folded away" reworded (bandage-core 72f47c2, fded165), haplotype counts for depth and width keys and scoped edge nodes (bandage-core 72f47c2). Fold from runs landed on 26 November (graph-walks 10.1.0, bandage-core 14.10.0, plugin 10.13.0).
- **False on screen:** "{bp} not read across the region" (graph-walks `src/text.ts:110-125`, shown by plugin `hollowWalks.ts:196-198` in the pane menu and `:107-110` in the synteny notes, panbandage `hollow.ts:266,324`). Its bp is the walk's hollow bp over the whole read, the region and 1 kb of context each side: chrY:11,572,838-11,592,837 says 1.1 Mb for HG03225#1 where the region alone reads 1.0 Mb. Fix: drop "across the region" in the reader's text, and the plugin's menu sub-line, which then repeats the title.
- **Shares on a folded hollow cut are true:** the guard at bandage-core `graphLabels.ts:281-285` is lost after a fold, but the reader hollows only runs off the reference, so a hollow walk keeps its reference steps; 209 of 209 such shares match the walk rows. graph-fold still exports the dead `variationLabel`, `trackLabel` and `referenceLabel`.
- **Sweep:** branch `claims-sweep` runs on bandage-core 26.0.3, @gmod/gfa-tabix 13.2.2 and graph-fold 2.2.0, with core 26's strings in `inventory-26.tsv` and its results in `results-20261206.tsv`. Next: the fix above, then wire the sweep into a gate.

## Why

On 26 November the owner, after the final truth review of the fold from runs: "its very concerning in an existential way that readers have so much trouble with false labels. what hope do we have for 'correctness'". They agreed to this plan.

Nearly every false label found that week sat at a boundary of what the reader read:

- the window's edge: "walk starts inside the window" for 388 of 464 haplotypes at HLA class II;
- the read's own cap: `lead:`/`tail:` stubs and "sequence off the reference ... 1 kb", which state the cut's context. graph-fold 1.2.0 can draw them (`fold.ts` around lines 675 and 831), but a scan of 71 windows with plugin 10.12.0's own path found none, since its cut starts and ends each walk on the reference; only the unreleased contained runs read drew them, and graph-fold ccb66af removes them;
- a contig's end: "walk ends inside the window" where the haplotype carries on in another contig;
- placeholders and abridged pieces, in earlier rounds.

Inside the window, the drawings agree with the VCF (774 of 776 HLA carriers, 306 of 306 at the probe window). Claims have been found one picture at a time, by reviewers. The memory note "prove format invariants" names the cause: repeated corner cases mean no claim was stated.

## What to build

- **An inventory:** every sentence template and mark kind graph-fold and bandage-core can produce (events, branch labels, hover lines, key lines, length and share labels, stubs, arrowheads, refusal messages). For each one:
  - the condition in the walk data or the VCF that makes it true;
  - which hosts show it (plugin hover, key, jb2hubs, figure export), so dead text is known as dead.
- **One rule for boundaries:** a claim that depends on data the reader did not read says nothing. graph-walks' `edge` end kind is the first case.
- **A checker per claim,** run over a randomized genome-wide sample of windows (not the showcase loci), against the raw vg-deconstruct VCF and the walk data. Each checker must fail on a planted break.
- **Removal:** any claim without a provable condition, and any dead text, is removed rather than reworded.

## Order

After the fold-from-runs release (`fold-from-runs.md`). Plan it with one read-only Fable planner, review the plan with a fresh Fable, then implement with Opus.

## Planned and reviewed, 27 November

- Plan (Fable planner) and its 67-row inventory: `~/src/walks8-evidence/sessions-20261127/claims-plan/` (`plan.md`, `inventory.jsonl`). A fresh Fable review accepted it with changes; its probes are on ada in `agents/claims-review/`.
- The review's corrections, checked in code:
  - "N folded away" is not sound: at cut ends the read's own lead and tail bp are absorbed into it (graph-fold `fold.ts` around 1015-1022 and 1104-1111, `variationOf` around 160-171), up to about 1 kb.
  - The "n of m" denominator counts the reference and leaves out departing haplotypes (`runs.ts:168`, `fold.ts:1357`).
  - Node depth and link passes count pieces under a key that says walks (bandage-core `threadFold.ts:386-392`).
  - "In place of" ignores link sides (`referenceSpan.ts:22-28`), so a `join:` node can print a span that nothing replaced.
  - The inversion call is a window vote (`fold.ts:666-669`).
- Both Fable reads recommend removing the plugin hover's graph-fold event lines (and with them every graph-fold sentence), shipping depth-as-haplotypes in the same release, and keeping `ThreadEvent` as data.
- Amended order:
  - a sweep over all three fold routes (contained runs, the website's cut fold, the plugin's cut-fold fallback), red on the released stack;
  - an owner page with BEFORE/AFTER pairs for the hover lines, `lead:`/`tail:` nodes, "folded away" and the website's shares;
  - one graph-fold major plus the core hover fixes;
  - VCF checks on printed strings;
  - shares;
  - mark checks from figure data;
  - host and structural-forms text;
  - gate wiring.
- Built: the sweep, gfa-to-tabix branch `claims-sweep` (480 seeded windows, three reads each; red on the released stack, each planted break caught).

## The sweep's failures classified, 27 November

A fresh Fable read sorted each failure family against the walk rows and the raw VCF: `~/src/walks8-evidence/sessions-20261127/claims-classify/reply.md`, probes on ada in `agents/claims-classify/`. The wider read is not the truth: in several families it is the false one.

- **False, the picture itself:** clustering redraws a site at its leader's breakpoints with slack of 5% of the event size (graph-fold `cluster.ts` `near`, `clusterTolerance` 0.05, on from bandage-core `threadFold.ts:488`), not bounded by the fold threshold. A haplotype is drawn walking 2,552 bp it does not walk (chr18:20,853,563, depth 92 against the VCF's 88), and one walked against GRCh38 drops out (chr20:30,005,257, 877 bp at a 50 bp threshold). Depth, "walked against" and share numerators inherit it. Fix: cap the slack at the fold threshold.
- **False, text:**
  - "n of m": m is every haplotype with a piece anywhere in the read. Remove the hover event lines (plugin `HoverTooltip.tsx` `eventLines`).
  - "N folded away in each" grows with the read's context (2 kb, 4.1 kb, 11 kb at 1, 3, 10 kb context for one thread). Print the count alone, or leave lead and tail bp out in graph-fold.
  - Website shares: the denominator is every haplotype with a step in the read (`graphLabels.ts:262-311`), and the abridged guard is lost after folding (`graphLabels.ts:269`).
- **True but unscoped:**
  - a folded reference node at the read's edge prints a length, range and node count that end where the read ends;
  - lane-width keys and hover depth count walk records under the word "walks".
- **True, a checker artifact:** "in place of" on open branches; the sweep keys an open node by one flank and its closed twin by two (`printed.mjs:32-35`).
- **Not traced:** "HG00097, HG00097 among them" (ambiguous, on the website's lane labels), the `join:` node span, the website's length labels on nodes gone in the wider read, how often a cluster shift exceeds the threshold.
- **The sweep's criterion changes:** per-haplotype claims are held to the stretches of the same read within the fold threshold; drawn-object claims to the fold's own members; the wider and deeper reads stay for two invariants (numbers do not change with context, a closed site's size equals its rows); an open node is keyed by its breakpoint and far position.
- **Fix order:** hover event lines out; the clustering cap; "folded away"; website shares; haplotype counts for depth and width keys; edge nodes scoped.

## Clustering redirected, 27 November

A Fable design review (probes on ada in `agents/fold-steer/`, fixture `stack.mjs` reproduced here on graph-fold `claims` 08de756) broke the cap at the threshold:

- Two adjacent sites of one run move independently, so a walk `a c d f` over reference `a b c d e f` (c and d 999 bp, threshold 1,000) is drawn `a f`, off 1,998 bp it walks.
- At chr18:79,016,295-79,036,295 (1,000 bp) 89 sites change leader between the narrow and the wide read.
- Ruling: cluster only sites with identical breakpoints, merging inserted lengths within the threshold. Over the sweep that draws 4,211 branches, against 3,925 released, 4,406 capped and 9,986 unclustered (reviewer's emulation, open sites and reverting runs left out). Whether a 5% length bound stays is settled by BEFORE/AFTER pictures.
- With it: exact depth (a haplotype counts on a node it walks at least 1 bp of; 34,433 pairs in the sweep count one that walks none), and the "folded away" amount kept once it excludes the reader's context.
- Checks, per haplotype against its own stretches in the same read: departures at its own breakpoints; on a reference node exactly where the unclustered fold puts it; inserted length inside the box's stated range.
- Seen and not in this batch:
  - many hidden gaps add up: at chr15:21,474,653-21,574,653 (1,000 bp) HG02738#2 is drawn on a 32,985 bp node of which it walks 8,506; 22,270 drawn pairs in 113 windows miss the threshold or more in total;
  - a short run at a walk's end is drawn in a narrow read and hidden in a wider one (`chain.ts:116`), not measured;
  - 23 windows stay over 50 branches under every rule, the collapsible-bubble layer's job.


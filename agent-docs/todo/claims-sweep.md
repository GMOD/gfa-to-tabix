---
name: claims-sweep
description: What is still open in the claims sweep (docs/walks-container/checks/claims-sweep/): what the full run's summary and templates leave open, gate windows and plants, checks that pass almost anything, the fold key line as scope, the gate's old no-call words, page states and datasets it never renders, and fold claims never traced. What the sweep is and what it found is in ../reference/claims-sweep.md.
metadata:
  repo: gfa-to-tabix, jb2hubs, graph-fold, bandage-core
---

# Claims sweep: what is left

The sweep, its gate and its findings are described in
[the reference](../reference/claims-sweep.md). Paths below are in
`docs/walks-container/checks/claims-sweep/` unless named.

## The full run

The full sweep passed end to end on 17 December: 480 windows on @gmod/gfa-tabix
14.2.0, bandage-core 31.8.0, graph-fold 4.2.0 and jb2hubs be826bb8, with no
uncovered claim and no unlisted template
(ada:~/work/claims-gate/scheduled/, the 20261217 run). Still open:

- `summary.json`'s `failures` lists every red claim, covered by
  `expected-red.tsv` or not; list the uncovered apart
- "{n} of {n} genes named" and the too-tangled error hold `none`, so a full
  sweep that shows them is red until a truth check holds their numbers (the
  too-tangled error showed at four windows on 14 December)
- `haplotypeFacts`' strict reading leaves out edge sites, which gfa-tabix's
  site rule counts, so at chr2:89,860,618-89,960,618 (IGK) it placed 432
  haplotypes where gfa-tabix placed 430. The page sentence that showed it is
  gone (jb2hubs remove-claims), so nothing is red; hold it to gfa-tabix's
  documented rule before a page states that count again

## What the page says over every haplotype of the read (jb2hubs 26b02b8, ed152d5)

- The headline, "N% of haplotypes here have no change of {bp} or more", and
  each row's share now count those with no call in the denominator. Where
  many have no call (215 of 462 at chr16:14.93 Mb) the sentence states the
  least share the walk file allows as the share; the haplotypes with no call
  may make no change either. The sweep holds the arithmetic (reference row
  over every haplotype of the read), not this reading of it: a call for the
  owner and jb2hubs

## Gate windows and plants

- `gate.sh` reads 22 windows (`gate-windows.jsonl`), picked where faults were
  once found. None is PGA (chr11:61.2 Mb), RHD, HP, HBA or GSTT1, whose rows
  and cards @gmod/gfa-tabix 13.4.1 with jb2hubs' truth-1210 changed. A
  renamed key line (the "%" line) once passed because no gate window printed
  it
- Choose windows by greedy set cover over the claim families each window
  shows in the full sweep's log (`claims-sweep.mjs:686`), about 8-10, plus
  chr8:40,885,235 and chr17:26,848,696, where the headline was false
- Plants that are wrong at every zoom (some now change with zoom, so a steady
  miscount passes): carriers +1 everywhere, aligned and placed swapped, an
  inversion's size × 1.1, a `readingSentence` count +1
- Plants sit on chr4 and half-width windows, not where bounds are loose: an
  `other` count off by one would pass at chr1

## Checks that pass almost anything (9 December review of hubsTruth.mjs)

- `hubsTruth.mjs` groups alike changes into one row by the page's own rule
  (starts and ends within 500 bp, `SAME_CHANGE_BP`), so a flaw in that rule
  passes both; hold row membership to a rule of its own, such as the raw
  VCF's allele per haplotype at the site
- `row-versions`: "2 versions grouped here" held between 0 and 33 at chr1:146.95
  Mb, no haplotype surely in the row; `other` there held between 0 and 271
  for 214. Both need the page's grouping, which only a truth of forms could
  bound
- `reading-apart` passes whenever the page claims no rare structure
- `reading-under` ignores inversions
- `row-more` is agreement inside the page, listed as truth
- Sizes pass on any of three readings against one exemplar haplotype
  (`ownSizes`, `hubs.mjs:55-59`); `headlineCarriers` bounds from above only
- The loose reading of a row follows the page's own words ("versions grouped
  here", a missing "exactly"), so adding a disclaimer loosens the check
- `hubsTruth.mjs` has no tests of its own
- Property tests in jb2hubs on random departures: every stated count at most
  the haplotypes whose own sides lie in the stated range, every stated range
  holding each member
- A stricter gate rule than "held by something": a claim's two bounds are
  equal, or its template is declared interval-valued with a reason

## The fold's key line as the drawing's scope

- `expected-red.tsv` keeps `drawing:fold-scope`: the fold's threshold grows
  with the span drawn, so two reads fold under different thresholds.
  bandage-core 30.3.0 states it in one key line, "{n} sites under {bp}
  folded, {n} carried by most haplotypes"; `templates.tsv` lists it and
  `foldScope` holds its numbers (0b0862d, af75a55)
- Have the zoom route compare two reads only at sites of the larger of their
  two stated thresholds or more, drop the expected-red row, and prove the
  route red on a planted fold that hides a site over its stated threshold

## The gate's old words for no call

- `templates.tsv` keeps rows with "not aligned" and "aligned to only part of
  this window", jb2hubs' words before 2026-12-11, beside the new ones (its
  header comment names them), and `hubsTruth.mjs` reads the old as the new
  (`said`, `NO_CALL_PART`). A page that went back to them would pass
- Remove them once the deployed page has the new words, then run `gate.sh`
  on ada

## Page states and data the sweep never renders

- Named alleles: the cited-allele box and `carriersHere` are in no gate
  window, and they are the numbers most likely to be quoted
- Words and marks: "deletion", "not aligned" and the key are unheld, as are
  bar colours; `templates.tsv` lists `span.ui-mark.replacement` titled "{bp}
  deletion" and "{bp} insertion"
- States: the callset source, a clicked row, the loading lines, the box's
  error line and a drawing's timeout; the sweep reads a server render with
  stubs, not the deployed bundle
- Callset pages: no route renders one, so the size ranges in
  `jb2hubs-callset-pages.md` cannot be checked
- Abridged haplotypes: the abridged count is held only to the haplotypes it
  lists (`consistency:pageAbridged`), the graph's "{gene} · N of {bp}" to the
  annotation's length and the drawn window (`consistency:pageGenes`).
  Holding each listed haplotype as abridged needs a read with `unabridged:
  'none'`, the page's own read, so it would not be independent
- Windows: featured examples and gene loci at several widths are not gate
  windows
- Usefulness: nothing measures the share of haplotypes in no row (47% at
  chr1:146.95 Mb; at chr2:242.0 Mb 320 placed haplotypes sit in 243 rows of
  under 5 members)
- Datasets: `EXCLUDED = ['CHM13#']` and "GRCh38" are fixed in `hubsTruth.mjs`;
  `gate.sh` reads only HPRC

## Truth beyond the walk file

- The rows are held to departures as gfa-tabix decodes them, not to the raw
  VCF (decided, see the reference). Assembly-based calls on shared samples
  (HGSVC) are the next outside source, for the concern that the page's rows
  are ad hoc variant calls (`../reference/jb2hubs-allele-frequencies-vs-callsets.md`)

## Fold and hover claims not yet traced or settled

- An inversion's label in a hover is held by nothing, and at AMY1
  (chr1:103,610,001-103,760,000) three are wrong by `inversions.mjs`'s rule, that a
  haplotype reads half of the stretch or more backwards: "inversion 113 kb, 1
  haplotype" counts HG04199#1, which reads 19 kb of it so and skips 94 kb,
  "inversion 111 kb, 1 of 452 spanning haplotypes" HG03942#1 with 17 kb, and
  "inversion 113 kb, 1 of 444 spanning haplotypes" NA19043#1 with 49 kb.
  bandage-core 41.0.0 has the same three. Over the gate's windows of five species
  and their half, double and shifted reads, 61 of 70 such labels hold for the
  median haplotype they count, and the nine that don't are all at AMY1
  (27 December). A repeat's, a junction's and an out-of-order stretch's labels
  have not been tried
- "HG00097, HG00097 among them" on the website's lane labels; the `join:`
  node's span ("in place of" ignores link sides, `referenceSpan.ts:22-28`);
  the website's length labels on nodes gone in a wider read
- Whether the 5% length bound on merging inserted lengths stays (to settle by
  BEFORE/AFTER pictures), and whether exact depth landed (34,433 pairs in the
  27 November sweep counted a haplotype on a node it walks none of)
- Hidden gaps add up: at chr15:21,474,653-21,574,653 (1,000 bp threshold)
  HG02738#2 is drawn on a 32,985 bp node of which it walks 8,506; 22,270
  drawn pairs in 113 windows miss the threshold or more in total
- A short run at a walk's end is drawn in a narrow read and hidden in a wider
  one (`chain.ts:116`), not measured
- 23 windows stay over 50 branches under every rule (the collapsible-bubble
  layer's job)
- The abridged guard at bandage-core `graphLabels.ts:281-285` is lost after a
  fold; harmless while the reader hollows only runs off the reference
- graph-fold still exports the dead `variationLabel`, `trackLabel` and
  `referenceLabel`

---
name: claims-sweep-first-full-run
description: The first scheduled full claims sweep (480 windows, 13 December, ada:~/work/claims-gate/scheduled/20261213-0300) failed on 66 jb2hubs page claims and 175 unlisted templates. Triage found two page faults (one fixed in jb2hubs cecedfb4, one filed against the reader's widening) and three places where hubsTruth's truth lags the page's rules; until those are fixed every scheduled sweep is red.
metadata:
  repo: gfa-to-tabix
---

# What the first full sweep's red is made of

Stack: @gmod/gfa-tabix 14.1.0, bandage-core 30.2.0, jb2hubs 6355cfd2cf5e,
gfa-to-tabix 6b2b9e8. Triage scripts and outputs:
`ada:~/work/audit-1213/sweeptriage/`. All 66 failing site claims are on
`forms|page`, where `pageTruth` holds each rendered page's text to the same
window recomputed by `hubsTruth.mjs`; the 14 graph-route entries in
`summary.json`'s `failures` are each covered by a row of `expected-red.tsv`
and add nothing to FAIL.

Page faults:

- **"Haplotypes' changes run past {range}…" where none does** (11 ×
  `page:region-widened`; chr12:405319, chr4:189705349, chr5:97704271,
  chr20:52243327, chr2:3871609 and zooms of them): the reader's widening, not
  a crossing change, moved the window
  (`graph-walks-whole-read-widens-unconfirmed.md`)
- **"N of the M haplotypes the graph calls here have no change" of haplotypes
  with no call over most of the window** (`page:reading-compared`,
  `page:reading-apart` at chr5:46411820 and 46424320): the page judged "a
  stretch most haplotypes walk" among the rows' members alone. Fixed in
  jb2hubs cecedfb4, which judges it against the placed haplotypes too and,
  where every called haplotype is then set apart, leads the sentence with
  their reasons; `cases.mjs` holds it (red on the page before, with
  reading-compared and reading-apart)

Where the sweep's truth is behind the page:

- **No call.** The page calls a place with gfa-tabix's `calledOver`,
  `passedTwice` included; `writtenLists` in `hubsTruth.mjs` reads `covered`
  alone. chr16:14932805-14952805 and its narrow zoom give 22 claims over
  eight keys (row-members, row-count, row-change, row-name, row-sizes,
  row-look, rows-drawn, headline-share). Probably also the one or two extra
  "no call at part" haplotypes at chr1:108.38, chr14, chr3:90.7,
  chr10:41.70 and chr4:184.8 Mb, unchecked per haplotype
- **Edge reads.** The page reads each crossing run again 50 bp either side
  (`edgeReadSpans`) and gives up where that read joins the run further out;
  `hubs.mjs` makes one wide read 1 kb either side of every crossing run and
  drops it silently when it fails. not-read-whole and its share and title,
  `other`, and reading-apart at chr18:15.56 and chr10:41.58 Mb differ by one
  haplotype each way
- **Past and inside.** At chr18:20786246-20886246 the page says 20
  haplotypes have a change running past the window and each of the 13 in
  dispute has one (a 70 kb run from 20,851,485 to 20,921,479) beside a change
  inside; `haplotypeFacts` counts "running past" only for a haplotype with no
  change inside

Smaller:

- A row name can read "no call at 14.952 Mb" twice, where two places round
  to one position (jb2hubs)
- `summary.json`'s `failures` lists every red claim, covered by expected-red
  or not; list the uncovered apart

Unlisted templates, 175:

- 123 row names and titles: `~{bp}` sizes, "replaced by ~{bp}", "no call at
  {bp}" lists, "{change} at {bp}" and edge words that `template.mjs`'s
  `CHANGE` and its collapse rule miss; normalise them into `{change}` items
- 47 reading-sentence variants of has/have, is/are and clause subsets of "Of
  the other …": build the templates from the clauses in place of listing
  each combination. Two are real slips on the page: "0 of the 1 haplotype
  the graph calls here have", and a sentence splitter that does not split
  before "<1%"
- 5 new strings: jb2hubs' "too tangled to read; the page draws at most {n}"
  and "The map above lists its haplotypes' changes."; bandage-core 30.2.0's
  "a thread per pass through a node" and ", thinned to fit"; and "{n} of {n}
  genes named", a number nothing holds

---
name: claims-sweep-first-full-run
description: The scheduled full claims sweep (480 windows, ada:~/work/claims-gate/scheduled/) is red on jb2hubs' page. Of the 13 December 11:36 run's page claims, hubsTruth.mjs now holds all but one sentence, "Haplotypes' changes run past {range}" at two windows where a change only abuts the edge (the reader's widening); the unlisted templates are still to list.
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

- **"Haplotypes' changes run past {range}…" where none does**
  (`page:region-widened` at chr20:52243327-52343327 and
  chr2:3871609-3921609): a deletion ending at the window's first base
  widened the read (`graph-walks-whole-read-widens-unconfirmed.md`). Red in
  every sweep until the reader or the page changes; it has no row in
  `expected-red.tsv`
- **"N of the M haplotypes the graph calls here have no change" of haplotypes
  with no call over most of the window** (`page:reading-compared`,
  `page:reading-apart` at chr5:46411820 and 46424320): the page judged "a
  stretch most haplotypes walk" among the rows' members alone. Fixed in
  jb2hubs cecedfb4, which judges it against the placed haplotypes too and,
  where every called haplotype is then set apart, leads the sentence with
  their reasons; `cases.mjs` holds it (red on the page before, with
  reading-compared and reading-apart)

Where the sweep's truth was behind the page, each read per haplotype on the
11:36 run's red windows (`ada:~/work/agent-pagetruth/`) and now held by
`hubsTruth.mjs`, with a case in `cases.mjs` and a plant in `hubs-plant.sh`
where one is named:

- **No call.** A place a haplotype passes twice has no call
  (`passedTwice`); chr16:14932805-14952805's 64 haplotypes walk the whole
  window twice (plant `twicecalled`)
- **Left out.** A haplotype with no change is left out for a stretch most
  placed haplotypes walk, read whole or not; chr19:24350296-24450296's six
  stop 1.3 kb short of the window's end, as all 14 read whole do (plant
  `leftoutrows`)
- **Set apart for no call.** A haplotype whose only changes lie where it has
  no call may be counted as having no call at part of the window; chr1:108.38,
  chr10:41.70, chr4:184.81 and chr14:106.55 Mb (plant `insidepartly`)
- **Second reads.** `hubs.mjs` makes the second reads the page states, one
  per edge over the runs the window's read stops short of, in place of one
  read 1 kb past every crossing run: that read failed where the page's
  succeeded (chr9:40.27 Mb) and held runs whole that the page's does not
  (chr17:26.59, chr22:18.71, chr18:15.56, chr10:41.58 Mb)
- **Tandem copies.** "Changes run past {range}" is true where a tandem
  copy's copied stretch crosses the asked edge (chr12:405319,
  chr4:189705349, chr5:97679271)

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

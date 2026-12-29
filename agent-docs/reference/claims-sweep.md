---
name: claims-sweep
description: What the claims sweep is (every sentence and mark the fold and graph readers show, each held to a condition in the data over a seeded genome-wide window sweep), how its gate and scheduled run work, what it found from 27 November to 13 December 2026, and the 13 December decision not to build a separate truth of jb2hubs' rows against the raw VCF. Open work is in ../todo/claims-sweep.md.
---

# The claims sweep, as of 15 December 2026

## Why it exists

On 26 November, after the truth review of the fold from runs, the owner
asked what hope there was for correctness when readers kept printing false
labels. Nearly every false label found that week sat at a boundary of what
the reader read: the window's edge ("walk starts inside the window" for 388
of 464 haplotypes at HLA class II), the read's own cap (`lead:`/`tail:`
stubs, "sequence off the reference ... 1 kb"), a contig's end, placeholders
and abridged pieces. Inside the window the drawings agreed with the VCF (774
of 776 HLA carriers, 306 of 306 at the probe window). The plan agreed then:

- An inventory of every sentence template and mark kind graph-fold and
  bandage-core produce, each with the condition in the walk data or the VCF
  that makes it true and the hosts that show it
- One rule for boundaries: a claim that depends on data the reader did not
  read says nothing (graph-walks' `edge` end kind is the first case)
- A checker per claim over a randomized genome-wide sample of windows, each
  failing on a planted break
- Any claim without a provable condition, and any dead text, removed rather
  than reworded

The plan and its 67-row inventory are in
`~/src/walks8-evidence/sessions-20261127/claims-plan/` (`plan.md`,
`inventory.jsonl`); the Fable review's probes on ada in
`agents/claims-review/`.

## What it is and how it runs

- Code: `docs/walks-container/checks/claims-sweep/`, reading the published
  stack. 480 seeded windows, each read three ways (contained runs, the
  website's cut fold, the plugin's cut-fold fallback) by the hosts' own options
  (`reads.mjs`), the plugin's folds with the list of moved copies and the
  reference's runs of N, as it hands them
- Zoom invariance: each window is read again at half, double and shifted a
  quarter each way (`zoom.mjs`)
- jb2hubs: `hubs.mjs` adds the page's rows and graph; the forms route
  renders the page's own components for every read (`hubsPage.mjs`), lists
  each string in `templates.tsv`, and `hubsTruth.mjs` holds each row's
  members and words to the walk file's departures without the page's code;
  a list holding an inversion is a row like any other, named by the stretch
  it turns ("2.2 kb inversion"). Its rows state no count or share of haplotypes, and
  it has no headline or reading sentence and no allele carriers. The `removed` check
  fails on any, the old "This region is too complex for this page to summarize." and
  a note pointing to Multiway synteny among them. The page withholds its rows
  exactly where its read meets its rule (`complexOf`). The rule's share is of the
  haplotypes aligned in the window in no row the page would show, counted from the
  sweep's own lists (`inRows`): no call, not read whole, left out of the reference
  row (for a stretch most walk and it does not, or, from jb2hubs 9bdc6d13, for a
  change of 1 kb or more wholly in the 1 kb the graph is cut past an edge), a list
  under minCarriers and a list past those drawn each leave one out; with no row
  besides the reference's, only no call and not read whole do. A page with no row
  that enough haplotypes share has its strip in their place (`strip-shown`; "A page
  without rows" below), and one whose rows are withheld says "Changes here are not
  listed.", but for LPA and GSTM1. A page without rows names none, has no Multiway
  synteny link (`complex-link`), and draws the graph with its key exactly where the
  fold, made by the sweep from the page's cut, is drawable alone (not refused, 25
  nodes or fewer, offering a haplotype a choice, and drawing nine tenths of the
  haplotypes aligned), with no row lit, only haplotypes read whole, opening on the
  first of them by name. It asks for no graph where no haplotype read whole makes a
  change of 1 kb or more. Beside rows the graph is drawn wherever its fold is not
  refused (the page's worker refuses over 100 nodes), so KIR's 43-node fold is drawn
  beside its nine rows; `graph-refused` fails where the page withholds it there, and
  where the fold is refused, or the window has no launch into JBrowse and so no
  graph (DEFB), the rows stand, lighting nothing, and "The graph is not drawn here."
  takes the graph's place (`nolaunchnote`). Rows do not wait for the drawing: beside
  a drawing that failed unrefused (a timeout, a lost fetch) they are held as any
  rows (`rows-shown` fails where they are withheld), the graph's own rule is
  unjudged, and `graph-unlit` fails on a row button or the light-it hint wherever no
  graph is drawn, and on the hint where each row has no call and no change
  (`hintalways`). The graph's error for a failure other than a timeout is "The graph
  failed to draw."; the old "The graph could not be cut here." fails `removed`. A
  sweep fails on a page template seen with a number nothing holds. Row names are
  read as a small grammar (c31e27c)
- `expected-red.tsv` lists known red claims, `expected-lost.tsv` reads that
  may be lost
- `gate.sh` is the few-minute subset over `gate-windows.jsonl`, running once more a
  plant whose drawing lost its fetch of the walk file; `gate.sh --hubs` runs from
  jb2hubs' `presync`. With `--only <regex>` it sweeps the human windows whose line
  the regex matches, and runs the plants on them and those whose names it matches:
  `--only 'as typed|^strip'` is every window of a typed gene and every plant of the
  strip. The reader's and bandage-core's `preversion` run `scripts/claims-gate.sh`,
  which packs the package and gates the tarball on the plain routes and on jb2hubs
  main's page (graph-walks 72f6202, bandage-core f66aaed6); `--fold <tgz>` puts a
  packed graph-fold under core and the stack alike
- `scheduled.sh` with `claims-sweep.service`/`.timer` is the full run, on ada
  in `~/work/claims-gate/scheduled/`
- Older results: `inventory-26.tsv` (core 26's strings),
  `results-20261206.tsv`, `results-20261207.tsv`,
  `results-20261207-forms.tsv`

## What "truth" means for the graph's hovers

A hover of the plugin or panbandage opens with the label of each branch that its
node or link is drawn for: "skips 94.2 kb, 373 of 452 spanning haplotypes; 316 of
them may have it near by". `labels.mjs` holds every one on a skip or on added
sequence, and no line of a hover may say "deletion", "insertion" or "in place of":
a haplotype can have elsewhere what its walk skips, so only an outside source can
call it lost.

- The hover names a place, and some haplotype's walk has to leave the reference
  and come back on it at just those two bases. The steps come from the rows of the
  walk file (`getRunsForRange`), read without a budget and with nothing asked of
  the fold
- The size is the bp between the two, or the least and most that these haplotypes
  have of their own. The count is of the haplotypes with such a step, less than the
  fold's threshold of their own for a skip alone, as much or more for one that
  adds. A node's hover may name none beside them
- "of 452 spanning" counts those with reference on both sides on one stretch of a
  contig
- "316 of them" counts those of the haplotypes that skip it whom the hosted list
  names on a line whose stretch holds the skip. A skip that adds sequence has no
  such remark, since what it adds can be the copy

It reads each gate window of all five species (`walk-files.tsv`) as the plugin
opens it, at half and double the width and a quarter to either side, and as
panbandage does, from 1 kb. Where the plugin can't fold a window's runs it reads
the cut, as the plugin does. An inversion's, a repeat's and a junction's label are
held by nothing here; `inversions.mjs` holds an inversion's in a figure. `gate.sh`
plants six cores, each red on its own check: an old word, a size, a count, a place,
the haplotypes spanning it, and the number on the list.

The sweep lists the same lines as templates, with a label's sizes read as `{bp}`,
its haplotypes as `{haplotypes}` and those on the list as `{some}`.

## What "truth" means for the page

`hubsTruth.mjs` holds the page to the walk file as `@gmod/gfa-tabix` decodes
it: the departures and covered stretches of the page's own
`getWholeFormsForRange` call, over the window that call answered (not the
page's `forms.widened`), at gfa-tabix's `autoFloor` for that width (not the
page's `floorBp`, which `pageFloor` holds to it). A decoding fault in
gfa-tabix, or a walk file that misstates a haplotype, passes both page and
check. Those departures are held to the raw VCF nightly through the page's
own read (`walks-against-vcf.md`, "The page's own read").

Which of them state a change is the check's own reading (`unknownMarked`,
since 25 December), whatever `gap` the reader gives. A row may say that a
haplotype skips, adds or replaces sequence only where one unbroken stretch of
its assembly shows it, so a departure is no call where:

- its record has `missingBp`: a run of N in the assembly, or contig the graph
  left out. The check reads the records off the file's own rows
- it leaves out a run of 10 N or more in the reference, by
  `reference-gaps.tsv`. Those rows come from the references' 2bit files, and
  agree with the lists the page's own came from but where HPRC's GRCh38 is
  masked further

chr2:88.80-88.82 Mb and chr2:97.43-97.50 Mb hold the page to the two, with a
plant for each (`leftoutchange`, `referencegap`); `gapchange` and
`gapreference` are the assembly's own gaps.

A departure under 50 bp of the reference from where a walk stops at one of these
is no call too, and so is the next as near to it (`besidegap`): the graph has 1
bp of fly's GUM_HiFi between 457 kb it lacks and a jump of 4.6 kb at
chr2L:2.22 Mb, which are in those.

Nor is there a call where the graph moved a copy. Of two near-identical copies
it took the other for the missing one, or it has the stretch turned round and
further on: 342 haplotypes have both HBG1 and HBG2, and read "skips 4.9 kb,
adds 4.9 kb" (`movedcopy`). Which haplotypes these are, the dataset's hosted
list says (`movedCopiesUrl`), and `moved-copies.tsv` where a dataset has none.

The hosted list (`moved.mjs`, on the page's bytes and with none of its code):

- A haplotype that a line names has no call where it skips reference inside the
  line's `stretch`, nor where 50 bp or more of its own stands inside one of the
  line's `copies`. One that no line names keeps its loss. `listnameout` and
  `listnamein` have the page forget a name and make one up
- A list for another graph or reference, with a name the walk file lacks or with
  a broken line is refused whole, and so is one cut short. The page then has to
  say that it could not read the window. A row it shows all the same is red
  (`list-unread`), and the gate doesn't pass without a list it can read
  (`nolist`)
- A haplotype that a line names must not be said to lack what the line says it
  has. Where the stretch is a base too narrow for its skip, page and check would
  both say so (`list-holds`). Two things are no fault: another loss that reaches
  into a wide stretch, as at SMN, and a skip in one pass of a walk that passes the
  place twice, as at amylase, which the reader doesn't show
- **It can't see a haplotype that the list itself has wrong**, since page and
  check read the same list. jb2hubs' `known-places.tsv` and
  `scripts/check-deletions/known-variants.tsv` hold known places to exact counts

By `moved-copies.tsv` a haplotype has to have both the skip of a stretch and the
copy beside it (`movedPieces`). Whose copy moved is read at the stretch with its
own length on either side, since a window can end between the two: 14 of fly's 28
haplotypes would read "skips 8.6 kb" at chr3R:2,643,183-2,673,798, with the 8.6 kb
just past it (`movedpastedge`). Every other change near a stretch stands.

Human has no rows in that file. A human page that lost the address of its hosted
list would go by the 16 stretches built into the site, and is red at them:
`gate-windows.jsonl` has a window on each, three wide ones that hold one and three
at an edge or half of one.

A row is grey over every stretch that its haplotypes have no call over, and over
nothing else, since 27 December. `writtenLists` finds these apart from the page, for
each haplotype, in the walk file, the list and the runs of N:

- each stretch of the window, of the floor or more, that its walk doesn't cover or
  that lies across a no call, and a no call with the floor or more of its own,
  though the window holds less of it
- at each place that others change and it has no call over, what keeps it from one,
  of any size: a gap of the walk file's that touches the place, a stretch there that
  its walk doesn't cover, the point where two of its contigs meet, and all of the
  place that it walks twice. What only the list of moved copies takes for no change
  counts from the floor on: it can be one base that differs inside a listed stretch

`row-uncalled` holds the grey to them base by base, as the map draws it. It is red
where some is missing, over a stretch that nobody changes (`greygone`) or in a place
that others change (`placebare`, `seamcalled`, `twicebare`), and where more than the
floor of a block, or all of one, lies over what its haplotypes have a call at
(`greyread`, `twicepast`, `listedbase`). At KIR others' changes overlap into one place
of 112 kb: 37 haplotypes have no call over 15 kb of it, and are read over the other 98
(`wholeplace`). No row lists a change that such a stretch overlaps, so `row-told` wants
each change of a haplotype's own in its row's words and among its marks, or grey from
end to end (`changebare`).

A stretch makes a row by itself, so a haplotype with no change but with one is not in
the first row, "No change of 50 bp or more" (`unknownalike`): at
chr11:1,937,667-1,941,867 all 462 have 22 kb that the graph has them skip 24 kb
before, and 68 have no change beside it.
The first row is drawn if anyone is in it, by the check's own count, and only then:
`first-row` is red on one with nobody in it (`emptyfirst`, at that window, where all
462 have a change or a stretch without a call) and on one left out (`firstgone`).
Ten of the gate's human windows have nobody for it.
Such a row says where, "unknown at 103.62, 103.68 and 103.72 Mb", each place held
(`wrongplace`), to the bp with both ends (`nocallend`). Stretches that start or end
further apart than the floor are rows of their own (`nocallspots`). A name's places
have the ruler's figures, one more where these leave another row alike, and go to the
bp where that does too: `row-finer` is red on a name finer than it takes (`tobase`,
`finealways`).

What is read off the walks says "skips" and "adds". The `removed` check fails on a
deletion or an insertion in any string but an allele's card, whose words are its
entry's, and the names of alleles and what the page says of a locus, which cite a
paper (`oldname`, `oldkey`). It fails on "no call" and "with a call" anywhere, words
of variant calling: what isn't known of a haplotype is "unknown" (`oldnocall`). Each
line of the key says what the marks beside it are, and each mark drawn has its line
(`row-key`, `keyswap`).

The page says that haplotypes' changes run past the window asked for only where a
change crosses its edge (`region-widened`). The reader also reads on over a stretch
without a call, as at chrX:104,010,001-104,050,000 (`pastnocall`).

A window over AMY1 opens no lanes read off the walks, beside rows or not, nor does
one over any locus that the page says it of (`walkLanesWrong`): the walks pair the
wrong gene copies there, so such lanes join one gene to another (`laneswrong`).
Elsewhere the page opens a lane of one haplotype of each row, in its fold "One
haplotype of each row" and behind its Multiway synteny link. `hubsPage.mjs` reads
which off the address that the fold frames and off the link's own, and `lanes-edge`
is red on one of a haplotype with no call up to the window's first or last base
(`edgelane`): at NPHP1 such a lane ended after 15 of 130 kb, and at DEFB it was the
haplotype's other copy, 4 Mb away. Each other row has its lane, up to ten
(`lanes-rows`, `lanegone`), one whose grey alone is drawn up to the edge too
(`edgeshared`): at KIR, chr19:54,754,089-54,868,515, 14 haplotypes unknown at one
base were drawn unknown from the edge 417 bp before it, and had no lane.
Each lane's heading is its row's name, how many haplotypes the walk file has in
that row, and the one drawn, "−α3.7 · 29 haplotypes · HG00642#2" (`row-lane`,
`lanecount`). No row says how many it holds. The lanes draw in a
frame of their own, which the gate doesn't run, so it reads the headings off the
frame's address and lists them as `[frame lane]`.

### A page without rows

Most genes that a reader types have no change that five haplotypes share, so their
page lists no rows. It has a strip there, "Haplotypes that differ from GRCh38", with
a height at each base and the names of well-known alleles. The gate counts it again
from each haplotype's path:

- `walkPaths.mjs` reads the tiles and departure rows of the walk file as
  `docs/walks-format.md` states them, with none of gfa-tabix. `stripTruth.mjs` finds
  each path's changes from its steps, and holds the page's strip to a rule written
  from the strip's own words, with none of the page's code
- What isn't known of a haplotype is the gate's own reading, as for the rows: gaps
  in the assembly and the reference, contig the graph lacks, and the hosted list of
  moved copies
- A haplotype whose contig turns round or goes back within the tiles read is counted
  as gfa-tabix reads it, since a reader has to choose which way is the contig's own.
  The sweep prints how many. There is none at the eight genes below, and most are
  such at SMN and chr16:14.93 Mb

`strip-height` holds each of the strip's 800 px, colour by colour: the grey is as
tall as the most haplotypes that differ at one base of the pixel (`stripheight`),
the coloured kinds are those of the base where most have one, and those unknown hang
from the top: at GSTM1 84, by the list of moved copies (`stripunknown`). A stretch
replaced by about as long a one, as in LPA, may be the same sequence, so the strip
may say no more of it than "unknown" (`stripreplaced`). `strip-bases` holds the
key's "Each bar is the most changed of about 33 bases" to the window over the
strip's pixels (`stripbases`).

`strip-number` holds an allele's number to the haplotypes whose path has as many
bases there as the allele (`stripnumber`), a repeat's to the fewest and most copies
(`stripcopies`), and the scale's to all that are counted (`stripall`), with
"aligned here" where the walk file has more, as at NPHP1 (`stripaligned`). `strip-place`
wants each name's bar over its allele's bases (`stripplace`), and `strip-named` a
name for each allele that someone has (`stripunnamed`). The alleles and their places
come from `named-alleles.tsv`, whose sources are Ensembl and the Broad's repeat
catalog. An allele that jb2hubs adds is red until it has a line there. A path has no
bases, so the gate can't see a haplotype that has other bases there than the
allele's. jb2hubs' list was held to the assemblies when it was made.

`strip-key` wants a line of the key for each kind that is a pixel tall somewhere
(`stripkey`), and `strip-card` a card for each allele named (`stripcard`).
`strip-shown` fails on a page with neither rows nor a strip (`stripgone`), with both
(`stripbeside`), and with a strip over an immunoglobulin locus (`stripcut`), where
the cells that HPRC sequenced had cut their own DNA. It fails on a strip where the
rows are withheld too (`stripwithheld`): with many haplotypes unknown, the paths of
the others can skip a gene that they have elsewhere, as those of 110 do at NTAN1. At
LPA (`PATHS_HELD`) and GSTM1 the paths were held to the assemblies, and there it
fails without one (`stripheld`). In the other cases, and where no haplotype is
aligned, the page says "Changes here are not listed."

`region-widened` wants the sentence that the map reads on wherever the page read past
the window asked for, beside rows or a strip, as at GH1 (`stripreadon`).

GSTM1's page has its strip and, without rows, the lanes of two haplotypes. Their
headings are held as beside rows, and their title to how many there are
(`striplanes`).

`gate-windows.jsonl` has APOE, HBB, MTHFR, HTT, BRCA1, GSTM1, LPA and ESR1 as a
reader types them, 10 kb on either side of the gene, NPHP1, GH1 and NTAN1, and ADAM6
and ZNF280B, in two immunoglobulin loci.

### Rows against the raw VCF: not built, on purpose (13 December)

A nightly holding jb2hubs' rows to the raw vg-deconstruct VCF, sharing no
code with the page, was weighed on 13 December and not built: the departures
the rows are made from are held to the VCF nightly, the sweep holds the rows
to those departures, and such a check restates the page's join and names in
a second language. The hand-run method below stays the spot check for a
window in doubt. The status word for the page's checks is
decoder-consistent.

### Spot checks of rows against the VCF

- 9 December, chr1:146,949,995-146,999,994
  (`~/src/walks8-evidence/vcf-truth-20261209/`, python and numpy;
  `ada:~/work/vcf-truth/` holds the slice of
  `/mnt/sdb/cdiesh/vcfcheck/vcf/hprc-v2.1-mc-grch38.raw.vcf.gz`): 57 for
  "5.63 kb replaced by 13.5 kb, 2.61 kb replaced by 2.61 kb" as the page
  gives, if GRCh38 node 6785691 is 1-4 bp. Left unresolved: "Each change
  gains or loses under 1 kb" is 46 on the page and 47 in the VCF; the page's
  4 "not read whole here" have no VCF site crossing a window edge (the VCF
  calls 457 where the page places 453)
- 9 December, the 12 featured loci, chr7:73.08 Mb and chr2:242.0 Mb
  (`vcfrows.py`, `compare.py`; `ada:~/work/vcf-truth/featured/refined/compare.txt`):
  74 rows, 56 supported exactly by named members, 8 off by a few, 6
  contradicted, 4 undecided; every allele card count matches (GSTM1's
  deletion 306 against 305). All 6 contradicted and 2 of the off-by-a-few
  were at chr7 and chr2, where the window lies inside one top-level site and
  the method could not see a change inside the window; the other 6 off by a
  few are each one haplotype (`../todo/jb2hubs-walks-twice-rows.md`). The 4
  undecided rows (C4 "23 bp replaced by 26 kb", PGA "11 bp replaced by 19
  kb", two chr1 rows) need node lengths the VCF lacks; `vg chunk` from
  `hprc-v2.1-mc-grch38.gbz` gives the S lines
- 13 December, chr7:73.08 Mb and chr2:242.0 Mb again, jb2hubs main 8569f711
  and @gmod/gfa-tabix 14.1.0 (`~/src/walks8-evidence/vcf-truth-20261213/`,
  `ada:~/work/audit-1213/nested/`; node lengths from
  `ada:~/work/paf-vs-minimap2/nodes/node_lengths.tsv.gz`; `atwin.py`,
  `judge.py`, `dump.ts`): no member of any row false at either window. The
  traversals' departures of 50 bp or more equal the reader's for all 406
  called haplotypes at chr7 and 461 at chr2. Nested records (LV > 0) cannot
  size these changes. At chr2 320 placed haplotypes sit in 243 rows of under
  5 members, none shown as a row of its own
- Planted genotype changes and haplotype swaps turned named members false in
  each run

## Findings, 27 November to 7 December

- 27 November, failures classified (`~/src/walks8-evidence/sessions-20261127/claims-classify/reply.md`):
  clustering redrew sites at a leader's breakpoints with 5% slack; "n of m"
  counted every haplotype with a piece in the read; "N folded away" grew
  with the read's context; website shares had a read-wide denominator;
  lane-width keys and hover depth counted walk records as walks
- 27 November, clustering ruled (probes on ada in `agents/fold-steer/`):
  cluster only sites with identical breakpoints, merging inserted lengths
  within the threshold; exact depth (a haplotype counts on a node it walks at
  least 1 bp of)
- Shipped by 6 December: hover event lines out (plugin bf918fba, bandage-core
  72f47c2), identical-breakpoint clustering (graph-fold 16bd317, 5eb5840),
  "folded away" reworded (bandage-core 72f47c2, fded165), haplotype counts
  for depth and width keys and scoped edge nodes (bandage-core 72f47c2);
  "{bp} not read across the region" gone (graph-walks 5785170)
- Shares on a folded hollow cut are true: the reader hollows only runs off
  the reference, so 209 of 209 such shares match the walk rows
- 7 December: the plugin's and panbandage's text holds; their fold states its
  threshold in one key line from bandage-core 30.3.0. jb2hubs' rows carried
  four false claims, fixed on jb2hubs main a7e75e21 and 7eb787fd

## The first full sweep, 13 December

Stack @gmod/gfa-tabix 14.1.0, bandage-core 30.2.0, jb2hubs 6355cfd2cf5e,
gfa-to-tabix 6b2b9e8; triage in `ada:~/work/audit-1213/sweeptriage/` and
per-haplotype reads in `ada:~/work/agent-pagetruth/`. All 66 failing site
claims were on `forms|page`.

- One page fault, "N of the M haplotypes the graph calls here have no
  change" over haplotypes with no call over most of the window: fixed in
  jb2hubs cecedfb4, held by `cases.mjs`
- Five page rules the truth read otherwise, now held by `hubsTruth.mjs` with
  cases and plants (88eb731): twice-passed places have no call (plant
  `twicecalled`), left out for a stretch most placed haplotypes walk (plant
  `leftoutrows`), set apart for no call (plant `insidepartly`), second reads
  one per edge as the page states them, and tandem copies running past an
  edge
- All 207 unlisted strings land on listed rows of `templates.tsv` (c31e27c)

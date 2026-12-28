# Developing

## Checks: CI on every push, and the checks run by hand

CI runs these on every push:

- `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` and
  `cargo test --release`
- `scripts/figures.py target/release/gfa-to-tabix --check`: the figures in
  [figures/](figures/) are drawn from the tool's output on the GFAs beside
  them, and the check fails when a figure differs. Run it without `--check`
  to redraw them. It also fails when
  [Walk files in brief](walks-format-in-brief.md) or
  [Walk files by example](walks-format-by-example.md) quotes a line that
  the tool does not write for
  [walks-example.gfa](figures/walks-example.gfa), when the rows that open
  [Walk format 8](walks-format.md) are not that example's, or when the `tabix` query
  in [The node and link index](index-format.md) is not what the file returns
- `scripts/check-links.py`: every relative link and anchor in the Markdown
- `scripts/check-claims.py`: every normative sentence of
  [walks-format.md](walks-format.md), [walks-writer.md](walks-writer.md)
  and [walks-reading.md](walks-reading.md) has a claim ID with a check in
  [claims7.md](departures/claims7.md)
- `docs/comparison/scripts/tables.py --check`: the measured tables of
  [comparison-details.md](comparison-details.md) match the results in
  [comparison/results](comparison/results). Run it without `--check` to
  rewrite them
- `docs/comparison/scripts/check-versions.py`: the comparison was measured
  with the latest minor version of gfa-to-tabix, @gmod/gfa-tabix and gfaidx.
  `comparison/results/behind.tsv`, when present, lists the lags allowed
  while a re-measurement is owed, and a new release of a listed tool fails
  the check again. A push checks gfa-to-tabix's own version alone
  (`--offline`), and `versions.yml` checks all three every Monday
- `cargo check` on the Rust version `Cargo.toml` names as the oldest
- `scripts/check-walks.sh`: builds every walk fixture and runs the release
  checks on each file, after showing that those checks fail on broken files.
  On each file that states `revisited:i:0` it also writes the events file and
  recomputes it with `scripts/check-events.py`, after `scripts/broken-events.sh`
  shows that check fails on planted faults
- `scripts/gfa-tabix-rebuild.mjs`: @gmod/gfa-tabix cuts each
  reference sequence of every fixture's walk files whole and must give back
  every path, placement and departure that the GFA defines
- `scripts/parity-fixtures.sh`: the `contig` layout's rows against those of the
  JBrowse scripts it replaced, which name a row's assemblies where the index
  has bits (`scripts/index-rows.py` turns the bits into names)
- `scripts/parity-fold.sh`: `fold` against the fold bandage-core runs in the
  graph track, byte for byte but for which end a link is read from on two
  fixtures
- `scripts/check-output-changes.py`: what the last release writes for the
  fixtures against what this commit writes, a kind of file at a time, with a
  row in [output-changes.tsv](output-changes.tsv) for each kind that differs
  ([Releasing](#releasing)). `--history` holds the table to the releases
  themselves, and shows that each kind of wrong row fails

`scripts/index-to-rgfa.py` turns a contig-layout index back into its graph, with no
bases or paths, so a coarse tier can be folded again when its GFA is gone. The
hosted _E. coli_ tier was, on 2026-12-24.

`scripts/check-windows.sh <gfa-to-tabix binary> <gfa-tabix-js checkout>`
holds @gmod/gfa-tabix's cut over windows to `scripts/window-oracle.py`. It
isn't in CI, because a run takes over an hour.

- **The oracle** works out what a window must return from the rules of
  [Reading a window](walks-reading.md#reading-a-window), over tiles
  decoded by the spec-only reader `spec8.py`: the fragments, the
  departures and the steps of each, and the node table a viewer draws from,
  including which pass a node the reference passes more than once is
  placed at
- **The windows** are every window of each short sequence, and the tile
  edges, holes, record ends and random windows of longer ones, on the
  fixtures and on random graphs. The run then shows that each planted
  reader mistake makes some file fail
- **A hosted file:** `window-oracle.py --digest` checks its windows the
  same way
- **Bugs the window check has caught:** two releases of the reader failed
  the check on windows inside a `#hole`, which the reader now reads as the
  rules say (see C135 in
  [claims7.md](departures/claims7.md))

`scripts/check-tier.sh <tier.graph.bed.gz> <source graph> [--reference NAME]
[--whole chr7,chr8] [--out windows.jsonl]` cuts a coarse tier as the graph
track does, through @gmod/gfa-tabix 14.4.2 and bandage-core 40.0.1 from npm,
with the fold's pick of the largest site in each column.
It isn't in CI, because it reads the whole source graph.

- **The windows** are tiles of 2, 5 and 20 Mb on each reference sequence of
  2 Mb or more in the source graph, and whole cuts of the longest and the
  shortest of those and of each one `--whole` names. `--out` records each
  cut's kept nodes, its drawn pieces, the bytes of the rows the reader took
  and its time
- **It fails** when a cut draws an allele whose component meets the
  reference only before or only after the cut, a piece (nodes joined by the
  drawn links) holding no reference node inside the cut, or two abutting
  reference nodes without the link between them
- **Two more checks hold a tier to where it came from.** `scripts/check-tier-source.py`
  compares it with the graph it was folded from, and `scripts/check-tier-walks.py` with
  the walk file its track draws up close. When only the second fails, the tier and the
  walks come from different graphs, and either can be the wrong one. CI runs the planted
  faults of both
  (`scripts/check-tier-source-plants.py`, `scripts/check-tier-walks-plants.py`), and
  `scripts/build-hosted-graphs.sh` runs all three on every hosted tier
- **Two more hold the lists** in `scripts/coarse-tier-lists/`, and
  `scripts/build-hosted-graphs.sh` runs both on every tier with a list. CI runs the planted
  faults of both, too long and too short at either end
  (`scripts/check-list-sources-plants.py`, `scripts/check-list-ends-plants.py`). Neither shows
  that a change is real: read the carriers' own sequence for that before listing one
  - `scripts/check-list-sources.py` holds a line to its source, and an inversion's ends to one
    place in the two reversed copies of a repeat its last column names. CI runs it on every
    list. `--ucsc hg38` looks those copies up in UCSC's track, which is worth a run when a line
    changes
  - `scripts/check-list-ends.sh` holds each end to the walks. It fails an end on a stray match,
    a few bases the walks share with the reference past the place their alignment stops, and an
    inversion's end that isn't where at least half of its carriers turn
  - an end can pass one and fail the other. Human chrY's was drawn through the centromere, where
    no carrier aligns, and only the repeat's copies say that is wrong. chr8's stopped 229 kb
    short, and only the carriers do

## Known variants

`scripts/check-deletions/known-variants.tsv` lists variants we know, and
`scripts/check-deletions.sh --known` fails when a graph draws one wrong.

- **The true ones** have to be drawn from end to end, a loss as a skip: LCE3's 32.2 kb, 17q21.31's
  inversion. Each names a source other than our own graph where there is one. On human's page, which
  has a list of moved copies, a skip's label has to count as many haplotypes that are not on the
  list as the row gives
- **No label says deletion or insertion.** A haplotype can have elsewhere what its walk skips, and
  the graph doesn't say so
- **The false ones** were each drawn once and must not be again: a gap in an assembly read as a
  deletion of 3.6 Mb, a break in a contig as one of 90 Mb. Each was seen to fail on the file or
  the bandage-core that drew it
- **Each is read twice**, in the window its fault was seen in, and in the one the page reads for a
  view of that variant, which is about three times as wide
- **A false one still drawn** names what it waits for. The check fails when it is mended, until
  the row stops waiting, so no fix goes by unrecorded
- **Where it runs:** every six hours on the live site, from jb2hubs, which opens an issue; on each
  push of bandage-core, with that core; and in `scripts/build-hosted-graphs.sh`, on each file
  before it is hosted. CI here plants faults in it (`scripts/check-deletions-plants.py`)

Add a row for every variant found drawn wrong, before it is fixed. Without `--known` the check
also looks for false skips in windows no row names.

## Checks on events files

- `tests/events.rs` builds walk files whose events reach 1 kb and checks
  every row: the [example](events-format.md#example), an event over a
  hole, sizes against holes, a departure over missing bases, own bases on another reference sequence,
  a strand switch under 1 kb and at one position, a haplotype that takes
  an event twice either way round, a jump back, cover rows that skip
  stretches and span holes, rows of 100 kb or more in the `coarse` unit
  and the rest in the `fine` unit, routes in detail units, two walk files with
  one directory and different events, the same bytes on 1 and 8 threads,
  and the refusals
- [scripts/check-events.py](../scripts/check-events.py) recomputes every
  row of an events file from its walk file and compares the rows, their
  order, the header, the hash, the tables, the directory and the BGZF
  blocks. It shares no code with the writer
- [scripts/events-from-gfa.py](../scripts/events-from-gfa.py) computes the
  rows from a GFA alone, with no walk file, and
  [scripts/events-fuzz.sh](../scripts/events-fuzz.sh) compares them with
  the events files of random GFAs at four tile and abridging settings
- [scripts/broken-events.sh](../scripts/broken-events.sh) plants faults in
  an events file one at a time and fails unless `check-events.py` fails
  each, and checks that the writer and the checker refuse the walk files
  listed under [refusals](events-format.md#refusals-and-later-additions)
- `scripts/check-walks.sh`, which CI runs, runs the last two, and runs the
  writer, `check-events.py` and `check-lines.py` on every walk fixture it builds that states
  `revisited:i:0`

### The lines in them

- `src/simplify.rs` tests the rule of which changes are kept, a clause at a time.
  `tests/events.rs` checks the [example](events-format.md#example-of-the-lines), a line
  over a hole, one on two sequences and a file written with `--no-paths`
- [scripts/check-lines.py](../scripts/check-lines.py) works out every row of the `changes`
  and `lines` units from the walk file and compares the text. It shares no code with the
  writer. It reads every change of every line, a sequence at a time: chr22 in 463 haplotypes
  takes about two minutes of CPU. `--seqs` splits a large file
- [scripts/check-lines-plants.py](../scripts/check-lines-plants.py), which CI runs, plants
  faults in the two units one at a time and fails unless `check-lines.py` fails each under the
  name it should
- `scripts/events-fuzz.sh` runs `check-lines.py` on its random graphs, whose lines have to be
  the same at each tile and abridging setting, and on the same graphs with random gaps and
  with contigs whose lines take turns on two sequences
- [scripts/lines-folds.mjs](../scripts/lines-folds.mjs) folds a window of the walk file and
  of the lines with graph-fold and compares what is drawn
- [scripts/lines-folds-fuzz.mjs](../scripts/lines-folds-fuzz.mjs) does that on random graphs
  whose haplotypes jump back over and over, at 1 to 100 times the floor. **Run it after any
  change to the rule of what a line keeps.** `check-lines.py` holds a file to the rule, and
  three times the rule itself was wrong. A third of its contigs are in several lines, folded
  alone and joined
- Both are run by hand, with `node_modules` that has `@gmod/gfa-tabix` and
  `@jbrowse/graph-fold` 6.3.0 or later. `GRAPH_FOLD` names another graph-fold, such as a
  checkout's `src/index.ts`

## Releasing

Bumping `version` in `Cargo.toml` on main is the whole release
([release.yml](../.github/workflows/release.yml)).

**A release that changes what a kind of file says puts every hosted file of that
kind out of date until it is rebuilt.** jb2hubs' daily `pnpm check-hosted-files`
finds those files from [output-changes.tsv](output-changes.tsv), as it is on
main. When a commit changes the output:

1. Add a fixture to `tests/data` that shows the change, if none there does. The top
   of [check-output-changes.py](../scripts/check-output-changes.py) says how each
   file there is run
2. Add a row to the table: the kind, the version the change will be released as,
   the lowest version of each reader that shows it as meant, and one plain line on
   what changed. A reader still to be released is written as the version it will be.
   Where a release's files turn out wrong, `withdrawn:` before the change says that
   nothing may read them
3. After the release, rebuild the hosted files that `pnpm check-hosted-files` lists,
   with [build-hosted-graphs.sh](../scripts/build-hosted-graphs.sh) where it has the
   graph. A rebuild that gives the same bytes counts, once the file's row in jb2hubs'
   `hosted-files.tsv` names the new version

CI fails on a kind that differs from the last release with no row, on a row that no
fixture bears out, and on a row at a version that the commit can't be released as.
Files differ where their text does: another compressor alone puts none out of date.

## JBrowse's graph build scripts, and how gfa-to-tabix's output compares

The `contig` layout reproduces `build_rgfa_tabix.sh` and `build_pggb_tabix.sh`
from the
[JBrowse repository](https://github.com/GMOD/jbrowse-components/tree/c87a58557c2a74b6b770f34994350b69e842ace9/scripts),
where they ran `gfatools gfa2bed`, awk, Python, `sort`, `bgzip` and `tabix`.
JBrowse has since dropped them for this tool.

- The rows match those scripts' output byte for byte
- `scripts/parity.sh` runs both from a checkout of that commit and compares the
  rows and the answers htslib's `tabix` gives from each index
- `bubbles` began as `snarls_to_bubble_bed.py` of the same commit, which took any
  `<` step for an inversion
- `build` replaced `build_pangenome_graph.sh`, which read the graph four
  times. `build` parses it once for all but the walk file, whose writer reads
  the GFA itself, and writes the files concurrently, about three times faster on
  a chr22 SV rGFA

## Design decisions: the ADRs

- [ADR 0001](adr/0001-step-placement.md): where a walk file files a
  haplotype step
- [ADR 0002](adr/0002-two-index-files.md): nodes and links in two files
  (format 1)
- [ADR 0003](adr/0003-long-node-lookback.md): how far a walk reader reads
  back
- [ADR 0004](adr/0004-abridged-detours.md): moving a tile's costliest pieces
  into detail units
- [ADR 0005](adr/0005-giant-components.md): the tool files a giant component
  under its own coordinates (`--max-component`)
- [ADR 0006](adr/0006-walks-skip-rows.md): marking a haplotype that jumps
  over a window
- [ADR 0007](adr/0007-node-link-format-2.md): node and link format 2, one file
  with each node's assemblies as bits
- [ADR 0008](adr/0008-index-keeps-its-placement.md): the index keeps its
  placement, and walk files take placement work
- [ADR 0009](adr/0009-departure-records.md): one record per departure, and
  walk rows that name the copy (walk format 6)
- [ADR 0010](adr/0010-walks-unit-table.md): gzip units with a unit table, not
  a Tabix file (walk format 7)
- [ADR 0011](adr/0011-format-7-is-frozen.md): walk format 7 is frozen
- [ADR 0012](adr/0012-abridged-blocks.md): walk format 8, an abridged piece's
  shape in a `blocks` row
- [ADR 0013](adr/0013-abridged-hapbp.md): the `abridged` row holds the
  piece's bp on its contig
- [ADR 0014](adr/0014-p-line-names.md): a P line's name is read from its
  right end
- [ADR 0015](adr/0015-walk-files-name-their-graph.md): a walk file names its
  graph and the lines it leaves out
- [ADR 0016](adr/0016-format-8-is-frozen.md): walk format 8 is frozen
- [ADR 0017](adr/0017-format-8-tags-numbers-lines-and-names.md): format 8's
  tags, numbers, lines and names
- [ADR 0018](adr/0018-a-length-line-in-the-directory.md): the directory
  holds each reference sequence's length on a `#length` line
- [ADR 0019](adr/0019-an-events-file-beside-the-walk-file.md): an
  events file beside the walk file holds its large events and its coverage
- [ADR 0020](adr/0020-giant-components-are-not-cut.md): giant components
  are not cut, and the index does not file by community
- [ADR 0021](adr/0021-format-8-keeps-its-tiles-row-order-and-rows.md): walk
  format 8 keeps its fixed tiles, its walk-row order and a row per piece
- [ADR 0022](adr/0022-a-coarse-tier-holds-listed-changes.md): a coarse tier
  can hold listed large changes its graph has no link for
- [ADR 0023](adr/0023-a-departure-counts-its-n.md): a departure says how many of
  its missing bases are N
- [ADR 0026](adr/0026-a-coarse-walk-file.md): a coarse walk file beside the walk
  file, superseded before any release by 0027
- [ADR 0027](adr/0027-lines-in-the-events-file.md): an events file holds each line of
  the walk file without its changes under 1 kb, for folds alone

## Records: agent-docs and the issues log

- `agent-docs/`: work to do and parked proposals, one a file, such as
  pggb's collapsed repeats
- [Issues log](issues-log.md): every bug and review finding on the walks
  stack, and what now guards it

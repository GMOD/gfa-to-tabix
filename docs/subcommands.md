# Subcommands

What each subcommand writes:

| Subcommand              | Writes                                                           |
| ----------------------- | ---------------------------------------------------------------- |
| [build](#build-every-file-a-jbrowse-graph-track-reads) | the index, walk file, coarse tier, bubbles, manifest and JBrowse config |
| [bubbles](#bubbles-a-plain-gfas-bubble-file-from-a-snarl-vcf) | a plain GFA's bubbles, from a snarl VCF |
| [fold](#fold-the-coarse-tier-with-small-variants-folded-into-the-reference) | the coarse tier: the graph with small variants folded |
| [paths](#paths-one-row-per-bubble-and-sample-from-minigraph-calls) | one row per bubble and sample, from `minigraph --call` |
| [from-gaf](#from-gaf-a-gfa-with-w-lines-from-each-assemblys-gaf) | a minigraph graph's haplotype walks, from each assembly's GAF |
| [gaps](#gaps-the-gaps-in-the-assemblies-listed-from-their-graph) | the runs of N in a graph's paths, the list `--gaps` reads |
| [events](#events-a-walk-files-large-events-and-coverage) | a walk file's events file, from the walk file alone |

<a id="build"></a>

## `build`: every file a JBrowse graph track reads

`gfa-to-tabix build` writes everything a JBrowse graph track reads:

```bash
gfa-to-tabix build hprc-v2.1-mc-grch38.sv.gfa.gz -o hprc --assembly hg38
gfa-to-tabix build ecoli.gfa.gz --reference K12 --snarls ecoli.snarls.vcf -o ecoli
```

| File                               | Holds                                              |
| ---------------------------------- | -------------------------------------------------- |
| `hprc.graph.bed.gz`                | the fine index, anchored layout                    |
| `hprc.contig.graph.bed.gz`         | the contig layout                                  |
| `ecoli.K12.walks.gz`               | a plain GFA's [walk file](walks-format-in-brief.md) |
| `hprc.fold10000.graph.bed.gz`      | the coarse tier ([fold](#fold-the-coarse-tier-with-small-variants-folded-into-the-reference)) |
| `hprc.bubbles.bed.gz`              | the bubbles ([bubbles](#bubbles-a-plain-gfas-bubble-file-from-a-snarl-vcf)) |
| `hprc.graph.json`                  | the [manifest](#the-manifest-paths-of-the-files-build-wrote) |
| `hprc.config.json`                 | the tracks ([JBrowse config](#the-jbrowse-config-build-writes-and-a-graph-track-written-by-hand)) |

For a plain GFA, such as `ecoli` above, the fine index is in the contig layout,
and there is no `.contig` file. The graph track draws from the walk file up
close and from the coarse tier zoomed out:

| Graph | Up close | Coarse tier | Drawn past |
| --- | --- | --- | --- |
| rGFA | the fine index | folded under 10,000 bp, anchored layout | 1,000 bp per pixel |
| plain GFA whose reference passes no segment twice, as Minigraph-Cactus writes | the walk file | folded under 10,000 bp, anchored layout | 1,000 bp per pixel |
| plain GFA whose reference passes a segment twice, as pggb writes | the walk file | folded under 50 bp, contig layout | 5 bp per pixel |
| plain GFA with no walk file | the fine index | folded under 50 bp, contig layout | 5 bp per pixel |

The track folds small variants out of the walks it draws only where the
reference passes no segment twice, so elsewhere the tier has to take over
sooner.

`build` writes no walk file, and notes why, where

- the graph comes from stdin or a pipe, since the walk file takes several reads
  of it
- a segment's name is not an integer
- the reference paths are of more than one sample, or the sample has more than
  one haplotype in the graph
- the reference's sample name has a `/`, `\`, `?` or `%`, since the file is named
  for it
- every path is the reference's
- `--walks` refuses the graph for another reason

Each `.bed.gz` gets a `.tbi`, or a `.csi` when a row lies past the 512 Mb a
Tabix index holds. The config then sets
`"csi": true` on each track whose files have one.

- `--tier N` folds under N bp in place of the size above, and the track draws
  the tier past N / 10 bp per pixel
- **`--tier 1000` suits a small genome whose haplotypes differ a lot,** such as a
  bacterium's. In a Minigraph-Cactus graph of five _E. coli_ strains, a 1.3 Mb
  view draws from the walk file in 10 s, and from the tier `--tier 1000` writes
  in 3 s. The track then draws haplotypes only up to 100 bp per pixel
- The tier leaves out links that jump an assembly gap, as
  [`fold --drop-n-skips`](#fold) does, where the reference's segments state
  their sequence, and has each turn as one link, as `fold --straight-turns` does
- `--max-component N` applies to the fine index and the coarse tier, as for
  the index; default 10000
- `--assembly` sets the JBrowse assembly the tracks sit on. Default the
  graph's reference sample, else `reference`; the config maps it onto the
  sample with `assemblyNameToPanSN`
- `build` tells an rGFA from a plain GFA by the
  [same rules as the index](index-details.md#how-the-tool-tells-an-rgfa-from-a-plain-gfa),
  and with `--snarls` it treats the graph as a plain GFA
- `build` finds an rGFA's bubbles by running `gfatools` from PATH on the GFA
  text, alongside its own parse of the graph
- When `gfatools` is missing, exits non-zero or crashes, `build` notes why,
  with the exit status or signal and the end of its stderr, and writes the
  rest with no bubble file
- A plain GFA's bubbles come from `--snarls`, a `vg deconstruct -a` snarl VCF;
  without one there is no bubble file
- `zstd -dc graph.gfa.zst | gfa-to-tabix build - -o graph` reads other
  compression, with no walk file
- The walk file and the tier are what `--walks --refs` and
  `fold --drop-n-skips --straight-turns` write, byte for byte

<a id="the-manifest"></a>

### The manifest: paths of the files `build` wrote

The manifest, `<prefix>.graph.json`, lists each file relative to itself, or
`null` for one not written, so it works wherever the set is hosted:

```json
{
  "schema": 1,
  "reference": "GRCh38",
  "format": 2,
  "index": "hprc",
  "contig": "hprc.contig",
  "walks": null,
  "tier": { "prefix": "hprc.fold10000", "foldBelowBp": 10000, "format": 2, "csi": false },
  "bubbles": "hprc.bubbles.bed.gz"
}
```

- `reference`: the PanSN sample of the first reference segment (`GRCh38` from
  `GRCh38#0#chr1`), `null` when the backbone names have no sample
- `index`, `contig`, `tier.prefix`: prefixes of `.graph.bed.gz` files
- `tier.csi`: whether the tier's index is a `.csi`, which can differ from the fine
  index's
- `walks`: the walk file, whose directory is beside it with `.idx` added
- `format` is the format of `index` and `contig`, and `tier.format` is the
  format of the tier

<a id="the-jbrowse-config"></a>

### The JBrowse config `build` writes, and a graph track written by hand

`<prefix>.config.json` is ready to merge into a JBrowse config. It loads the
[graph genome viewer plugin](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer)
and holds a graph track and, with a bubble file, two bubble tracks. A graph
track written by hand lists the file and its index:

```json
{
  "type": "GraphTrack",
  "trackId": "hprc_graph",
  "name": "HPRC graph",
  "assemblyNames": ["hg38"],
  "adapter": {
    "type": "GfaTabixAdapter",
    "graphLocation": { "uri": "https://example.org/hprc.graph.bed.gz" },
    "graphIndex": {
      "location": { "uri": "https://example.org/hprc.graph.bed.gz.tbi" }
    },
    "assemblyNameToPanSN": { "hg38": "GRCh38" }
  }
}
```

- `assemblyNameToPanSN` maps the JBrowse assembly name to the sample name the
  graph uses, when the two differ
- When the files sit side by side under the names the tool gave them, the
  prefix alone is enough, as in the config `build` writes:

  ```json
  "adapter": {
    "type": "GfaTabixAdapter",
    "uri": "https://example.org/hprc",
    "format": 2,
    "assemblyNameToPanSN": { "hg38": "GRCh38" },
    "coarse": {
      "uri": "https://example.org/hprc.fold10000",
      "foldBelowBp": 10000,
      "format": 2
    }
  }
  ```

- `coarse` names the coarse tier
  ([fold](#fold-the-coarse-tier-with-small-variants-folded-into-the-reference))
- The adapter takes a walk file in `walksUri`, as a full address
  ([readers](walks-reading.md#readers-and-hosted-hprc-files)), or in
  `walksLocation`, which can be relative to the config, as `build` writes it:

  ```json
  "adapter": {
    "type": "GfaTabixAdapter",
    "walksLocation": { "uri": "ecoli.K12.walks.gz" },
    "coarse": {
      "uri": "ecoli.fold10000",
      "foldBelowBp": 10000,
      "format": 2
    }
  }
  ```
- A track with a walk file doesn't read the fine index. To color segments by how
  many assemblies have them, add a second track on the fine index's `uri`

<a id="bubbles"></a>

## `bubbles`: a plain GFA's bubble file, from a snarl VCF

`gfa-to-tabix bubbles --snarls <vcf> -o <prefix>` writes
`<prefix>.bubbles.bed.gz` and its index from a `vg deconstruct` snarl VCF
(`pggb -V` writes one too). `gfatools bubble` finds no bubbles in a plain GFA,
so for a plain GFA this command writes the file that `gfatools` writes for an
rGFA.

```bash
vg deconstruct -P K12 -a -O graph.gbz > graph.snarls.vcf
gfa-to-tabix bubbles --snarls graph.snarls.vcf -o graph
```

- `-a` makes `vg deconstruct` write the `LV` tag, and the command keeps the
  `LV=0` snarls, none of which overlap
- The reference's contig names in the VCF must match the segment files', so
  rename a PanSN path with `bcftools annotate --rename-chrs` first
- `--min-alleles N` skips a snarl with fewer than N traversals (default 2)
- `-O` makes `vg deconstruct` write the names the GFA has. Without it, vg numbers
  segments anew where their names are not integers or it cuts long ones.
  HPRC's pggb VCFs number a genome's segments, and its chromosomes' graphs each
  count from 1. Where a snarl on the graph's stretch of reference has a segment
  the graph lacks, or a step no link joins, `build` says so and leaves `ids`
  empty. The other columns come from the VCF alone
- Give it the VCF from before `vcfbub`, `vcfwave` and `bcftools norm -f`. vcfbub
  drops large snarls. vcfwave cuts a snarl into its small variants, which the
  command leaves out and counts. `norm -f` moves each allele it splits off, so
  the alleles of one snarl no longer show as one bubble

- An allele with a run of 10 N or more holds a gap in an assembly, so its length is not
  known. `shortest` and `longest` leave it out, and `unknown` counts it
- Where every other allele holds a gap, what lies between the bubble's ends is not known to
  vary as a whole. The bubbles inside it, one level further down in the VCF, are written in its
  place, by the same rule at each level. With none inside, as at an insertion of unknown
  length, the row stays and states the reference's length alone

The columns are `gfatools bubble`'s. A VCF starts an insertion or a deletion one
base early, and `start`, `shortest` and `longest` count that base:

| Col | Name | Type | Meaning |
|--:|---|---|---|
| 1 | `chrom` | string | reference sequence |
| 2 | `start` | int | start of the bubble, 0-based |
| 3 | `end` | int | end of the bubble |
| 4 | `segments` | int | segments in the bubble |
| 5 | `walks` | int | paths through the bubble |
| 6 | `inversion` | 0 or 1 | 1 where alleles read an inner segment both ways |
| 7 | `shortest` | int | bp of the shortest allele |
| 8 | `longest` | int | bp of the longest allele |
| 9 | `unknown` | int or `.` | alleles that hold a gap in an assembly; `.` for none |
| 10 to 11 | | `.` | not filled in |
| 12 | `ids` | string list | the two end segments, the first with its reference start (`544433@3943363`) |

<a id="fold"></a>

## `fold`: the coarse tier, with small variants folded into the reference

`gfa-to-tabix fold <graph> --below <bp> -o <prefix>` writes the index of the
graph with every variant under `bp` folded into the reference. A graph track
draws this coarse tier once the view is zoomed out past the fine index, so a
whole chromosome fits.

```bash
gfa-to-tabix fold hprc.sv.gfa.gz --below 10000 -o hprc.fold10000
```

- The fold keeps the backbone and every allele whose own length or the reference
  it replaces reaches `bp`. The reference between kept alleles becomes one
  segment
- From each of those alleles, both ways along it, it keeps a way back to the
  backbone that a haplotype could take: into each segment by one end and out by
  the other. Of several it takes the one that changes sequence the fewest times,
  then the shortest
- It also keeps small alleles that are large together: a route that leaves the
  backbone, runs through several of them and rejoins it, where the route's own
  length or the reference it replaces reaches `bp`. Of the routes between the
  same two places it keeps the largest
- A link that skips less than `bp` along one sequence goes where the tier joins
  its two ends in less than `bp` without it. Otherwise it stays, since the change
  it is part of would be cut in two
- `--layout anchored`, the default, suits a tier: a window then reads a large
  allele whose ends lie past it, which the contig layout files elsewhere. The
  exception is a graph whose reference passes many segments twice, as some
  pggb graphs do, where the anchored layout files a segment under megabases.
  `--max-component` should match the fine index's. `--reference` takes a plain
  GFA's reference, as for the index
- **A tier leaves out a few large changes,** most of which start or end inside
  another large allele. The walk file has them, so they show once the view is zoomed
  in to it
- **A track draws the walk file up close and the tier zoomed out,** so a change only
  one of them has comes or goes at the handover. `scripts/check-tier-walks.py` counts
  those a tier lacks, from the walk file's [events file](#events), and fails past 6%.
  In a minigraph graph those are mostly changes [`from-gaf`](#from-gaf) added. Hold them
  to another assembly before folding the tier from its GFA to get them: in four of the
  five species checked, such an assembly showed fewer of them than of the changes the
  rGFA's tier has
- `--drop-n-skips` leaves out what is a gap in an assembly, which a track would draw as a
  deletion. A gap is a run of 10 N or more along one sequence, in however many segments:
  - a link that jumps reference at least half of it gaps
  - a segment off the reference that holds some of one, with its links. It would fold into
    an allele that replaces all the reference across the gap
  - a link at a reference base in one, but for the reference's own. A haplotype whose N
    lies on the reference's jumps on from there

  It also leaves out an allele, or a route of several, that skips reference and has less
  sequence of its own than that reference, where what it lacks is not known:
  - at least half of the reference it skips is gaps. Otherwise it is as large as the known
    bases it skips, and N adds nothing
  - it runs through a link that the graph's paths take only with a gap in their own
    sequence, between two steps on the reference. Leaving the gap out would join its two
    sides through what another path has there. A graph without paths can't show this. One
    whose paths step between segments with no link is refused, as paths that lack some of
    their steps don't say which links they take

  Alleles that stay can still be joined into such a way. It loses a link that none of them
  needs to come back to the reference by, or else the one that the fewest bp of them need.
  What needed it comes back another way, and an allele with no other goes, since it would
  hang by one end

  N is found in the segments' sequence, so a GFA whose reference segments are `*` is
  refused
- `--straight-turns` keeps the turns of inversions, each as one link, and no other. At each
  end of an inversion a haplotype goes over from reading the reference one way to reading it
  the other. That turn joins two ends of reference segments, or two starts:
  - two are an inversion's where a walk takes both and reads what lies between them, `bp` or
    more, backwards. An inverted copy of a stretch elsewhere is none. Where a contig ends before
    it turns back, another of its haplotype has to have the other turn, and the order of the
    four places says it, as it does without walks
    ([ADR 0025](adr/0025-a-tier-has-each-turn-as-one-link.md))
  - sequence on the way through a turn replaces no reference. Without the option it is kept as
    if it replaced all between the turn's two places, and a track draws an inversion of 1 Mb
    as 1 Mb lost to a 20 bp segment. With it, an allele that is shorter than what lies between
    and has no other way to the reference is left out
  - of turns whose places are both within `bp` of each other's one stays
- `--add <list>` adds large changes that haplotypes carry and the graph has no
  link for, such as an inversion whose ends lie in repeats. **Such a tier is no
  longer the graph alone:** a listed change is in the tier and absent from the
  fine index, so a track shows it zoomed out and not zoomed in
  - a line is `sequence start end skip|inversion`, tab-separated, 0-based and
    half-open, then anything: the hosted tiers' lists
    (`scripts/coarse-tier-lists/`) give the haplotypes and the source
  - a skip is one link, from the reference ending at `start` to that starting at
    `end`. An inversion is two, into the far end of the stretch and out of its
    near end. A reference segment holding an end is cut there, and the part from
    the cut on is named `<segment>.<position>`
  - a line the graph can't take is refused, by number: an end at a sequence's end
    or where no reference segment is, a change under `--below`, one the graph
    holds already, or one that ends within a tenth of `--below` of another
- `--drop-n-skips` and `--add` change the graph before the fold, so a tier is the fold of the
  graph and its list. `scripts/check-tier-source.py` holds a tier to that, with
  code of its own
- The graph track folds each cut it draws the same way, at ten of the linear
  view's pixels. A tier folded at N and handed over at N / 10 bp per pixel
  looks close to the fine cut just below the handover. The track's config
  sets that handover with
  `coarse: { uri: "hprc.fold10000", aboveBpPerPx: 1000 }`
- The tier and the graph track's fold differ where the way back from a big
  allele to the backbone runs through part of a small allele in one fold and
  not the other
- The fold is [bandage-core](https://github.com/GMOD/bandage-core)'s
  `foldVariants`, ported. `scripts/parity-fold.sh` compares the rows with
  `bandage-fold | gfa-to-tabix -` byte for byte, at five sizes and both
  layouts, and CI runs it against bandage-core 40.0.1. On two fixtures the two
  state a link from opposite ends, `a+ b+` for `b- a-`, so their links are
  compared read from one end
- The fold takes seconds on HPRC release 2.1's whole-genome SV rGFA, which
  `bandage-fold` cannot read because Node refuses that much text as one string

<a id="paths"></a>

## `paths`: one row per bubble and sample, from minigraph calls

`gfa-to-tabix paths -o <prefix> <ref.call.bed> [<sample.call.bed> ...]`

- **In:** the files `minigraph --call` writes, one per sample, with the
  reference's file first
- **Out:** `<prefix>.bed.gz` and its index, one row per bubble and sample. A
  multi-row feature display partitioned on `strain` draws a lane per haplotype,
  and each block is that haplotype's allele at that bubble

```bash
for fa in ref.fa s1.fa s2.fa; do
  minigraph -cxasm --call -t8 graph.rgfa.gz $fa > $(basename $fa .fa).call.bed
done
gfa-to-tabix paths -o graph.paths ref.call.bed s1.call.bed s2.call.bed
```

- A file's name without `.call.bed` is its sample. The command drops the
  PanSN prefix made from the reference's sample name (`ref#1#`) from the
  rows' contigs
- minigraph writes one line per bubble, in the same order for every sample; the
  command refuses files of different lengths
- A bare `.` in a call line is no alignment over the bubble (`nocall`), not a
  deletion of its span

Columns 1 to 9 are BED9's, and `itemRgb`, column 9, is the class colour, so the
track draws with no colour config:

| Col | Name | Meaning |
|--:|---|---|
| 4 | `name` | the length change for the block label (`+113,174`, `-3,217`, `ref`, `no call`) |
| 6 | `strand` | the orientation the contig aligned in; `-` over a run of bubbles is an inversion |
| 10 | `strain` | the sample, the row |
| 11 | `class` | `ref`, `ins`, `del`, `sub` or `nocall` |
| 12 | `delta` | `pathLen - refLen` |
| 13 | `pathLen` | bp of the sample's path through the bubble (-1 for no call) |
| 14 | `refLen` | the reference span the bubble covers, 0 at a pure-insertion site |
| 15 | `alleles` | distinct paths observed at the bubble across the samples; `gfatools bubble`'s own count saturates |
| 16 | `nonRef` | samples that leave the reference path at the bubble |
| 17 | `path` | the segment ids traversed (`>s2650>s1949`), `<` for reverse, the same ids the graph view draws |

- `alleles` and `nonRef` repeat down a bubble's rows, so one filter on either
  cuts the track to the sites worth looking at
- `*` in the `path` column is an empty path. At a pure-insertion bubble it is
  the reference allele, and elsewhere a deletion
- The command holds every row in memory, so hundreds of samples over a whole
  genome's bubbles need the memory for all of them

<a id="from-gaf"></a>

## `from-gaf`: a GFA with W lines, from each assembly's GAF

`gfa-to-tabix from-gaf <graph.rgfa.gz> <sample.gaf> [...] -o <out.gfa.gz>`

- **In:** a minigraph rGFA, which has no W or P lines, and each assembly
  mapped back onto it with `minigraph -cxasm --vc`. The contigs and the
  rGFA's `SN` names are PanSN, `sample#hap#seqid`, and a GAF written without
  `--vc` is refused, as is an rGFA whose segments are not named `s1`, `s2` as
  minigraph names them. The rGFA is read twice, so it must be a file and not a pipe
- **Out:** a base-level GFA that `--walks` reads: the rGFA's segments and
  links, `s123` renamed `123`, and a W line per stretch of each contig

```bash
for s in s1 s2; do
  minigraph -cxasm --vc -t8 graph.rgfa.gz $s.fa > $s.gaf
done
gfa-to-tabix from-gaf graph.rgfa.gz s1.gaf s2.gaf -o graph.walks.gfa.gz
gfa-to-tabix graph.walks.gfa.gz --walks --refs ref -o graph
```

- The reference's W lines are each sequence's rank-0 segments in `SO` order; a
  gap between them is an error
- Each primary alignment is one W line, from its first matched base to its last
- An indel of 50 bp or more, minigraph's own shortest variant, goes into the
  graph: an insertion as a new segment, a deletion as a link past it. The
  segments they start or end in are cut there, and so are those a W line starts
  or ends in
- Smaller indels stay out of the graph until they add up to 1 kb, and then
  some go in too, the largest first, so a node usually sits within 1 kb of where
  the alignment places it. Some also go in at a W line's end, so that it ends
  at most 49 bp before its alignment does, and never after it
- A small indel in the graph can be missing from a walk that has it, so read
  nothing into a difference of under 50 bp between two walks
- A cut segment's first part keeps its id. The other parts and the insertions
  are numbered on from the graph's highest, so the node and link index of the
  rGFA is not one of this GFA
- A new segment has a length and no bases (`*` and `LN:i:`), since a GAF has
  none, so `--walks --sequences` refuses this GFA. Walks that insert the same
  number of bp at one place share a segment, though their bases can differ
- Where a contig's alignments overlap, the longest keeps the stretch and the
  others are clipped to the rest, so a contig's W lines never overlap. Two that
  would touch are left a base apart: with nothing between them, what the
  reference has from one to the next would read as deleted
- An alignment is left out where it lies on another reference sequence than the
  nearest ones either side that are 10 times as long, or over 1 Mb from where
  the reference goes between them: 0.3% of the aligned bp of 47 rice assemblies,
  where a stretch that aligns nowhere in place is like a copy elsewhere. One at
  the end of a contig stays. The rule has no upper size and
  doesn't look at identity, so a large, well-aligned stretch can be left out
  too: 341 kb at 97.6% in one rice assembly. What it took of an overlapping alignment goes back
  to that one
- The order of the GAFs sets the order of the W lines and the numbers of the
  insertions, and nothing else
- The command counts on stderr the W lines, the segments it added and cut, the bp
  it clipped and left out, and the stops at runs of N
- **`--gaps gaps.bed` stops a walk at a gap in its assembly.** A gap is a run of N as
  long as the assembler chose to make it, so an indel that touches one measures
  nothing, and one that is all N reads as an insertion. The sequence near a gap is
  often misassembled too. Any assembly with scaffolds needs this option
  - a walk stops at a run of N that an indel of 50 bp or more lies within 1 kb of,
    and the contig's next W line starts past both, so an insertion there is gone
  - **give `--walks` the same list.** The two W lines are as far apart as the run is
    long, so without it a track reads a short run as known sequence and draws the
    reference across it as a deletion. A walk also ends at a run inside it where the
    segment it steps is N or states no bases, as those this command adds for an
    insertion do. A walk is within 1 kb of where its contig is, so that can be an
    insertion of under 50 bp near the run
  - a run with no such indel stays inside its walk, and so does an indel further
    from a run than 1 kb. In 18 mouse assemblies some of those are wrong too: indels
    are commoner than chance out to 5 kb
  - the names in the BED file are the GAFs' contig names, `sample#hap#seqid`. A
    haplotype it names no contig of is listed on stderr: it has no gap, or its name
    differs

  ```bash
  for s in s1 s2; do seqtk gap -l 10 $s.fa; done > gaps.bed
  gfa-to-tabix from-gaf graph.rgfa.gz s1.gaf s2.gaf --gaps gaps.bed -o graph.walks.gfa.gz
  gfa-to-tabix graph.walks.gfa.gz --walks --refs mm39 --gaps gaps.bed
  ```

<a id="gaps"></a>

## `gaps`: the gaps in the assemblies, listed from their graph

`gfa-to-tabix gaps <gfa> [-o <bed>]` writes the runs of 10 N or more in a GFA's
W and P lines, the list `--walks --gaps` reads. A run of N is a gap in an
assembly. Minigraph-Cactus and pggb keep it as sequence, and a track then draws
the reference across it as deleted.

```bash
gfa-to-tabix gaps dog.full.gfa.gz -o gaps.bed
gfa-to-tabix dog.gfa.gz --walks --refs canFam4 --gaps gaps.bed
```

- **Give it the unclipped graph.** `cactus-pangenome --gfa clip full` writes both. The
  clipped one, `dog.gfa.gz`, lacks the gaps in what was clipped
- `--walks` warns of a graph that has gaps and was given no list, and `build` lists
  its graph's own
- A minigraph graph has no paths. List each assembly's gaps with `seqtk gap -l 10`
  for [`from-gaf`](#from-gaf)

<a id="events"></a>

## `events`: a walk file's large events and coverage

`gfa-to-tabix events <walks.gz> [-o <prefix>]` writes `<prefix>.events.gz`
and its `.idx`, by default beside the walk file as
`<walks.gz>.events.gz` ([Events files](events-format.md)).

```bash
gfa-to-tabix events hprc-v2.1-mc-grch38.GRCh38.walks.gz
```

- It reads the walk file and its `.idx` alone, not the GFA
- It refuses a walk file that does not state `format:i:8` and
  `revisited:i:0`, and one with a path listed under no `#haplotype` line
- On ada, the hosted HPRC v2.1 MC GRCh38 walk file takes 15 s and 234 MB at
  24 threads, and gives 3.6 MB, of which chr1's `coarse` unit is 44 KB

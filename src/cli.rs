use clap::{Parser, Subcommand, value_parser};

use crate::bed::Layout;

const WALKS: &str = "Walks (a base-level GFA with integer node ids and W or P lines)";

// The most nodes an off-reference component may hold and still file under the
// reference interval it hangs from; None files every component there.
#[derive(Clone, Copy)]
pub struct ComponentLimit(pub Option<u64>);

fn component_limit(value: &str) -> Result<ComponentLimit, String> {
    if value == "none" {
        return Ok(ComponentLimit(None));
    }
    value
        .parse()
        .map(|n| ComponentLimit(Some(n)))
        .map_err(|_| format!("expected a node count or `none`, got `{value}`"))
}

/// Index a pangenome graph's GFA by genome coordinate: write its nodes and
/// links as a bgzip-compressed, Tabix-indexed BED file, which a JBrowse
/// graph track reads by region. https://github.com/GMOD/gfa-to-tabix
///
/// An rGFA (minigraph, or the minigraph stage of Minigraph-Cactus) gives every
/// node a coordinate in its SN/SO/SR tags. A plain GFA (pggb, odgi, vg,
/// base-level Minigraph-Cactus) gets coordinates from its P or W lines
/// instead: each node takes its position on the first path to reach it,
/// reference paths first, and reads forward there.
#[derive(Parser)]
#[command(
    name = "gfa-to-tabix",
    version,
    args_conflicts_with_subcommands = true,
    args_override_self = true,
    subcommand_negates_reqs = true
)]
pub struct Cli {
    #[command(subcommand)]
    pub command: Option<Command>,

    /// GFA file, gz accepted; - reads stdin
    #[arg(required = true)]
    pub gfa: Option<String>,

    /// For a plain GFA, the reference: a PanSN sample (GRCh38), an assembly
    /// (HG002#1) or a path name; a sample anchors on its first haplotype in
    /// byte order. A comma-separated list (chr1,chr2) makes each named
    /// assembly reference; it names one sample's paths at most. Needed when
    /// the paths name more than one assembly.
    /// Given with an rGFA, coordinates come from the paths, not the tags
    #[arg(long, conflicts_with = "walks")]
    pub reference: Option<String>,

    /// anchored (default) files every node under the reference interval its
    /// bubble hangs from, so one query returns the whole graph under a
    /// region. contig files every node under its coordinate, as 0.1.0 did
    #[arg(long, value_enum, conflicts_with = "walks")]
    pub layout: Option<Layout>,

    /// anchored: nodes off the reference that link to each other form a
    /// component. One of more than N nodes keeps its own coordinates, so a
    /// window under it reads only the links into it, which a graph track draws
    /// as stubs. `none` files every component under the reference;
    /// docs/index-details.md in the repository says when to change it
    #[arg(long, value_name = "N", default_value = "10000", value_parser = component_limit, conflicts_with = "walks")]
    pub max_component: ComponentLimit,

    /// Write PREFIX.graph.bed.gz and its .tbi; default the input name without
    /// .gfa[.gz]
    #[arg(short, long = "out", value_name = "PREFIX")]
    pub out: Option<String>,

    /// Instead write PREFIX.SAMPLE.walks.gz and its directory
    /// PREFIX.SAMPLE.walks.gz.idx for each SAMPLE in --refs, in walk format 8.
    /// Each file lists every path line with a node on SAMPLE in SAMPLE's
    /// coordinates. Reads the GFA twice, three times when a path line comes
    /// before an S line it uses
    #[arg(long, requires = "refs", help_heading = WALKS)]
    pub walks: bool,

    /// Comma-separated reference samples, e.g. GRCh38,CHM13
    #[arg(long, requires = "walks", help_heading = WALKS)]
    pub refs: Option<String>,

    /// Tile size on the reference (default 65536): each tile's rows are one
    /// unit, which a reader fetches whole
    #[arg(long, value_name = "BP", value_parser = value_parser!(u64).range(1..=WALK_OPTION_MAX), requires = "walks", help_heading = WALKS)]
    pub tile: Option<u64>,

    /// Add the bases of each reference and route row's nodes as SQ:Z:
    #[arg(long, requires = "walks", help_heading = WALKS)]
    pub sequences: bool,

    /// The runs of N in the assemblies, a BED file with the GFA's contig names, as
    /// `gaps` or `seqtk gap -l 10` writes. A line ends at one inside it, and a departure
    /// says how many of its missing bp are N, so a reader doesn't join a contig across a
    /// gap in its assembly
    #[arg(long, value_name = "BED", requires = "walks", help_heading = WALKS)]
    pub gaps: Option<String>,

    /// Keep a path's piece in its tile across a stretch elsewhere that
    /// returns to it with at most BP of reference nodes, all passed more than
    /// once, each moved to a pass in the tile within BP of where the path
    /// predicts it (default 311; 0 off)
    #[arg(long, value_name = "BP", value_parser = value_parser!(u64).range(..=WALK_OPTION_MAX), requires = "walks", help_heading = WALKS)]
    pub stay: Option<u64>,

    /// Move a tile's costliest paths to its detail rows until the rest cost
    /// at most N interior steps, a step along the reference counting as a
    /// quarter of one (default 1000000; 0 off)
    #[arg(long, value_name = "N", value_parser = value_parser!(u64).range(..=WALK_OPTION_MAX), requires = "walks", help_heading = WALKS)]
    pub abridge_steps: Option<u64>,

    /// ...and at most BYTES of rows, uncompressed (default 3000000; 0 off)
    #[arg(long, value_name = "BYTES", value_parser = value_parser!(u64).range(..=WALK_OPTION_MAX), requires = "walks", help_heading = WALKS)]
    pub abridge_bytes: Option<u64>,
}

// The most any --walks option takes, 2^40: a pyramid block of 512 tiles
// past any position the tool reads, below 10^19, stays below 2^64; four
// times the step budget does too; and the header states every value exactly
// for a reader holding numbers as doubles, below 2^53
pub const WALK_OPTION_MAX: u64 = 1 << 40;

const BUILD_ABOUT: &str =
    "Write everything a JBrowse graph track reads (gz accepted; - reads stdin, with
no walk file):
  PREFIX.graph.bed.gz                the fine index: anchored for an rGFA, contig for a plain GFA
  PREFIX.contig.graph.bed.gz         an rGFA's contig layout
  PREFIX.REFERENCE.walks.gz          a plain GFA's walk file, as --walks writes it
  PREFIX.foldBP.graph.bed.gz         the coarse tier, as `fold` writes it
  PREFIX.bubbles.bed.gz              `gfatools bubble` for an rGFA, --snarls for a plain GFA
  PREFIX.graph.json                  a manifest naming the files above
  PREFIX.config.json                 the JBrowse tracks, ready to merge into a config
Each .bed.gz gets a .tbi, or a .csi when a row lies past 512 Mb. The track draws
a plain GFA from its walk file up close; when the graph can have none, the build
notes why and the track draws from the fine index. An rGFA's bubbles need
gfatools on PATH; when it is missing, fails or crashes, the build notes why and
writes no bubble file.";

const BUBBLES_ABOUT: &str =
    "Write PREFIX.bubbles.bed.gz (+ .tbi) from a `vg deconstruct` snarl VCF (gz
accepted; `pggb -V` writes one too), in the layout `gfatools bubble` writes for
an rGFA. gfatools finds no bubbles on a plain GFA, and a snarl VCF has each
bubble's reference span and alleles. Keeps the top-level snarls, none of which
overlap.";

const PATHS_ABOUT: &str =
    "Write PREFIX.bed.gz (+ .tbi) from the files `minigraph -cxasm --call graph.rgfa
sample.fa` writes, one per sample and the reference's first: a row per bubble
and sample, with the sample's path, its length change against the reference and
how many samples have each allele. Each file's name, without .call.bed, is its
sample, and the reference's sample name gives the PanSN prefix the rows drop
from their contigs. Every file must have the same lines, which minigraph writes.";

const FOLD_ABOUT: &str =
    "Write PREFIX.graph.bed.gz (+ .tbi) for the graph with every variant under BP
folded into the reference: the coarse tier a graph track draws once zoomed out
past the fine index. It keeps the backbone, every allele whose own length or the
reference it replaces reaches BP, and from each of those, both ways along it, a
way back to the backbone that a haplotype could take. It keeps small alleles too
where one route through several of them reaches BP. A link that skips less than BP
along one sequence goes only where the tier joins its two ends in less than BP
without it. The graph track folds each cut it draws the same
way, at ten of the linear view's pixels, so a tier folded at BP and handed over
at BP / 10 bp per pixel draws close to what the fine cut drew just below the
handover. Not exactly: the way back from a big allele to the backbone can run
through part of a small allele in one fold and not the other.";

const FROM_GAF_ABOUT: &str =
    "Write OUT.gfa.gz, a base-level GFA that --walks reads, from a minigraph rGFA,
which has no W or P lines, and each assembly's alignments back onto it, as
`minigraph -cxasm --vc graph.rgfa sample.fa` writes them (gz accepted). Contigs
and the rGFA's SN names are sample#hap#seqid. OUT.gfa.gz holds the rGFA's
segments and links, s123 renamed 123, and W lines:
  the reference's: each SN's rank-0 segments in SO order; a gap is an error
  each contig's: one per primary alignment, from its first matched base to its
    last
An indel of 50 bp or more goes into the graph, an insertion as a new segment
with no bases, a deletion as a link, and the segments they start or end in are
cut. Smaller ones go in only where they would move a walk more than 1 kb from
its contig, or end it after its alignment or 50 bp or more before. Where a
contig's alignments overlap, the longest keeps the stretch, so a contig's W
lines never overlap. A short alignment far from the long ones either side of
it is left out. With --gaps, a contig also has a new W line after each run of N
it stops at.
Then: gfa-to-tabix OUT.gfa.gz --walks --refs REFERENCE";

const GAPS_ABOUT: &str =
    "Write the runs of 10 N or more in a GFA's W and P lines as BED, by the names
`--walks --gaps` takes. A run is a gap in an assembly, which Minigraph-Cactus and
pggb keep as sequence. A clipped graph lacks the runs in what was clipped, so for
Minigraph-Cactus give the unclipped graph, .full.gfa.gz.";

const COARSE_ABOUT: &str = "\
Write a walk file's coarse file, PREFIX.coarse.gz and its .idx (docs/coarse-walks-format.md), from
the walk file alone: each haplotype's walk without the changes under --below bp that stand alone,
and the reference's nodes merged between the places where a walk still leaves it. Folded at --below
or more, it gives the variants the walk file gives, from a small part of the bytes.

It is not a walk file. Between two ends of a run a position on a haplotype is off by less than
three times --below, and it holds made-up changes under --below that keep the ends true.

It has to know where the assemblies have gaps. A walk file written with --gaps says so, and any
other needs the list here. One that 6.7.0 wrote says so and still has lines that run through a gap,
so give it the same list again.";

const EVENTS_ABOUT: &str = "Write a walk file's events file, PREFIX.events.gz and its .idx \
(docs/events-format.md): for each reference sequence, which haplotypes step \
the reference tile by tile, and each place a path leaves the sequence and \
rejoins it by 1,000 bp or more, or on the other strand, with the haplotypes \
that take it. Read from the walk file alone; it must state format:i:8 and \
revisited:i:0.";

#[derive(Subcommand)]
pub enum Command {
    #[command(about = "Write everything a JBrowse graph track reads", long_about = BUILD_ABOUT, args_override_self = true)]
    Build {
        /// GFA file, gz accepted; - reads stdin
        gfa: String,
        /// Output prefix
        #[arg(short, long = "out", value_name = "PREFIX")]
        out: String,
        /// For a plain GFA, the reference or a comma-separated list of them, as
        /// for the index
        #[arg(long, value_name = "SAMPLE")]
        reference: Option<String>,
        /// The JBrowse assembly the tracks sit on. Default: the graph's
        /// reference sample, else `reference`
        #[arg(long, value_name = "NAME")]
        assembly: Option<String>,
        /// A `vg deconstruct -a` snarl VCF: a plain GFA's bubbles
        #[arg(long, value_name = "VCF")]
        snarls: Option<String>,
        /// Fold variants under BP into the coarse tier. Default 10000, or 50 for
        /// a plain GFA with no walk file or whose reference passes a segment
        /// twice
        #[arg(long, value_name = "BP", value_parser = value_parser!(i64).range(1..))]
        tier: Option<i64>,
        /// A component of more than N nodes keeps its own coordinates, as for
        /// the index
        #[arg(long, value_name = "N", default_value = "10000", value_parser = component_limit)]
        max_component: ComponentLimit,
    },
    #[command(about = "Write the bubbles from a snarl VCF", long_about = BUBBLES_ABOUT, args_override_self = true)]
    Bubbles {
        /// The snarl VCF
        #[arg(long, value_name = "VCF")]
        snarls: String,
        /// Output prefix
        #[arg(short, long = "out", value_name = "PREFIX")]
        out: String,
        /// Skip a snarl with fewer traversals
        #[arg(long, value_name = "N", default_value_t = 2)]
        min_alleles: usize,
    },
    #[command(about = "Write every sample's path through every bubble", long_about = PATHS_ABOUT, args_override_self = true)]
    Paths {
        /// Output prefix
        #[arg(short, long = "out", value_name = "PREFIX")]
        out: String,
        /// The reference's call file, then each sample's
        #[arg(required = true, value_name = "CALL_BED")]
        files: Vec<String>,
    },
    #[command(about = "Write a minigraph graph's walks from its assemblies' alignments", long_about = FROM_GAF_ABOUT, args_override_self = true)]
    FromGaf {
        /// The rGFA, gz accepted
        rgfa: String,
        /// Each assembly's alignments
        #[arg(required = true, value_name = "GAF")]
        gafs: Vec<String>,
        /// The runs of N in the assemblies, a BED file with the GAFs' contig names, as
        /// `seqtk gap -l 10` writes. A walk stops at one that an indel of 50 bp or more
        /// lies within 1 kb of, since assemblies are often wrong beside their gaps
        #[arg(long, value_name = "BED")]
        gaps: Option<String>,
        /// The GFA to write
        #[arg(short, long = "out", value_name = "OUT.gfa.gz")]
        out: String,
    },
    #[command(about = "List the runs of N in a graph's paths, the BED file --gaps reads", long_about = GAPS_ABOUT, args_override_self = true)]
    Gaps {
        /// A GFA whose S lines state their bases, gz accepted. From a pipe (-), its paths
        /// have to come after them
        gfa: String,
        /// The BED file to write. Default: stdout
        #[arg(short, long = "out", value_name = "OUT.bed")]
        out: Option<String>,
    },
    #[command(about = "Write a walk file's events file: its large events and coverage, per reference sequence", long_about = EVENTS_ABOUT, args_override_self = true)]
    Events {
        /// The walk file, its .idx beside it
        walks: String,
        /// Output prefix. Default: the walk file, so WALKS.events.gz
        #[arg(short, long = "out", value_name = "PREFIX")]
        out: Option<String>,
    },
    #[command(about = "Write a walk file's coarse file: its walks without their small, isolated changes", long_about = COARSE_ABOUT, args_override_self = true)]
    Coarse {
        /// The walk file, its .idx beside it
        walks: String,
        /// The runs of N in the assemblies: a BED file as `gaps` writes, or an empty one if they
        /// have none. A line ends at each segment one lies on, before any change is taken out.
        /// For a walk file that states nRuns:i:, the list it was written with
        #[arg(long, value_name = "BED")]
        gaps: Option<String>,
        /// Take out changes under BP that stand alone. A reader can fold the file at BP or more
        #[arg(long, value_name = "BP", default_value_t = 1000, value_parser = value_parser!(u64).range(100..))]
        below: u64,
        /// Output prefix. Default: the walk file, so WALKS.coarse.gz
        #[arg(short, long = "out", value_name = "PREFIX")]
        out: Option<String>,
    },
    #[command(about = "Write the coarse tier: the graph with small variants folded", long_about = FOLD_ABOUT, args_override_self = true)]
    Fold {
        /// GFA file, gz accepted; - reads stdin
        gfa: String,
        /// The size to fold under
        #[arg(long, value_name = "BP", value_parser = value_parser!(i64).range(1..))]
        below: i64,
        /// For a plain GFA, the reference or a comma-separated list of them, as
        /// for the index
        #[arg(long, value_name = "NAME")]
        reference: Option<String>,
        /// The fine index's layout
        #[arg(long, value_enum, default_value = "anchored")]
        layout: Layout,
        /// The fine index's --max-component
        #[arg(long, value_name = "N", default_value = "10000", value_parser = component_limit)]
        max_component: ComponentLimit,
        /// Large changes to add before the fold, which the graph has no link for:
        /// a line each, tab-separated, `sequence start end skip|inversion`, 0-based and
        /// half-open, then anything. A line the graph can't take is refused
        #[arg(long, value_name = "TSV")]
        add: Option<String>,
        /// Leave out what is a gap in an assembly, a run of 10 N or more, and no change: a link
        /// that jumps reference at least half N or ends in a gap of it, and a segment off the
        /// reference that holds one
        #[arg(long)]
        drop_n_skips: bool,
        /// Output prefix
        #[arg(short, long = "out", value_name = "PREFIX")]
        out: String,
    },
}

mod anchor;
mod bed;
mod bubbles;
mod build;
mod cli;
mod departures;
mod edits;
mod events;
mod fold;
mod fold_routes;
mod fold_turns;
mod from_gaf;
mod gaps;
mod gfa;
mod intern;
mod json;
mod list_gaps;
mod node_ids;
mod parallel_bgzf;
mod paths;
mod place;
mod routes;
mod sorter;
mod units;
mod walks;

use std::collections::HashSet;
use std::fs::File;
use std::io::{self, BufRead, BufReader, Read, Seek, SeekFrom};
use std::process;
use std::sync::Mutex;

use clap::Parser;
use flate2::read::MultiGzDecoder;

use bed::Layout;
use cli::{Cli, Command};
use gfa::Graph;

#[cfg(target_env = "musl")]
#[global_allocator]
static ALLOCATOR: tikv_jemallocator::Jemalloc = tikv_jemallocator::Jemalloc;

// Whether a file is BGZF without the empty block that ends one, as a download
// cut between two blocks is. gzip reads such a file with no error
fn is_cut_bgzf(path: &str) -> io::Result<bool> {
    let mut file = File::open(path)?;
    let mut head = [0; 14];
    let mut tail = parallel_bgzf::EOF;
    if file.metadata()?.len() < tail.len() as u64 {
        return Ok(false);
    }
    file.read_exact(&mut head)?;
    file.seek(SeekFrom::End(-(tail.len() as i64)))?;
    file.read_exact(&mut tail)?;
    let bgzf = head[..4] == [0x1f, 0x8b, 8, 4] && head[12..] == *b"BC";
    Ok(bgzf && tail != parallel_bgzf::EOF)
}

// Says once for each input that it looks cut short, however often it is read
fn warn_if_cut(path: &str) {
    static WARNED: Mutex<Vec<String>> = Mutex::new(Vec::new());
    // opening a pipe would take what it holds
    if std::fs::metadata(path).is_ok_and(|file| file.is_file())
        && is_cut_bgzf(path).unwrap_or(false)
    {
        let mut warned = WARNED.lock().expect("no thread panics holding it");
        if !warned.iter().any(|p| p == path) {
            eprintln!(
                "warning: {path} has no BGZF end-of-file block, so it may be cut short, as by a \
                 download that stopped"
            );
            warned.push(path.to_string());
        }
    }
}

fn open_input(path: &str) -> Result<Box<dyn BufRead>, String> {
    let mut raw: Box<dyn Read> = if path == "-" {
        Box::new(io::stdin())
    } else {
        warn_if_cut(path);
        Box::new(File::open(path).map_err(|e| format!("{path}: {e}"))?)
    };
    let mut magic = Vec::with_capacity(2);
    (&mut raw)
        .take(2)
        .read_to_end(&mut magic)
        .map_err(|e| e.to_string())?;
    let gzipped = magic == [0x1f, 0x8b];
    let stream = io::Cursor::new(magic).chain(raw);
    Ok(if gzipped {
        Box::new(BufReader::with_capacity(
            1 << 20,
            MultiGzDecoder::new(stream),
        ))
    } else {
        Box::new(BufReader::with_capacity(1 << 20, stream))
    })
}

fn default_prefix(gfa: &str) -> Result<String, String> {
    if gfa == "-" {
        return Err("reading stdin needs -o PREFIX".into());
    }
    let stem = gfa.strip_suffix(".gz").unwrap_or(gfa);
    let stem = stem
        .strip_suffix(".rgfa")
        .or_else(|| stem.strip_suffix(".gfa"))
        .unwrap_or(stem);
    Ok(stem.to_string())
}

// The graph and each segment's place on a genome: from the rGFA's tags, or from
// its paths for a plain GFA or when a reference is named
fn load_placed(gfa: &str, reference: Option<&str>) -> Result<(Graph, place::Placed), String> {
    place_graph(gfa, Graph::read(open_input(gfa)?)?, reference)
}

fn place_graph(
    gfa: &str,
    mut graph: Graph,
    reference: Option<&str>,
) -> Result<(Graph, place::Placed), String> {
    if graph.segment_count() == 0 {
        return Err(format!("{gfa}: no S lines"));
    }
    let use_paths = reference.is_some() || (!graph.is_rgfa() && !graph.paths.is_empty());
    let placed = if use_paths || !graph.has_tags() {
        place::from_paths(&graph, reference)?
    } else if let Some(untagged) = &graph.untagged {
        return Err(format!("{gfa}: {untagged}"));
    } else {
        place::from_tags(&graph)
    };
    for note in &placed.notes {
        eprintln!("{note}");
    }
    place::flip(&mut graph, &placed.flipped);
    Ok((graph, placed))
}

fn index(cli: Cli) -> Result<(), String> {
    let gfa = cli.gfa.expect("clap requires a graph");
    let prefix = match cli.out {
        Some(prefix) => prefix,
        None => default_prefix(&gfa)?,
    };
    if cli.walks {
        let mut refs: Vec<String> = Vec::new();
        for name in cli.refs.as_deref().unwrap_or("").split(',') {
            if !name.is_empty() && !refs.iter().any(|r| r == name) {
                refs.push(name.to_string());
            }
        }
        if refs.is_empty() {
            return Err("--refs names no sample".into());
        }
        let default = walks::Options::new(refs);
        let options = walks::Options {
            tile: cli.tile.unwrap_or(default.tile),
            sequences: cli.sequences,
            stay: cli.stay.unwrap_or(default.stay),
            budget: routes::Budget {
                cost: cli.abridge_steps.unwrap_or(default.budget.cost),
                bytes: cli.abridge_bytes.unwrap_or(default.budget.bytes),
            },
            gaps: cli.gaps.map(walks::GapList::Bed),
            ..default
        };
        return walks::run(&gfa, &prefix, &options);
    }
    let layout = cli.layout.unwrap_or(Layout::Anchored);
    let (mut graph, placed) = load_placed(&gfa, cli.reference.as_deref())?;
    // The rows need no paths, which hold most of a pggb graph's memory.
    graph.paths = Vec::new();
    write_graph(&graph, &placed, layout, cli.max_component.0, &prefix).map(drop)
}

fn index_rows(
    graph: &Graph,
    placed: &place::Placed,
    layout: Layout,
    max_component: Option<u64>,
) -> (anchor::Spans, Vec<bed::Row>, Vec<bed::Row>, usize) {
    let spans = match layout {
        Layout::Anchored => anchor::anchored(graph, placed, max_component),
        Layout::Contig => anchor::by_contig(placed),
    };
    let nodes = bed::node_rows(graph, placed, &spans, layout);
    let (links, skipped) = bed::link_rows(graph, placed, &spans, layout);
    (spans, nodes, links, skipped)
}

// Nodes and links in one file, each row's kind after its interval,
// under a header naming the format, layout, graph and, for a plain GFA, the
// assemblies that SB:H: numbers. Returns the rows written.
fn write_graph(
    graph: &Graph,
    placed: &place::Placed,
    layout: Layout,
    max_component: Option<u64>,
    prefix: &str,
) -> Result<Vec<bed::Row>, String> {
    let (spans, mut rows, links, skipped) = index_rows(graph, placed, layout, max_component);
    rows.extend(links);
    bed::sort(&mut rows, &spans);
    let layout = match layout {
        Layout::Anchored => "anchored",
        Layout::Contig => "contig",
    };
    let mut header = format!(
        "#gfa-to-tabix\tformat:i:2\tlayout:Z:{layout}\tgraph:Z:{}\n",
        graph.content_hash()
    )
    .into_bytes();
    if !placed.samples.is_empty() {
        header.extend_from_slice(b"#samples\t");
        header.extend_from_slice(&placed.samples.join(&b','));
        header.push(b'\n');
    }
    let path = format!("{prefix}.graph.bed.gz");
    let index = bed::write(&path, &header, &rows, &spans)?;
    report(
        graph,
        placed,
        &spans,
        max_component,
        skipped,
        &format!("{path} (+ .{index})"),
    );
    Ok(rows)
}

fn report(
    graph: &Graph,
    placed: &place::Placed,
    spans: &anchor::Spans,
    max_component: Option<u64>,
    skipped: usize,
    written: &str,
) {
    let placed_nodes = placed.nodes.iter().flatten().count();
    eprintln!("{}", placed.summary);
    eprintln!(
        "{placed_nodes} nodes, {} links -> {written}",
        graph.links.len() - skipped
    );
    if skipped > 0 {
        eprintln!("{skipped} links left out: a node with no coordinate");
    }
    if let Some(max) = max_component
        && !spans.moved.is_empty()
    {
        let n = spans.moved.len();
        let (are, they) = if n == 1 {
            ("is", "it")
        } else {
            ("are", "them")
        };
        eprintln!(
            "{n} of the graph's components {are} over --max-component {max}, so a graph track \
             draws {they} as stubs; --max-component none files {they} under the reference:"
        );
        for (nodes, (sequence, start, end)) in spans.moved.iter().take(10) {
            let sequence = String::from_utf8_lossy(&spans.sequences[*sequence as usize]);
            eprintln!("  {nodes} nodes under {sequence}:{start}-{end}");
        }
        if n > 10 {
            eprintln!("  and {} more", n - 10);
        }
    }
    let unplaced = graph.segment_count() - placed_nodes;
    if unplaced > 0 {
        eprintln!("{unplaced} nodes left out: no path visits them, or no SN tag");
    }
}

fn write_tier(
    graph: &Graph,
    kept: fold::Kept,
    placed: &place::Placed,
    below: i64,
    layout: Layout,
    max_component: Option<u64>,
    prefix: &str,
) -> Result<(), String> {
    let (tier, placed) = folded_tier(graph, kept, placed, below)?;
    write_graph(&tier, &placed, layout, max_component, prefix).map(drop)
}

fn folded_tier(
    graph: &Graph,
    kept: fold::Kept,
    placed: &place::Placed,
    below: i64,
) -> Result<(Graph, place::Placed), String> {
    let folded = Graph::read(io::Cursor::new(fold::fold(graph, kept, placed, below)))?;
    eprintln!(
        "{} segments, {} links -> fold under {below} bp",
        graph.segment_count() - kept.left_out.len(),
        kept.links.len()
    );
    // the fold states coordinates as rGFA tags, so the tier is placed from
    // them, whatever placed the graph it was folded from
    let summary = format!("tier folded under {below} bp from: {}", placed.summary);
    let mut placed = place::from_tags(&folded);
    placed.summary = summary;
    Ok((folded, placed))
}

fn run(cli: Cli) -> Result<(), String> {
    let Some(command) = cli.command else {
        return index(cli);
    };
    match command {
        Command::Build {
            gfa,
            out,
            reference,
            assembly,
            snarls,
            tier,
            max_component,
        } => build::run(&build::Options {
            graph: gfa,
            prefix: out,
            reference,
            assembly,
            snarls,
            tier,
            max_component: max_component.0,
        }),
        Command::Bubbles {
            snarls,
            out,
            min_alleles,
        } => bubbles::run(&snarls, &out, min_alleles, None),
        Command::Paths { out, files } => paths::run(&out, &files),
        Command::FromGaf {
            rgfa,
            gafs,
            gaps,
            out,
        } => from_gaf::run(&rgfa, &gafs, gaps.as_deref(), &out),
        Command::Gaps { gfa, out } => list_gaps::run(&gfa, out.as_deref()),
        Command::Events { walks, out } => events::run(&walks, out.as_deref().unwrap_or(&walks)),
        Command::Fold {
            gfa,
            below,
            reference,
            layout,
            max_component,
            add,
            drop_n_skips,
            straight_turns,
            out,
        } => {
            let input = open_input(&gfa)?;
            let graph = if drop_n_skips {
                Graph::read_with_n(input)?
            } else {
                Graph::read(input)?
            };
            let (mut graph, mut placed) = place_graph(&gfa, graph, reference.as_deref())?;
            let mut left_out = HashSet::new();
            let mut gaps = fold::Gaps::new();
            let mut beside_gaps = HashSet::new();
            if drop_n_skips {
                let without = edits::without_gaps(&graph, &placed)
                    .map_err(|e| format!("--drop-n-skips: {e}"))?;
                eprintln!(
                    "{} links and {} segments at a gap in an assembly left out",
                    graph.links.len() - without.links.len(),
                    without.left_out.len()
                );
                graph.links = without.links;
                (left_out, gaps) = (without.left_out, without.gaps);
                beside_gaps = without.beside_gaps;
            }
            // by the walks as they are, before a list cuts segments they step on
            let mut whole = straight_turns
                .then(|| fold_turns::of_walks(&graph, &placed, &left_out, &gaps, below))
                .flatten();
            let changes = match &add {
                Some(list) => {
                    let named = |e: String| format!("{list}: {e}");
                    let text = std::fs::read_to_string(list).map_err(|e| named(e.to_string()))?;
                    let changes = edits::parse(&text).map_err(named)?;
                    edits::add(&mut graph, &mut placed, &changes, below as u64).map_err(named)?;
                    eprintln!("{} changes added from {list}", changes.len());
                    changes
                }
                None => Vec::new(),
            };
            if let Some(whole) = &mut whole {
                whole.extend(edits::turns(&changes, &placed));
            }
            let kept = fold::Kept {
                links: &graph.links,
                left_out: &left_out,
                gaps: &gaps,
                beside_gaps: &beside_gaps,
                turns: match &whole {
                    Some(whole) => fold::Turns::Whole(whole),
                    None if straight_turns => fold::Turns::InOrder,
                    None => fold::Turns::AsAlleles,
                },
            };
            let (tier, tier_placed) = folded_tier(&graph, kept, &placed, below)?;
            edits::crowded(&tier, &tier_placed, &changes, below as u64)
                .map_err(|e| format!("{}: {e}", add.unwrap_or_default()))?;
            write_graph(&tier, &tier_placed, layout, max_component.0, &out).map(drop)
        }
    }
}

fn main() {
    if let Err(message) = run(Cli::parse()) {
        eprintln!("gfa-to-tabix: error: {message}");
        process::exit(1);
    }
}

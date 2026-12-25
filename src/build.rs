// Everything a JBrowse graph track reads: the files the hosted pages read, made
// the way theirs are. One read of the graph gives all but the walk file, whose
// writer reads the GFA itself. Ports jbrowse-components'
// build_pangenome_graph.sh.

use std::collections::{BTreeSet, HashSet};
use std::fs;
use std::io::{self, BufReader, Read, Write};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::thread::{self, JoinHandle};

use crate::bed::{self, Layout, Line, Row};
use crate::bubbles;
use crate::edits;
use crate::fold::Kept;
use crate::gaps::LEAST_N;
use crate::gfa::{self, Graph, haplotype, sample};
use crate::json::{Json, object, text};
use crate::place::Placed;
use crate::walks;

const PLUGIN_URL: &str = "https://jbrowse.org/plugins/jbrowse-plugin-graphgenomeviewer/latest/dist/jbrowse-plugin-graphgenomeviewer.esm.js";

pub struct Options {
    pub graph: String,
    pub prefix: String,
    pub reference: Option<String>,
    pub assembly: Option<String>,
    pub snarls: Option<String>,
    pub tier: Option<i64>,
    pub max_component: Option<u64>,
}

#[derive(Clone, Copy, Debug, PartialEq)]
enum Route {
    Rgfa,
    Paths,
}

const SN_TAG: &[u8] = b"\tSN:Z:";
const NO_BUBBLES: &str = "so no bubble file or bubble tracks for this graph";

// Copies the GFA to `tee` as it passes through, until an S line with no SN tag
// shows the graph is no rGFA, which `gfatools bubble` needs. A
// Minigraph-Cactus base-level GFA tags only its reference walk's segments.
struct Sniffer<R> {
    inner: R,
    tee: Option<ChildStdin>,
    untagged: bool,
    line_start: bool,
    in_segment: bool,
    tagged: bool,
    // the end of the S line so far, where a tag split across reads begins
    tail: Vec<u8>,
}

impl<R: Read> Sniffer<R> {
    fn new(inner: R, tee: Option<ChildStdin>) -> Self {
        Sniffer {
            inner,
            tee,
            untagged: false,
            line_start: true,
            in_segment: false,
            tagged: false,
            tail: Vec::new(),
        }
    }

    fn end_segment(&mut self) {
        if !self.tagged {
            self.untagged = true;
            self.tee = None;
        }
    }

    fn scan(&mut self, mut bytes: &[u8]) {
        while !self.untagged && !bytes.is_empty() {
            if self.line_start {
                self.line_start = false;
                self.in_segment = bytes[0] == b'S';
                self.tagged = false;
                self.tail.clear();
            }
            let newline = memchr::memchr(b'\n', bytes);
            let line = &bytes[..newline.unwrap_or(bytes.len())];
            if self.in_segment && !self.tagged {
                let keep = SN_TAG.len() - 1;
                let mut seam = std::mem::take(&mut self.tail);
                seam.extend_from_slice(&line[..line.len().min(keep)]);
                self.tagged = memchr::memmem::find(&seam, SN_TAG).is_some()
                    || memchr::memmem::find(line, SN_TAG).is_some();
                self.tail = if line.len() >= keep {
                    line[line.len() - keep..].to_vec()
                } else {
                    seam[seam.len().saturating_sub(keep)..].to_vec()
                };
            }
            let Some(newline) = newline else { return };
            if self.in_segment {
                self.end_segment();
            }
            self.line_start = true;
            bytes = &bytes[newline + 1..];
        }
    }

    // Closes the tee, so its reader sees the end of the text. True when every
    // S line has an SN tag.
    fn finish(mut self) -> bool {
        if !self.untagged && self.in_segment && !self.line_start {
            self.end_segment();
        }
        self.tee = None;
        !self.untagged
    }
}

impl<R: Read> Read for Sniffer<R> {
    fn read(&mut self, buf: &mut [u8]) -> io::Result<usize> {
        let n = self.inner.read(buf)?;
        self.scan(&buf[..n]);
        if let Some(tee) = &mut self.tee
            && tee.write_all(&buf[..n]).is_err()
        {
            self.tee = None;
        }
        Ok(n)
    }
}

// `gfatools bubble -` reading the text the sniffer passes it. Its stderr is
// shown only when it fails.
struct Bubbler {
    child: Child,
    stdout: JoinHandle<io::Result<Vec<u8>>>,
    stderr: JoinHandle<io::Result<Vec<u8>>>,
}

fn read_all(mut pipe: impl Read + Send + 'static) -> JoinHandle<io::Result<Vec<u8>>> {
    thread::spawn(move || {
        let mut out = Vec::new();
        pipe.read_to_end(&mut out).map(|_| out)
    })
}

fn join<T>(handle: JoinHandle<T>) -> T {
    handle
        .join()
        .unwrap_or_else(|panic| std::panic::resume_unwind(panic))
}

impl Bubbler {
    fn spawn() -> io::Result<(Bubbler, ChildStdin)> {
        let mut child = Command::new("gfatools")
            .args(["bubble", "-"])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()?;
        let stdin = child.stdin.take().expect("stdin is piped");
        let stdout = read_all(child.stdout.take().expect("stdout is piped"));
        let stderr = read_all(child.stderr.take().expect("stderr is piped"));
        Ok((
            Bubbler {
                child,
                stdout,
                stderr,
            },
            stdin,
        ))
    }

    // The bubbles, or the note that says why there are none
    fn finish(mut self) -> Result<Vec<u8>, String> {
        let fail = |e: io::Error| format!("gfatools bubble: {e}, {NO_BUBBLES}");
        let status = self.child.wait().map_err(fail)?;
        let stdout = join(self.stdout).map_err(fail)?;
        let stderr = join(self.stderr).map_err(fail)?;
        if !status.success() {
            let stderr = String::from_utf8_lossy(&stderr);
            let lines: Vec<&str> = stderr
                .lines()
                .map(str::trim)
                .filter(|l| !l.is_empty())
                .collect();
            let said = match lines[lines.len().saturating_sub(3)..].join("; ") {
                tail if tail.is_empty() => tail,
                tail => format!(": {tail}"),
            };
            return Err(format!(
                "gfatools bubble failed ({status}){said}, {NO_BUBBLES}"
            ));
        }
        Ok(stdout)
    }

    fn cancel(mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

// A row of gfatools' with a gap in a segment between its ends, whose length is not known.
// gfatools gives the two extreme alleles alone, counting N as bases, so no length is
// stated, nor the alleles' own bases, and the ninth column, -1 in its rows, has how many
// such segments there are
fn without_lengths(fields: &[&[u8]], graph: &Graph) -> Option<Vec<u8>> {
    let runs = &graph.n_runs.as_ref()?.of;
    let gapped = |id: &&&[u8]| {
        let runs = graph.node_ids.get(id).and_then(|id| runs.get(&id));
        runs.is_some_and(|runs| runs.iter().any(|run| run.1 - run.0 >= LEAST_N))
    };
    let ids: Vec<&[u8]> = fields.get(11)?.split(|&b| b == b',').collect();
    let inside = ids.get(1..ids.len() - 1).unwrap_or_default();
    let held = inside.iter().filter(gapped).count();
    if held == 0 {
        return None;
    }
    let held = held.to_string();
    let mut stated = fields.to_vec();
    (stated[6], stated[7], stated[8]) = (b".", b".", held.as_bytes());
    stated.iter_mut().skip(12).for_each(|bases| *bases = b"*");
    Some(stated.join(&b'\t'))
}

fn bubble_rows(text: &[u8], graph: &Graph) -> Result<Vec<Line>, String> {
    let mut rows: Vec<Line> = Vec::new();
    for line in text.split(|&b| b == b'\n').filter(|l| !l.is_empty()) {
        let fields: Vec<&[u8]> = line.split(|&b| b == b'\t').collect();
        let number = |i: usize| {
            fields
                .get(i)
                .and_then(|f| std::str::from_utf8(f).ok())
                .and_then(|f| f.parse::<u64>().ok())
                .ok_or_else(|| {
                    format!(
                        "gfatools bubble wrote a row with no coordinates: {}",
                        String::from_utf8_lossy(line)
                    )
                })
        };
        rows.push(Line {
            chrom: fields[0].to_vec(),
            start: number(1)?,
            end: number(2)?,
            text: match without_lengths(&fields, graph) {
                Some(stated) => [&stated, &b"\n"[..]].concat(),
                None => [line, b"\n"].concat(),
            },
        });
    }
    Ok(rows)
}

fn write_rows(mut rows: Vec<Line>, prefix: &str) -> Result<(), String> {
    let path = format!("{prefix}.bubbles.bed.gz");
    let index = bed::write_lines(&path, b"", &mut rows)?;
    eprintln!(
        "{} bubbles from gfatools -> {path} (+ .{index})",
        rows.len()
    );
    Ok(())
}

// `bubbles --rgfa`: an rGFA's bubble file alone
pub fn rgfa_bubbles(gfa: &str, prefix: &str) -> Result<(), String> {
    let (bubbler, tee) = Bubbler::spawn().map_err(|e| format!("gfatools: {e}"))?;
    let mut sniffer = Sniffer::new(crate::open_input(gfa)?, Some(tee));
    let graph = Graph::read_with_n(BufReader::with_capacity(1 << 20, &mut sniffer))?;
    if !sniffer.finish() {
        bubbler.cancel();
        return Err(format!(
            "{gfa}: not every S line has an SN tag, which gfatools bubble needs. A plain GFA's \
             bubbles come from --snarls"
        ));
    }
    write_rows(bubble_rows(&bubbler.finish()?, &graph)?, prefix)
}

// `gfatools` is the bubbler, or the note that says why there is none.
fn bubble_file(
    route: Route,
    gfatools: Result<Bubbler, String>,
    snarls: Option<&str>,
    graph: &Graph,
    placed: &Placed,
    prefix: &str,
) -> Result<bool, String> {
    match (route, gfatools.and_then(Bubbler::finish), snarls) {
        (Route::Rgfa, Ok(text), _) => match bubble_rows(&text, graph) {
            Ok(rows) => write_rows(rows, prefix).map(|()| true),
            Err(why) => {
                eprintln!("note: {why}, {NO_BUBBLES}");
                Ok(false)
            }
        },
        (Route::Rgfa, Err(note), _) => {
            eprintln!("note: {note}");
            Ok(false)
        }
        (Route::Paths, _, Some(snarls)) => bubbles::run(
            snarls,
            prefix,
            2,
            Some(&bubbles::Source::new(graph, placed)),
        )
        .map(|()| true),
        (Route::Paths, _, None) => {
            eprintln!("note: no --snarls given, {NO_BUBBLES}");
            Ok(false)
        }
    }
}

// The reference sample a plain GFA's walk file is written for, or why a track
// could not draw from one. A walk file is one sample's, and a track that reads
// it has nothing else at close zoom.
fn walk_reference(gfa: &str, graph: &Graph, placed: &Placed) -> Result<String, String> {
    // a pipe opened again would block, or read as empty
    if gfa == "-" || !fs::metadata(gfa).is_ok_and(|file| file.is_file()) {
        return Err("it takes several reads of the GFA, and stdin or a pipe gives one".into());
    }
    if let Some(id) = graph.node_ids.iter().find(|id| !walks::takes_id(id)) {
        return Err(format!(
            "it takes integer segment names, and {} is not one",
            gfa::text(id)
        ));
    }
    let backbone: BTreeSet<u32> = placed
        .nodes
        .iter()
        .flatten()
        .filter(|node| node.rank == 0)
        .map(|node| node.sequence)
        .collect();
    let samples: BTreeSet<&[u8]> = backbone
        .iter()
        .map(|&name| sample(&placed.sequences[name as usize]))
        .collect();
    let (Some(&reference), 1) = (samples.first(), samples.len()) else {
        return Err(format!(
            "it is one reference sample's, and the reference paths here name {}",
            samples.len()
        ));
    };
    // The file is named for the sample, and a web address ends a file's name at
    // each of these or reads it as another
    if reference.iter().any(|b| b"/\\?%".contains(b)) {
        return Err(format!(
            "it is named for the reference, and {} has one of / \\ ? %",
            gfa::text(reference)
        ));
    }
    let (own, others): (Vec<&[u8]>, Vec<&[u8]>) = graph
        .paths
        .iter()
        .map(|path| haplotype(&path.name))
        .partition(|name| sample(name) == reference);
    let own: BTreeSet<&[u8]> = own.into_iter().collect();
    if own.len() > 1 {
        return Err(format!(
            "a track draws one haplotype as the reference, and {} has {}",
            gfa::text(reference),
            own.len()
        ));
    }
    if others.is_empty() {
        return Err("the graph has no path but the reference's".into());
    }
    Ok(gfa::text(reference))
}

// Whether the reference's paths pass a segment more than once, which a walk
// file's header states as `revisited`. The graph track folds small changes out
// of the walks it draws only where none is
fn passes_twice(graph: &Graph, reference: &str) -> bool {
    let mut seen = vec![false; graph.node_ids.len()];
    graph
        .paths
        .iter()
        .filter(|path| sample(&path.name) == reference.as_bytes())
        .flat_map(|path| &path.steps)
        .map(|step| step.node() as usize)
        .filter(|&node| graph.lengths[node] != Some(0))
        .any(|node| std::mem::replace(&mut seen[node], true))
}

// The PanSN sample of the first reference segment among the contig index's
// rows, as `GRCh38` from `GRCh38#0#chr1`; None for a bare name.
fn reference_sample(rows: &[Row]) -> Option<String> {
    let text = rows.iter().map(Row::text).find(|line| {
        let mut columns = line.split('\t').skip(3);
        columns.next() == Some("N") && columns.nth(1) == Some("0")
    })?;
    let name = text.split('\t').next()?;
    let parts: Vec<&str> = name.split('#').collect();
    (parts.len() >= 3 && !parts[0].is_empty()).then(|| parts[0].to_string())
}

fn basename(prefix: &str) -> &str {
    prefix.rsplit('/').next().unwrap_or(prefix)
}

// The address of a file beside the config. A `:` in one with no directory would
// end a scheme, as in `chr6:101-115.graph.bed.gz`
fn beside(name: &str) -> Json {
    if name.contains(':') {
        text(format!("./{name}"))
    } else {
        text(name)
    }
}

// Which files the tracks read have a `.csi` index rather than a `.tbi`
struct Csi {
    graph: bool,
    coarse: bool,
    bubbles: bool,
}

fn has_csi(path: &str) -> bool {
    std::path::Path::new(&format!("{path}.csi")).exists()
}

struct Built<'a> {
    base: &'a str,
    // the contig layout's prefix: beside an rGFA's anchored index, or a plain
    // GFA's one index
    contig: String,
    // the walk file, which the graph track draws from up close where there is
    // one, in place of the fine index
    walks: Option<String>,
    sample: Option<String>,
    assembly: String,
    tier: i64,
    bubbles: bool,
    csi: Csi,
}

impl Built<'_> {
    fn manifest(&self) -> Json {
        let base = self.base;
        let tier = self.tier;
        let file = |present: bool, name: String| if present { text(name) } else { Json::Null };
        let format = || Json::Number(2);
        object([
            ("schema", Json::Number(1)),
            ("reference", self.sample.clone().map_or(Json::Null, text)),
            ("format", format()),
            ("index", text(base)),
            ("contig", text(&self.contig)),
            ("walks", self.walks.clone().map_or(Json::Null, text)),
            (
                "tier",
                object([
                    ("prefix", text(format!("{base}.fold{tier}"))),
                    ("foldBelowBp", Json::Number(tier)),
                    ("format", format()),
                    ("csi", Json::Bool(self.csi.coarse)),
                ]),
            ),
            (
                "bubbles",
                file(self.bubbles, format!("{base}.bubbles.bed.gz")),
            ),
        ])
    }

    fn tracks(&self) -> Vec<Json> {
        let base = self.base;
        let stem = base.replace(['.', '-'], "_");
        let assembly = || Json::List(vec![text(&self.assembly)]);
        let pansn = || match &self.sample {
            Some(sample) if *sample != self.assembly => vec![(
                "assemblyNameToPanSN",
                object([(self.assembly.as_str(), text(sample))]),
            )],
            _ => Vec::new(),
        };
        let display = |kind: &str| {
            object([
                ("type", text(kind)),
                ("displayId", text(format!("{stem}_graph-{kind}"))),
            ])
        };
        let csi = |on: bool| on.then_some(("csi", Json::Bool(true)));
        let format = || ("format", Json::Number(2));
        let mut graph_adapter = vec![("type", text("GfaTabixAdapter"))];
        // JBrowse resolves a relative file against the config only in an object
        // with a `uri`, so the walk file is not named by the `walksUri` prefix
        let fine_csi = match &self.walks {
            Some(walks) => {
                let location = object([("uri", beside(walks))]);
                graph_adapter.push(("walksLocation", location));
                false
            }
            None => {
                graph_adapter.extend([("uri", beside(base)), format()]);
                graph_adapter.extend(csi(self.csi.graph));
                self.csi.graph
            }
        };
        graph_adapter.extend(pansn());
        let mut coarse = vec![
            ("uri", beside(&format!("{base}.fold{}", self.tier))),
            ("foldBelowBp", Json::Number(self.tier)),
        ];
        coarse.push(format());
        if self.csi.coarse != fine_csi {
            coarse.push(("csi", Json::Bool(self.csi.coarse)));
        }
        graph_adapter.push(("coarse", object(coarse)));
        let mut tracks = vec![object([
            ("type", text("GraphTrack")),
            ("trackId", text(format!("{stem}_graph"))),
            ("name", text(format!("{base} graph"))),
            ("assemblyNames", assembly()),
            ("adapter", object(graph_adapter)),
            ("displayDefaults", object([("showLabels", text("none"))])),
            (
                "displays",
                Json::List(vec![
                    display("LinearGraphDisplay"),
                    display("LinearBasicDisplay"),
                ]),
            ),
        ])];
        if self.bubbles {
            let adapter = || {
                let mut fields = vec![
                    ("type", text("MinigraphBubbleAdapter")),
                    ("uri", beside(&format!("{base}.bubbles.bed.gz"))),
                ];
                fields.extend(csi(self.csi.bubbles));
                fields.extend(pansn());
                object(fields)
            };
            for (kind, id, name) in [
                ("FeatureTrack", "bubbles", "bubbles"),
                ("QuantitativeTrack", "bubble_score", "segments per bubble"),
            ] {
                tracks.push(object([
                    ("type", text(kind)),
                    ("trackId", text(format!("{stem}_{id}"))),
                    ("name", text(format!("{base} {name}"))),
                    ("assemblyNames", assembly()),
                    ("adapter", adapter()),
                ]));
            }
        }
        tracks
    }

    fn config(&self) -> Json {
        object([
            (
                "$schema",
                text("https://jbrowse.org/jb2/schema/v5/config.json"),
            ),
            (
                "plugins",
                Json::List(vec![object([
                    ("name", text("GraphGenomeView")),
                    ("storePlugin", text("GraphGenomeView")),
                    ("esmUrl", text(PLUGIN_URL)),
                ])]),
            ),
            ("tracks", Json::List(self.tracks())),
        ])
    }
}

fn joined<T>(handle: thread::ScopedJoinHandle<'_, T>) -> T {
    handle
        .join()
        .unwrap_or_else(|panic| std::panic::resume_unwind(panic))
}

fn write_json(path: &str, value: &Json) -> Result<(), String> {
    fs::write(path, value.pretty()).map_err(|e| format!("{path}: {e}"))
}

struct Walks {
    path: String,
    // whether the reference passes a segment more than once
    twice: bool,
}

// The walk file `--walks --refs` writes, or a note of why there is none, as for
// the bubbles: the track then draws from the fine index
fn walk_file(options: &Options, reference: Result<(bool, String), String>) -> Option<Walks> {
    let written = reference.and_then(|(twice, reference)| {
        let path = format!("{}.{reference}.walks.gz", options.prefix);
        let with_gaps = walks::Options {
            gaps: Some(walks::GapList::Graph),
            ..walks::Options::new(vec![reference])
        };
        walks::run(&options.graph, &options.prefix, &with_gaps).map(|()| Walks { path, twice })
    });
    written
        .map_err(|why| eprintln!("note: no walk file for this graph: {why}"))
        .ok()
}

pub fn run(options: &Options) -> Result<(), String> {
    let prefix = options.prefix.as_str();
    let forced = options.reference.is_some() || options.snarls.is_some();
    let (bubbler, tee) = match (!forced).then(Bubbler::spawn) {
        Some(Ok((bubbler, tee))) => (Ok(bubbler), Some(tee)),
        spawned => {
            let why = match spawned {
                Some(Err(e)) if e.kind() != io::ErrorKind::NotFound => format!("gfatools: {e}"),
                _ => "gfatools is not on PATH".into(),
            };
            let install = "Install it from https://github.com/lh3/gfatools";
            (Err(format!("{why}, {NO_BUBBLES}. {install}")), None)
        }
    };
    let mut sniffer = Sniffer::new(crate::open_input(&options.graph)?, tee);
    let graph = Graph::read_with_n(BufReader::with_capacity(1 << 20, &mut sniffer))?;
    let tagged = sniffer.finish();
    let (mut graph, placed) =
        crate::place_graph(&options.graph, graph, options.reference.as_deref())?;
    let walk_reference = (!placed.from_tags).then(|| {
        walk_reference(&options.graph, &graph, &placed)
            .map(|reference| (passes_twice(&graph, &reference), reference))
    });
    // The rows need no paths, which hold most of a pggb graph's memory.
    graph.paths = Vec::new();
    let route = if placed.from_tags && options.snarls.is_none() {
        Route::Rgfa
    } else {
        Route::Paths
    };
    let gfatools = match bubbler {
        Ok(bubbler) if route == Route::Rgfa && tagged => Ok(bubbler),
        Ok(bubbler) => {
            bubbler.cancel();
            Err(format!(
                "not every S line has an SN tag, which gfatools bubble needs, {NO_BUBBLES}"
            ))
        }
        Err(why) => Err(why),
    };
    let name = match route {
        Route::Rgfa => "rgfa",
        Route::Paths => "paths",
    };
    eprintln!("{name} graph: {}", options.graph);

    let (graph, placed, snarls) = (&graph, &placed, options.snarls.as_deref());
    let (sample, bubbles, walks, tier) = thread::scope(|scope| {
        let bubbles =
            scope.spawn(move || bubble_file(route, gfatools, snarls, graph, placed, prefix));
        // An rGFA's fine index is anchored, with the contig layout beside it. A
        // plain GFA has the one index, in the contig layout: the anchored one
        // files a segment under every reference position its branch spans.
        let fine = scope.spawn(|| match route {
            Route::Rgfa => crate::write_graph(
                graph,
                placed,
                Layout::Anchored,
                options.max_component,
                prefix,
            )
            .map(drop),
            Route::Paths => Ok(()),
        });
        let contig = scope.spawn(|| {
            let contig = match route {
                Route::Rgfa => format!("{prefix}.contig"),
                Route::Paths => prefix.to_string(),
            };
            let rows = crate::write_graph(graph, placed, Layout::Contig, None, &contig)?;
            Ok::<_, String>(reference_sample(&rows))
        });
        // The walk file comes first, since what the tier has to draw depends on
        // it: everything past 5 bp per pixel, or only past 1,000 where the track
        // can fold the walks it draws up to there
        let coarse = scope.spawn(|| {
            let walks = walk_reference.and_then(|reference| walk_file(options, reference));
            let folds = matches!(walks, Some(Walks { twice: false, .. }));
            let (default_tier, layout) = if route == Route::Rgfa || folds {
                (10000, Layout::Anchored)
            } else {
                (50, Layout::Contig)
            };
            let tier = options.tier.unwrap_or(default_tier);
            let (links, left_out) = edits::without_gaps(graph, placed).unwrap_or_else(|why| {
                eprintln!("note: {why}, so the coarse tier keeps any link across an assembly gap");
                (graph.links.clone(), HashSet::new())
            });
            let kept = Kept {
                links: &links,
                left_out: &left_out,
            };
            crate::write_tier(
                graph,
                kept,
                placed,
                tier,
                layout,
                options.max_component,
                &format!("{prefix}.fold{tier}"),
            )?;
            Ok::<_, String>((walks, tier))
        });
        joined(fine)?;
        let sample = joined(contig)?;
        let (walks, tier) = joined(coarse)?;
        Ok::<_, String>((sample, joined(bubbles)?, walks, tier))
    })?;

    let built = Built {
        base: basename(prefix),
        contig: match route {
            Route::Rgfa => format!("{}.contig", basename(prefix)),
            Route::Paths => basename(prefix).to_string(),
        },
        walks: walks.map(|walks| basename(&walks.path).to_string()),
        assembly: options
            .assembly
            .clone()
            .or_else(|| sample.clone())
            .unwrap_or_else(|| "reference".into()),
        sample,
        tier,
        bubbles,
        csi: Csi {
            graph: has_csi(&format!("{prefix}.graph.bed.gz")),
            coarse: has_csi(&format!("{prefix}.fold{tier}.graph.bed.gz")),
            bubbles: has_csi(&format!("{prefix}.bubbles.bed.gz")),
        },
    };
    write_json(&format!("{prefix}.graph.json"), &built.manifest())?;
    write_json(&format!("{prefix}.config.json"), &built.config())?;
    eprintln!(
        "{} tracks on assembly '{}'{} -> {prefix}.graph.json, {prefix}.config.json",
        built.tracks().len(),
        built.assembly,
        built
            .sample
            .as_ref()
            .map_or_else(String::new, |s| format!(", graph sample '{s}'"))
    );
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    struct ByteAtATime<'a>(&'a [u8]);

    impl Read for ByteAtATime<'_> {
        fn read(&mut self, buf: &mut [u8]) -> io::Result<usize> {
            let Some((&first, rest)) = self.0.split_first() else {
                return Ok(0);
            };
            buf[0] = first;
            self.0 = rest;
            Ok(1)
        }
    }

    fn tagged(text: &str) -> bool {
        let mut sniffer = Sniffer::new(ByteAtATime(text.as_bytes()), None);
        io::copy(&mut sniffer, &mut io::sink()).unwrap();
        sniffer.finish()
    }

    #[test]
    fn a_tag_split_across_reads_is_found() {
        assert!(tagged("S\ts1\tACGT\tSN:Z:chr1\nS\ts2\tAC\tSN:Z:chr1"));
        assert!(!tagged("S\ts1\tACGT\tSN:Z:chr1\nS\ts2\tAC\tLN:i:2\n"));
        assert!(tagged("S\ts1\tSN:Z\tSN:Z:x\n"));
        assert!(!tagged("S\ts1\tSN:Z\n"));
    }
}

// The --walks mode: every path of a base-level GFA cut into pieces filed under
// fixed tiles of each reference's coordinate, written as one walk file per
// reference in walk format 8 (ADR 0010, ADR 0012, ADR 0013): `routes.rs`
// writes a tile's rows, `departures.rs` the departure records, and `units.rs`
// the units, tables and directory. Every line starts with its sequence and the stretch of it the
// line is about. The header unit gives the format, the tile size and the
// options, then the reference, the haplotypes and the holes.

use std::collections::{BTreeSet, HashMap};
use std::fs::{self, File};
use std::io::{BufReader, BufWriter, Read, Write};
use std::path::PathBuf;
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::mpsc::{Receiver, sync_channel};
use std::thread;
use std::time::Instant;

use crate::departures::{self, Departure, End, Holes, Own};
use crate::gaps::{Gaps, n_within, read_gaps, warn_unlisted};
use crate::gfa::{
    GraphHash, blunt_error, collision, haplotype, holds_gap, is_blunt, parse_u64, read_path_name,
    sample, text, w_coordinate,
};
use crate::intern::{FastMap, Interner};
use crate::list_gaps;
use crate::node_ids::{NO_SEGMENT, NodeIds, ZERO_BP, permute};
use crate::routes::{self, PieceRef, Span, Stretch};
use crate::sorter::{Merged, Sorter};
use crate::units::UnitFile;

// Where the runs of N come from: a BED file, or the graph's own segments
pub enum GapList {
    Bed(String),
    Graph,
}

pub struct Options {
    pub refs: Vec<String>,
    pub tile: u64,
    pub sequences: bool,
    pub stay: u64,
    pub budget: routes::Budget,
    // the BED file of the assemblies' runs of N
    pub gaps: Option<GapList>,
    // for a coarse file (coarse.rs): its path, and what its first line states
    pub coarse: Option<(String, String)>,
}

impl Options {
    // What --walks writes given --refs alone, and what `build` writes
    pub fn new(refs: Vec<String>) -> Options {
        Options {
            refs,
            tile: TILE,
            sequences: false,
            stay: 311,
            budget: routes::Budget {
                cost: 1_000_000,
                bytes: 3_000_000,
            },
            gaps: None,
            coarse: None,
        }
    }
}

// The bp of reference in a tile, where --tile gives no other
pub const TILE: u64 = 65536;

const NONE: u32 = u32::MAX;
// Set on a placement taken from a path off the reference: rank 1.
const OFF_REFERENCE: u32 = 1 << 31;

fn push_u64(out: &mut Vec<u8>, mut n: u64) {
    let mut digits = [0u8; 20];
    let mut at = digits.len();
    loop {
        at -= 1;
        digits[at] = b'0' + (n % 10) as u8;
        n /= 10;
        if n == 0 {
            break;
        }
    }
    out.extend_from_slice(&digits[at..]);
}

// Whether --walks reads a segment of this name
pub fn takes_id(bytes: &[u8]) -> bool {
    node_id(bytes).is_ok()
}

fn node_id(bytes: &[u8]) -> Result<u32, String> {
    match parse_u64(bytes, "node id") {
        Ok(id) if bytes.len() > 1 && bytes[0] == b'0' => Err(format!(
            "segment id {} has a leading zero: --walks reads ids as integers and would take it \
             for {id}, which GFA reads as another name",
            text(bytes)
        )),
        Ok(id) if id < u64::from(OFF_REFERENCE) => Ok(id as u32),
        _ => Err(format!(
            "--walks needs integer node ids below 2^31, as vg and Minigraph-Cactus write; {} is not one{}",
            text(bytes),
            if is_rgfa_id(bytes) {
                ". For an rGFA, did you mean `gfa-to-tabix from-gaf`?"
            } else {
                ""
            }
        )),
    }
}

fn is_rgfa_id(bytes: &[u8]) -> bool {
    bytes
        .strip_prefix(b"s")
        .is_some_and(|digits| !digits.is_empty() && digits.iter().all(u8::is_ascii_digit))
}

// A P or W line: the name its rows carry, where the path starts and (on a W
// line) ends on that sequence, and its steps as handles, 2 * id + reverse. A
// P line holds its name as written, from 0, until `settle` reads it.
pub struct PathLine<'a> {
    pub name: Vec<u8>,
    pub start: u64,
    end: Option<u64>,
    steps: &'a [u8],
    walk: bool,
}

// The highest coordinate a walk file states: a reader holding numbers as
// doubles reads every integer up to it exactly
const MAX_COORDINATE: u64 = 1 << 53;

fn past_max(path: &[u8], what: &str, at: u64) -> String {
    format!(
        "path {} {what} at {at}, past 2^53, the highest coordinate a walk file states",
        text(path)
    )
}

// Refuses a name a walk file's line would read as a header or `#unit` line,
// one holding a byte walk format 8 keeps out of a name, a NUL among them,
// which ends a name in the writer's sort, and a W line that starts past the
// highest coordinate, as `settle` does a P line
fn named(path: PathLine) -> Result<Option<PathLine>, String> {
    if path.start > MAX_COORDINATE {
        Err(past_max(&path.name, "starts", path.start))
    } else if path.name.first() == Some(&b'#') {
        Err(format!(
            "path {} starts with #, which marks a walk file's header and unit lines",
            text(&path.name)
        ))
    } else if let Some(byte) = path.name.iter().find(|b| !(0x21..=0x7e).contains(*b)) {
        Err(format!(
            "path {} holds the byte 0x{byte:02X}: a name in a walk file is bytes 0x21 to 0x7E, \
             printable ASCII with no space",
            text(&path.name)
        ))
    } else {
        Ok(Some(path))
    }
}

pub fn path_line(line: &[u8]) -> Result<Option<PathLine<'_>>, String> {
    let mut cols = line.split(|&b| b == b'\t');
    match cols.next() {
        Some(b"W") => {
            let cols: Vec<&[u8]> = cols.take(6).collect();
            if cols.len() < 6 {
                return Err("W line with too few fields".into());
            }
            if let Some(bad) = cols[..2].iter().find(|c| c.contains(&b'#')) {
                Err(format!(
                    "W line sample or haplotype {} holds a #, which PanSN keeps to separate sample, haplotype and contig",
                    text(bad)
                ))
            } else {
                named(PathLine {
                    name: [cols[0], cols[1], cols[2]].join(&b'#'),
                    start: w_coordinate(cols[3], "W line start")?,
                    end: Some(w_coordinate(cols[4], "W line end")?),
                    steps: cols[5],
                    walk: true,
                })
            }
        }
        Some(b"P") => {
            let cols: Vec<&[u8]> = cols.take(3).collect();
            if cols.len() < 2 {
                return Err("P line with too few fields".into());
            }
            if let Some(bad) = cols
                .get(2)
                .and_then(|o| o.split(|&b| b == b',').find(|o| !is_blunt(o)))
            {
                return Err(blunt_error(&format!(
                    "path {} has a non-blunt overlap ({})",
                    text(cols[0]),
                    text(bad)
                )));
            }
            if cols[1].contains(&b';') {
                Err(format!(
                    "path {} has a `;` between steps, a GFA 1.2 jump: it joins two segments no \
                     link joins, over a distance the line doesn't state, so no step after it has \
                     an offset. Split the line at each `;` into P lines named with their starts, \
                     such as name[start]",
                    text(cols[0])
                ))
            } else {
                named(PathLine {
                    name: cols[0].to_vec(),
                    start: 0,
                    end: None,
                    steps: cols[1],
                    walk: false,
                })
            }
        }
        _ => Ok(None),
    }
}

impl PathLine<'_> {
    fn sample(&self) -> &[u8] {
        sample(&self.name)
    }
}

// A P line's path and start, which its name gives once its steps' bp are known,
// refused where it starts past the highest coordinate. The path is the name
// less what was read from its right, so the name is cut short in place.
pub fn settle(mut path: PathLine, bp: u64) -> Result<PathLine, String> {
    if path.walk {
        Ok(path)
    } else {
        let (kept, start) =
            read_path_name(&path.name, bp).map(|(name, start)| (name.len(), start))?;
        path.name.truncate(kept);
        if start > MAX_COORDINATE {
            Err(past_max(&path.name, "starts", start))
        } else {
            Ok(PathLine { start, ..path })
        }
    }
}

pub fn bp_of(handles: &[u32], lengths: &[u32]) -> u64 {
    handles
        .iter()
        .map(|&h| u64::from(lengths[(h >> 1) as usize]))
        .sum()
}

pub fn no_segment(path: &PathLine, id: u32) -> String {
    format!(
        "path {} visits segment {id}, which has no S line",
        text(&path.name)
    )
}

// The line's steps as handles, 2 * index + reverse, a step on a segment of
// 0 bp left out; returns the first id with no S line, where one has none
pub fn parse_steps(
    path: &PathLine,
    nodes: &NodeIds,
    handles: &mut Vec<u32>,
) -> Result<Option<u32>, String> {
    handles.clear();
    let steps = path.steps;
    let bad = |step: &[u8]| {
        format!(
            "path {}: step {} is not an integer node id with an orientation",
            text(&path.name),
            text(step)
        )
    };
    let mut take = |id: u32, reverse: u32| match nodes.index(id) {
        NO_SEGMENT => Some(id),
        ZERO_BP => None,
        index => {
            handles.push(2 * index + reverse);
            None
        }
    };
    if path.walk {
        let mut at = 0;
        while at < steps.len() {
            let reverse = match steps[at] {
                b'>' => 0,
                b'<' => 1,
                _ => return Err(bad(&steps[at..steps.len().min(at + 20)])),
            };
            let end = steps[at + 1..]
                .iter()
                .position(|&b| b == b'>' || b == b'<')
                .map_or(steps.len(), |p| at + 1 + p);
            if let Some(id) = take(node_id(&steps[at + 1..end])?, reverse) {
                return Ok(Some(id));
            }
            at = end;
        }
    } else {
        for step in steps.split(|&b| b == b',') {
            let reverse = match step.last() {
                Some(b'+') => 0,
                Some(b'-') => 1,
                _ if step.is_empty() => continue,
                _ => return Err(bad(step)),
            };
            if let Some(id) = take(node_id(&step[..step.len() - 1])?, reverse) {
                return Ok(Some(id));
            }
        }
    }
    Ok(None)
}

// By node index: its length and, with --sequences, where its bases start in
// `bases`
struct Graph {
    nodes: NodeIds,
    lengths: Vec<u32>,
    sequence_at: Vec<u64>,
    bases: Vec<u8>,
    // with a list of runs of N, whether a segment has an N among its bases or states none
    holds_n: Vec<bool>,
    hash: GraphHash,
}

impl Graph {
    fn sequence(&self, id: usize) -> Option<&[u8]> {
        let at = *self.sequence_at.get(id)? as usize;
        Some(&self.bases[at..at + self.lengths[id] as usize])
    }
}

// Per reference sample, per node: where the node is placed (a name id, with
// OFF_REFERENCE set for rank 1) and its offset there. `path_ends` holds where
// each of the sample's own paths ends, which bounds its chunks even past its
// last first-visited node. `visits` lists every pass of the sample's paths
// over a node they pass more than once, by node, name and offset;
// `visits_of` gives each such node's stretch of it. `holes` gives each of the
// sample's sequences the stretches its lines leave out.
struct Reference {
    sample: Vec<u8>,
    walks: u64,
    placement: Vec<u32>,
    offset: Vec<u64>,
    reverse: Bits,
    revisited: Bits,
    visits: Vec<Visit>,
    visits_of: FastMap<u32, (u32, u32)>,
    path_ends: HashMap<u32, u64>,
    holes: HashMap<u32, Holes>,
    pieces: u64,
    unplaced: u64,
    departures: u64,
    departure_rows: u64,
    haplotypes: BTreeSet<Vec<u8>>,
}

impl Reference {
    fn on_reference(&self, id: usize) -> bool {
        self.placement[id] & OFF_REFERENCE == 0
    }

    // How many times the reference's paths pass node `id`
    fn passes(&self, id: usize) -> u32 {
        match self.visits_of.get(&(id as u32)) {
            Some(&(from, to)) => to - from,
            None => 1,
        }
    }

    fn first_visit(&self, id: usize) -> Visit {
        Visit {
            name: self.placement[id],
            offset: self.offset[id],
            reverse: self.reverse.get(id),
        }
    }

    // The pass over `id` on sequence `name` whose offset lies nearest
    // `expected`, the earlier on a tie; the first visit when that sequence
    // has none.
    fn visit_near(&self, id: usize, name: u32, expected: i64) -> Visit {
        if !self.revisited.get(id) {
            return self.first_visit(id);
        }
        let (from, to) = self.visits_of[&(id as u32)];
        let visits = &self.visits[from as usize..to as usize];
        let lo = visits.partition_point(|v| v.name < name);
        let hi = visits.partition_point(|v| v.name <= name);
        let on = &visits[lo..hi];
        if on.is_empty() {
            return self.first_visit(id);
        }
        let k = on.partition_point(|v| (v.offset as i64) < expected);
        match (k.checked_sub(1).map(|j| on[j]), on.get(k)) {
            (Some(a), Some(b)) if b.offset as i64 - expected < expected - a.offset as i64 => *b,
            (Some(a), _) => a,
            (None, Some(b)) => *b,
            (None, None) => unreachable!(),
        }
    }
}

#[derive(Clone, Copy)]
struct Visit {
    name: u32,
    offset: u64,
    reverse: bool,
}

impl Visit {
    // No pass: a step that is route interior
    const INTERIOR: Visit = Visit {
        name: NONE,
        offset: 0,
        reverse: false,
    };
}

struct Bits(Vec<u64>);

impl Bits {
    fn with_len(n: usize) -> Bits {
        Bits(vec![0; n.div_ceil(64)])
    }

    fn get(&self, i: usize) -> bool {
        self.0[i / 64] >> (i % 64) & 1 == 1
    }

    fn set(&mut self, i: usize) {
        self.0[i / 64] |= 1 << (i % 64);
    }
}

struct RefWalk {
    reference: usize,
    name: u32,
    start: u64,
    handles: Vec<u32>,
}

// Reads (and decompresses) the input on a separate thread, so parsing never
// waits on inflate.
struct Prefetched {
    chunks: Receiver<Result<Vec<u8>, String>>,
    chunk: Vec<u8>,
    at: usize,
}

impl Prefetched {
    fn open(path: &str) -> Prefetched {
        let (sender, chunks) = sync_channel(4);
        let path = path.to_string();
        thread::spawn(move || {
            let mut input = match crate::open_input(&path) {
                Ok(input) => input,
                Err(e) => return drop(sender.send(Err(e))),
            };
            loop {
                let mut chunk = Vec::with_capacity(4 << 20);
                let read = (&mut input)
                    .take(4 << 20)
                    .read_to_end(&mut chunk)
                    .map_err(|e| format!("{path}: {e}"));
                let done = matches!(read, Ok(0) | Err(_));
                if sender.send(read.map(|_| chunk)).is_err() || done {
                    return;
                }
            }
        });
        Prefetched {
            chunks,
            chunk: Vec::new(),
            at: 0,
        }
    }

    // Appends through the next newline, which it drops; false at the end.
    fn line(&mut self, line: &mut Vec<u8>) -> Result<bool, String> {
        line.clear();
        loop {
            if self.at == self.chunk.len() {
                match self.chunks.recv() {
                    Ok(Ok(chunk)) if !chunk.is_empty() => {
                        self.chunk = chunk;
                        self.at = 0;
                    }
                    Ok(Err(e)) => return Err(e),
                    _ => return Ok(!line.is_empty()),
                }
            }
            let rest = &self.chunk[self.at..];
            match rest.iter().position(|&b| b == b'\n') {
                Some(end) => {
                    line.extend_from_slice(&rest[..end]);
                    self.at += end + 1;
                    return Ok(true);
                }
                None => {
                    line.extend_from_slice(rest);
                    self.at = self.chunk.len();
                }
            }
        }
    }
}

pub fn read_lines(
    path: &str,
    mut each: impl FnMut(u64, &[u8]) -> Result<(), String>,
) -> Result<(), String> {
    let mut input = Prefetched::open(path);
    let mut line = Vec::new();
    let mut number = 0u64;
    while input.line(&mut line)? {
        number += 1;
        if line.last() == Some(&b'\r') {
            line.pop();
        }
        each(number, &line).map_err(|e| format!("{path}: line {number}: {e}"))?;
    }
    Ok(())
}

// What the writer reads, twice or three times: a GFA's lines in order, each with
// its number from 1, and the name an error gives them
pub type Each<'a> = dyn FnMut(u64, &[u8]) -> Result<(), String> + 'a;

pub trait Lines {
    fn name(&self) -> &str;
    fn each(&self, each: &mut Each) -> Result<(), String>;

    // Of a departure's `own` bp from `start` on the contig `path`, from one of its lines to
    // another over the reference `sequence`: how many are missing and how many of those are
    // N, where that is known of the lines. A GFA leaves it to be counted: what no line has,
    // and what of that the list of runs has
    fn missing(
        &self,
        _path: &[u8],
        _sequence: &[u8],
        _start: u64,
        _own: u64,
    ) -> Result<Option<(u64, u64)>, String> {
        Ok(None)
    }
}

struct GfaFile<'a>(&'a str);

impl Lines for GfaFile<'_> {
    fn name(&self) -> &str {
        self.0
    }

    fn each(&self, each: &mut Each) -> Result<(), String> {
        read_lines(self.0, each)
    }
}

pub struct Segment<'a> {
    pub id: u32,
    written: &'a [u8],
    // `*` where it states none
    pub bases: &'a [u8],
    pub bp: u32,
}

// Reads an S line
pub fn segment(line: &[u8]) -> Result<Segment<'_>, String> {
    let mut cols = line.split(|&b| b == b'\t').skip(1);
    let (Some(written), Some(bases)) = (cols.next(), cols.next()) else {
        return Err("S line with too few fields".into());
    };
    let id = node_id(written)?;
    let bp = if bases == b"*" {
        cols.filter_map(|tag| tag.strip_prefix(b"LN:i:"))
            .last()
            .map(|ln| parse_u64(ln, "LN tag"))
            .transpose()?
            .ok_or_else(|| {
                format!(
                    "segment {id} has no sequence and no LN:i: tag, so every \
                     node after it on a path would be misplaced"
                )
            })?
    } else {
        bases.len() as u64
    };
    let bp = u32::try_from(bp).map_err(|_| format!("segment {id} is longer than 2^32 − 1 bp"))?;
    Ok(Segment {
        id,
        written,
        bases,
        bp,
    })
}

// Per node, the visiting path whose name sorts first in byte order and where
// that path first reaches the node, so a node's coordinate does not depend on
// the order of the paths in the file.
#[derive(Default)]
struct Stable {
    name: Vec<u32>,
    offset: Vec<u64>,
    // by name id: (the path being visited, whether its name sorts before this one)
    sorts_after: Vec<(u64, bool)>,
    paths: u64,
}

impl Stable {
    fn offer(&mut self, names: &Interner, id: usize, name: u32, offset: u64) {
        let held = self.name[id];
        let better = if held == NONE {
            true
        } else if held == name {
            offset < self.offset[id]
        } else {
            let (path, after) = self.sorts_after[held as usize];
            if path == self.paths {
                after
            } else {
                let after = names[name as usize] < names[held as usize];
                self.sorts_after[held as usize] = (self.paths, after);
                after
            }
        };
        if better {
            self.name[id] = name;
            self.offset[id] = offset;
        }
    }

    // Moves each node's entry from its index to `new[index]`, for `n` nodes
    fn renumber(&mut self, new: &[u32], n: usize) {
        self.name.resize(n, NONE);
        self.offset.resize(n, 0);
        self.name = permute(&self.name, new);
        self.offset = permute(&self.offset, new);
    }

    // Returns where the path ends.
    fn visit(
        &mut self,
        names: &Interner,
        name: u32,
        start: u64,
        ids: &[u32],
        lengths: &[u32],
    ) -> u64 {
        if self.name.len() < lengths.len() {
            self.name.resize(lengths.len(), NONE);
            self.offset.resize(lengths.len(), 0);
        }
        if self.sorts_after.len() < names.len() {
            self.sorts_after.resize(names.len(), (0, false));
        }
        self.paths += 1;
        let mut offset = start;
        for &id in ids {
            let id = id as usize;
            self.offer(names, id, name, offset);
            offset = offset.saturating_add(u64::from(lengths[id]));
        }
        offset
    }
}

// A W or P line with steps: its name id and the stretch of its contig it
// covers.
struct Record {
    name: u32,
    start: u64,
    end: u64,
}

// Refuses a W line whose end column disagrees with its steps, and a line
// that ends past the highest coordinate.
fn record(path: &PathLine, name: u32, end: u64) -> Result<Record, String> {
    match path.end {
        Some(stated) if stated != end => Err(format!(
            "path {} ends at {stated}, but its steps from {} end at {end}",
            text(&path.name),
            path.start
        )),
        _ if end > MAX_COORDINATE => Err(past_max(&path.name, "ends", end)),
        _ => Ok(Record {
            name,
            start: path.start,
            end,
        }),
    }
}

// Pass 1: node lengths (and sequences), every reference sample's paths,
// which give each node they visit a reference coordinate, every path's claim
// on the nodes off the references, and the record of every path with steps,
// in file order. Segments are numbered densely in id order, and one of 0 bp
// is no node: its steps leave every path. A path left with no steps is
// checked and then skipped: it names no sequence and has no record.
fn first_pass(
    gfa: &dyn Lines,
    options: &Options,
    gaps: &Gaps,
    names: &mut Interner,
) -> Result<(Graph, Vec<Reference>, Vec<Record>), String> {
    let mut nodes = NodeIds::default();
    let mut hash = GraphHash::default();
    let mut lengths: Vec<u32> = Vec::new();
    let mut sequence_at: Vec<u64> = Vec::new();
    let mut bases = Vec::new();
    let mut holds_n: Vec<bool> = Vec::new();
    // without a list, the segments that hold a gap
    let mut unlisted: Vec<u32> = Vec::new();
    let mut ref_walks: Vec<RefWalk> = Vec::new();
    let mut handles = Vec::new();
    let mut ids = Vec::new();
    // in the order their lines appear, and by sample whether a line has steps
    let mut samples = Interner::default();
    let mut stepped: Vec<bool> = Vec::new();
    let mut stable = Stable::default();
    // each line with steps, whole, to refuse two that overlap
    let mut lines: Vec<Record> = Vec::new();
    let reference_of = |sample: &[u8]| options.refs.iter().position(|r| r.as_bytes() == sample);
    // the lines of paths that reach a node before its S line, visited once
    // every segment is numbered
    let mut deferred: Vec<u64> = Vec::new();
    gfa.each(&mut |number, line| {
        match line.first() {
            Some(b'S') if line.get(1) == Some(&b'\t') => {
                let Segment {
                    id,
                    written,
                    bases: sequence,
                    bp: length,
                } = segment(line)?;
                if !nodes.add(id, length == 0) {
                    return Err(format!("segment {id} has two S lines"));
                }
                hash.add(written, Some(u64::from(length)));
                if length > 0 {
                    lengths.push(length);
                    if !gaps.is_empty() {
                        let has_n = || sequence.iter().any(|b| matches!(b, b'N' | b'n'));
                        holds_n.push(sequence == b"*" || has_n());
                    } else if holds_gap(sequence) {
                        unlisted.push(lengths.len() as u32 - 1);
                    }
                    if options.sequences {
                        if sequence == b"*" {
                            return Err(format!(
                                "segment {id} has no bases, so --sequences can't write them"
                            ));
                        }
                        sequence_at.push(bases.len() as u64);
                        bases.extend_from_slice(sequence);
                    }
                }
            }
            Some(b'L') if line.get(1) == Some(&b'\t') => {
                let cols: Vec<&[u8]> = line.split(|&b| b == b'\t').skip(1).take(5).collect();
                if cols.len() < 4 {
                    return Err("L line with too few fields".into());
                }
                if cols.len() > 4 && !is_blunt(cols[4]) {
                    return Err(blunt_error(&format!(
                        "link {}->{} has a non-blunt overlap ({})",
                        text(cols[0]),
                        text(cols[2]),
                        text(cols[4])
                    )));
                }
            }
            Some(b'W' | b'P') if line.get(1) == Some(&b'\t') => {
                let Some(path) = path_line(line)? else {
                    return Ok(());
                };
                let unknown = parse_steps(&path, &nodes, &mut handles)?;
                if unknown.is_some() && !path.walk {
                    deferred.push(number);
                } else {
                    let path = settle(path, bp_of(&handles, &lengths))?;
                    if unknown.is_none() && handles.is_empty() {
                        record(&path, NONE, path.start)?;
                    } else {
                        let sample = samples.id(path.sample()) as usize;
                        stepped.resize(samples.len(), false);
                        let name = names.id(&path.name);
                        if unknown.is_none() {
                            stepped[sample] = true;
                            ids.clear();
                            ids.extend(handles.iter().map(|h| h >> 1));
                            let end = stable.visit(names, name, path.start, &ids, &lengths);
                            lines.push(record(&path, name, end)?);
                            if let Some(reference) = reference_of(path.sample()) {
                                ref_walks.push(RefWalk {
                                    reference,
                                    name,
                                    start: path.start,
                                    handles: handles.clone(),
                                });
                            }
                        } else {
                            deferred.push(number);
                        }
                    }
                }
            }
            _ => {}
        }
        Ok(())
    })?;
    if lengths.is_empty() {
        return Err(format!("{}: no S lines of more than 0 bp", gfa.name()));
    }
    let new = nodes.sort();
    lengths = permute(&lengths, &new);
    if options.sequences {
        sequence_at = permute(&sequence_at, &new);
    }
    stable.renumber(&new, lengths.len());
    for walk in &mut ref_walks {
        for h in &mut walk.handles {
            *h = 2 * new[(*h >> 1) as usize] + (*h & 1);
        }
    }
    if !gaps.is_empty() {
        holds_n = permute(&holds_n, &new);
    }
    for segment in &mut unlisted {
        *segment = new[*segment as usize];
    }
    if !deferred.is_empty() {
        let mut next = deferred.iter().peekable();
        gfa.each(&mut |number, line| {
            if next.next_if(|&&n| n == number).is_none() {
                return Ok(());
            }
            let Some(path) = path_line(line)? else {
                return Ok(());
            };
            if let Some(id) = parse_steps(&path, &nodes, &mut handles)? {
                return Err(no_segment(&path, id));
            }
            let path = settle(path, bp_of(&handles, &lengths))?;
            if handles.is_empty() {
                record(&path, NONE, path.start)?;
            } else {
                let name = names.id(&path.name);
                let sample = samples.id(path.sample()) as usize;
                stepped.resize(samples.len(), false);
                stepped[sample] = true;
                ids.clear();
                ids.extend(handles.iter().map(|h| h >> 1));
                let end = stable.visit(names, name, path.start, &ids, &lengths);
                if let Some(reference) = reference_of(path.sample()) {
                    ref_walks.push(RefWalk {
                        reference,
                        name,
                        start: path.start,
                        handles: handles.clone(),
                    });
                }
                lines.push(record(&path, name, end)?);
            }
            Ok(())
        })?;
    }
    let mut walks = vec![0u64; options.refs.len()];
    for walk in &ref_walks {
        walks[walk.reference] += 1;
    }
    for (reference, count) in walks.iter().enumerate() {
        if *count == 0 {
            let have: Vec<&Vec<u8>> = samples
                .iter()
                .zip(&stepped)
                .filter(|&(_, &s)| s)
                .map(|(s, _)| s)
                .collect();
            let shown: Vec<String> = have.iter().take(20).map(|s| text(s)).collect();
            let more = match have.len().saturating_sub(20) {
                0 => String::new(),
                n => format!(" and {n} more"),
            };
            return Err(if have.is_empty() {
                format!(
                    "--refs {} matches no path's sample: the GFA has no P or W line with steps",
                    options.refs[reference]
                )
            } else {
                format!(
                    "--refs {} matches no path's sample; have: {}{more}",
                    options.refs[reference],
                    shown.join(", ")
                )
            });
        }
    }

    let count = lengths.len();
    let mut references: Vec<Reference> = options
        .refs
        .iter()
        .zip(&walks)
        .map(|(sample, &walks)| Reference {
            sample: sample.as_bytes().to_vec(),
            walks,
            placement: vec![NONE; count],
            offset: vec![0; count],
            reverse: Bits::with_len(count),
            revisited: Bits::with_len(count),
            visits: Vec::new(),
            visits_of: FastMap::default(),
            path_ends: HashMap::new(),
            holes: HashMap::new(),
            pieces: 0,
            unplaced: 0,
            departures: 0,
            departure_rows: 0,
            haplotypes: BTreeSet::new(),
        })
        .collect();
    let mut on_reference: Vec<Stable> = options.refs.iter().map(|_| Stable::default()).collect();
    // by reference, then sequence: the stretches its lines cover
    let mut covers: Vec<HashMap<u32, Vec<(u64, u64)>>> =
        options.refs.iter().map(|_| HashMap::new()).collect();
    for walk in &ref_walks {
        ids.clear();
        ids.extend(walk.handles.iter().map(|h| h >> 1));
        on_reference[walk.reference].visit(names, walk.name, walk.start, &ids, &lengths);
        let length: u64 = ids.iter().map(|&id| u64::from(lengths[id as usize])).sum();
        covers[walk.reference]
            .entry(walk.name)
            .or_default()
            .push((walk.start, walk.start + length));
        let end = references[walk.reference]
            .path_ends
            .entry(walk.name)
            .or_default();
        *end = (*end).max(walk.start + length);
    }
    for (reference, covers) in references.iter_mut().zip(covers) {
        reference.holes = covers
            .into_iter()
            .map(|(name, cover)| (name, Holes::between(cover)))
            .collect();
    }
    for (reference, best) in references.iter_mut().zip(&on_reference) {
        for (id, &name) in best.name.iter().enumerate() {
            if name != NONE {
                reference.placement[id] = name;
                reference.offset[id] = best.offset[id];
            }
        }
        for (id, &name) in stable.name.iter().enumerate() {
            if name != NONE && reference.placement[id] == NONE {
                reference.placement[id] = name | OFF_REFERENCE;
                reference.offset[id] = stable.offset[id];
            }
        }
    }
    for (r, reference) in references.iter_mut().enumerate() {
        index_visits(
            reference,
            ref_walks.iter().filter(|w| w.reference == r),
            &lengths,
        );
    }
    unlisted.retain(|&id| !references.iter().any(|r| r.on_reference(id as usize)));
    if !unlisted.is_empty() {
        eprintln!(
            "{} segments off the reference hold a run of 10 N or more, a gap in an assembly: a viewer draws the \
             reference across one as deleted, unless --gaps has the list `gfa-to-tabix gaps` writes",
            unlisted.len()
        );
    }
    Ok((
        Graph {
            nodes,
            lengths,
            sequence_at,
            bases,
            holds_n,
            hash,
        },
        references,
        lines,
    ))
}

// Notes each first visit's strand, and every pass over the nodes the
// sample's paths pass more than once.
fn index_visits<'a>(
    reference: &mut Reference,
    walks: impl Iterator<Item = &'a RefWalk> + Clone,
    lengths: &[u32],
) {
    let mut passes = vec![0u8; reference.placement.len()];
    for walk in walks.clone() {
        for &h in &walk.handles {
            let n = &mut passes[(h >> 1) as usize];
            *n = n.saturating_add(1);
        }
    }
    let mut visits = Vec::new();
    for walk in walks {
        let mut offset = walk.start;
        for &h in &walk.handles {
            let id = (h >> 1) as usize;
            let visit = Visit {
                name: walk.name,
                offset,
                reverse: h & 1 == 1,
            };
            if visit.reverse
                && visit.name == reference.placement[id]
                && visit.offset == reference.offset[id]
            {
                reference.reverse.set(id);
            }
            if passes[id] > 1 {
                reference.revisited.set(id);
                visits.push((id as u32, visit));
            }
            offset += u64::from(lengths[id]);
        }
    }
    visits.sort_unstable_by_key(|&(id, v)| (id, v.name, v.offset));
    for (k, &(id, _)) in visits.iter().enumerate() {
        let k = k as u32;
        reference.visits_of.entry(id).or_insert((k, k)).1 = k + 1;
    }
    reference.visits = visits.into_iter().map(|(_, v)| v).collect();
}

// The chunks every reference sequence is cut into, numbered in the order the
// files are sorted: by sequence name in byte order, then by start.
struct Chunks {
    size: u64,
    // by name id: the number of a reference sequence's first chunk, the
    // reference it belongs to, and where it ends
    first: Vec<u32>,
    owner: Vec<u32>,
    end: Vec<u64>,
    // by chunk number: (name id, start)
    starts: Vec<(u32, u64)>,
}

impl Chunks {
    // `ends` maps a reference sequence's name id to (its reference, its end).
    fn new(size: u64, ends: &HashMap<u32, (u32, u64)>, names: &Interner) -> Result<Chunks, String> {
        let mut sequences: Vec<(&[u8], u32, u32, u64)> = ends
            .iter()
            .map(|(&name, &(owner, end))| (names[name as usize].as_slice(), name, owner, end))
            .collect();
        sequences.sort_unstable();
        let mut first = vec![NONE; names.len()];
        let mut owner = vec![NONE; names.len()];
        let mut ends = vec![0; names.len()];
        let mut starts = Vec::new();
        let count: u64 = sequences
            .iter()
            .map(|&(_, _, _, end)| end.div_ceil(size))
            .sum();
        let past = sequences
            .iter()
            .find(|&&(_, _, _, end)| end.div_ceil(size) * size > MAX_COORDINATE);
        if let Some(&(name, _, _, end)) = past {
            Err(format!(
                "reference sequence {} ends at {end}, and its last tile of {size} bp ends past 2^53, the highest coordinate a walk file states",
                text(name)
            ))
        } else if count >= u64::from(NONE) {
            Err("more than 2^32 tiles; use a larger --tile".into())
        } else {
            for (_, name, reference, end) in sequences {
                first[name as usize] = starts.len() as u32;
                owner[name as usize] = reference;
                ends[name as usize] = end;
                for c in 0..end.div_ceil(size) {
                    starts.push((name, c * size));
                }
            }
            Ok(Chunks {
                size,
                first,
                owner,
                end: ends,
                starts,
            })
        }
    }

    fn of(&self, name: u32, offset: u64) -> u32 {
        self.first[name as usize] + (offset / self.size) as u32
    }

    fn outside(&self, chunk: u32, pass: &[Visit]) -> Option<usize> {
        pass.iter()
            .position(|v| v.name != NONE && self.of(v.name, v.offset) != chunk)
    }
}

// A record's first and last steps on one reference sequence S, as a rejoin
// and a leave, and its own sequence for S before the first and after the
// last, which the departures across the contig's records and at its ends
// take up, with the tiles of S that hold its steps
struct RecordEnds {
    first: End,
    last: End,
    lead: Own,
    tail: Own,
    lead_tiles: Vec<u64>,
    tail_tiles: Vec<u64>,
}

// The record after one on its contig, NONE for the last.
#[derive(Clone, Copy)]
struct Link {
    next: u32,
}

struct Builder<'a> {
    options: &'a Options,
    gaps: &'a Gaps,
    // the steps on a gap, which no line has, and how many of their bases are not N
    left_out: (u64, u64),
    graph: Graph,
    names: Interner,
    chunks: Chunks,
    references: Vec<Reference>,
    rows: Sorter,
    // departure rows, keyed by the first chunk of their sequence, and how
    // many each sequence has
    departures: Sorter,
    departure_lines: HashMap<u32, u64>,
    // each line cut, or part of one, and by reference, then (its record, sequence name
    // id), its ends
    records: Vec<Record>,
    ends: Vec<FastMap<(u32, u32), RecordEnds>>,
    paths: u64,
    steps: u64,
    // by reference: whether the line being cut visits one of its nodes
    placed: Vec<bool>,
    handles: Vec<u32>,
    // by step, and one past the last: where it starts on the path
    before: Vec<u64>,
    chunk_of: Vec<u32>,
    // by step of a path off the reference: the reference pass a step on a
    // reference node takes; name NONE for route interior
    pass: Vec<Visit>,
    positions: Vec<u64>,
    pieces: Vec<(usize, usize)>,
}

impl Builder<'_> {
    fn path(&mut self, path: PathLine) -> Result<(), String> {
        let mut handles = std::mem::take(&mut self.handles);
        let result = match parse_steps(&path, &self.graph.nodes, &mut handles) {
            Ok(None) => settle(path, bp_of(&handles, &self.graph.lengths))
                .and_then(|path| self.cut_line(path, &handles)),
            Ok(Some(id)) => Err(no_segment(&path, id)),
            Err(e) => Err(e),
        };
        self.handles = handles;
        result
    }

    fn cut_line(&mut self, path: PathLine, handles: &[u32]) -> Result<(), String> {
        if handles.is_empty() {
            return Ok(());
        }
        self.paths += 1;
        self.steps += handles.len() as u64;
        self.placed.fill(false);
        self.cut_at_gaps(path, handles)?;
        for (reference, placed) in self.references.iter_mut().zip(&self.placed) {
            reference.unplaced += u64::from(!placed);
        }
        Ok(())
    }

    // Cuts a line for each file. In the file of its own sample, where that is a
    // reference, it is whole, since its steps place every other's. In any other it ends
    // at each step on a listed run of N of its contig that the graph holds as N, or on a
    // segment that states no bases, and what is between two of those is a line of its
    // own. A walk made from an alignment can step a segment with bases of its own there,
    // and goes on
    fn cut_at_gaps(&mut self, mut path: PathLine, handles: &[u32]) -> Result<(), String> {
        if self.references.iter().any(|r| r.sample == path.sample()) {
            self.cut_path(&path, handles, true)?;
            if self.references.len() == 1 {
                return Ok(());
            }
        }
        let gaps = self.gaps;
        let runs = gaps.get(&path.name);
        let (mut from, mut at) = (0, path.start);
        for (step, &h) in handles.iter().enumerate() {
            let node = (h >> 1) as usize;
            let end = at + u64::from(self.graph.lengths[node]);
            if let Some(runs) = runs.filter(|_| self.graph.holds_n[node]) {
                let n = n_within(runs, at as i64, end as i64) as u64;
                if n > 0 {
                    self.cut_path(&path, &handles[from..step], false)?;
                    (from, path.start) = (step + 1, end);
                    self.left_out.0 += 1;
                    self.left_out.1 += end - at - n;
                }
            }
            at = end;
        }
        self.cut_path(&path, &handles[from..], false)
    }

    // Cuts a line into pieces, for the file of its own sample or for every other
    fn cut_path(&mut self, path: &PathLine, handles: &[u32], own_file: bool) -> Result<(), String> {
        self.before.clear();
        let mut offset = 0u64;
        for &h in handles {
            self.before.push(offset);
            offset += u64::from(self.graph.lengths[(h >> 1) as usize]);
        }
        self.before.push(offset);
        if handles.is_empty() {
            return Ok(());
        }
        let name = self.names.get(&path.name);
        let name = name.expect("the first pass named every path");
        let record = self.records.len() as u32;
        if !own_file {
            self.records.push(Record {
                name,
                start: path.start,
                end: path.start + offset,
            });
        }
        for r in 0..self.references.len() {
            let own = (self.references[r].sample == path.sample()).then_some((name, path.start));
            if own.is_some() != own_file {
                continue;
            }
            if !self.assign_chunks(r, handles, own) {
                continue;
            }
            self.placed[r] = true;
            if own.is_none() {
                let haplotypes = &mut self.references[r].haplotypes;
                let name = haplotype(&path.name);
                if !haplotypes.contains(name) {
                    haplotypes.insert(name.to_vec());
                }
            }
            self.cut_pieces();
            self.references[r].pieces += self.pieces.len() as u64;
            let pieces = std::mem::take(&mut self.pieces);
            let mut result = self.write_pieces(r, path, handles, &pieces);
            if own.is_none() && result.is_ok() {
                result = self.record_departures(r, path, handles, record, &pieces);
            }
            self.pieces = pieces;
            result?;
        }
        Ok(())
    }

    // Gives every step the chunk its piece is filed under: a reference step
    // its node's, any other step the last reference step's before it (the
    // first reference step's for those that lead). On one of the reference's
    // own paths, `own` (its name id and start), a step takes the chunk that
    // holds its offset. On any other path, a step on a node the reference
    // passes more than once takes the pass `visits_along` picks, and `pass`
    // keeps every step's. False when the path visits no node of the
    // reference.
    fn assign_chunks(&mut self, r: usize, handles: &[u32], own: Option<(u32, u64)>) -> bool {
        let reference = &self.references[r];
        self.chunk_of.clear();
        self.chunk_of.resize(handles.len(), NONE);
        match own {
            Some((name, start)) => {
                for (i, &h) in handles.iter().enumerate() {
                    if reference.on_reference((h >> 1) as usize) {
                        self.chunk_of[i] = self.chunks.of(name, start + self.before[i]);
                    }
                }
            }
            None => {
                let chunks = &self.chunks;
                let chunk_of = &mut self.chunk_of;
                let pass = &mut self.pass;
                pass.clear();
                pass.resize(handles.len(), Visit::INTERIOR);
                visits_along(
                    &Along {
                        reference,
                        handles,
                        before: &self.before,
                        lengths: &self.graph.lengths,
                    },
                    |i, v| {
                        chunk_of[i] = chunks.of(v.name, v.offset);
                        pass[i] = v;
                    },
                );
            }
        }
        let Some(first) = self.chunk_of.iter().copied().find(|&c| c != NONE) else {
            return false;
        };
        let mut current = first;
        for chunk in self.chunk_of.iter_mut() {
            if *chunk == NONE {
                *chunk = current;
            } else {
                current = *chunk;
            }
        }
        if own.is_none() && self.options.stay > 0 {
            stay_home(
                &mut self.chunk_of,
                &mut self.pass,
                &Along {
                    reference,
                    handles,
                    before: &self.before,
                    lengths: &self.graph.lengths,
                },
                &self.chunks,
                self.options.stay,
            );
        }
        true
    }

    // A piece runs while the chunk stays the same.
    fn cut_pieces(&mut self) {
        self.pieces.clear();
        let n = self.chunk_of.len();
        let mut from = 0;
        for i in 1..=n {
            if i == n || self.chunk_of[i] != self.chunk_of[i - 1] {
                self.pieces.push((from, i));
                from = i;
            }
        }
    }

    fn write_pieces(
        &mut self,
        r: usize,
        path: &PathLine,
        handles: &[u32],
        pieces: &[(usize, usize)],
    ) -> Result<(), String> {
        let reference = self.references[r].sample == path.sample();
        self.positions.clear();
        if !reference {
            self.positions.extend(self.pass.iter().map(|v| {
                if v.name == NONE {
                    routes::OFF
                } else {
                    v.offset
                }
            }));
        }
        for (k, &(a, b)) in pieces.iter().enumerate() {
            let chunk = self.chunk_of[a];
            if !reference && let Some(i) = self.chunks.outside(chunk, &self.pass[a..b]) {
                let v = self.pass[a + i];
                let (name, start) = self.chunks.starts[chunk as usize];
                Err(format!(
                    "writer integrity: {} step {} is placed at {}:{}, outside the tile at {}:{start} its piece is filed under",
                    text(&path.name),
                    a + i,
                    text(&self.names[v.name as usize]),
                    v.offset,
                    text(&self.names[name as usize]),
                ))?;
            }
            let before = &self.before;
            let positions = if reference {
                &[][..]
            } else {
                &self.positions[a..b]
            };
            self.rows.push(chunk, |out| {
                PieceRef {
                    reference,
                    name: &path.name,
                    frag: path.start,
                    offset: path.start + before[a],
                    piece: k as u32,
                    handles: &handles[a..b],
                    positions,
                }
                .write(out)
            })?;
        }
        Ok(())
    }

    // Files a departure for each pair of consecutive steps of a path on one
    // reference sequence that are not adjacent there and lie in different
    // pieces; a reader computes one inside a piece from its walk row. Keeps
    // each sequence's first and last steps in `ends` for the departures
    // across the contig's records.
    fn record_departures(
        &mut self,
        r: usize,
        path: &PathLine,
        handles: &[u32],
        record: u32,
        pieces: &[(usize, usize)],
    ) -> Result<(), String> {
        let n = handles.len();
        let lengths = &self.graph.lengths;
        let length = |i: usize| u64::from(lengths[(handles[i] >> 1) as usize]);
        let (pass, before) = (&self.pass, &self.before);
        let reference = &self.references[r];
        let end = |i: usize, leave: bool| {
            let passes = reference.passes((handles[i] >> 1) as usize);
            step_end(handles[i], pass[i], length(i), passes, leave)
        };
        let own = |from: usize, to: usize| Own {
            bp: before[to] - before[from],
            missing: 0,
            n: 0,
        };
        let (chunk_of, chunks) = (&self.chunk_of, &self.chunks);
        let tiles_of = |s: u32, steps: std::ops::Range<usize>| {
            let mut tiles: Vec<u64> = Vec::new();
            for k in steps {
                let (name, start) = chunks.starts[chunk_of[k] as usize];
                if name == s && !tiles.contains(&start) {
                    tiles.push(start);
                }
            }
            tiles
        };
        // by sequence: its first and last steps so far
        let mut on: Vec<(u32, usize, usize)> = Vec::new();
        let mut filed = (0, 0);
        let mut piece = 0;
        for j in (0..n).filter(|&j| pass[j].name != NONE) {
            while pieces[piece].1 <= j {
                piece += 1;
            }
            let s = pass[j].name;
            match on.iter_mut().find(|(name, _, _)| *name == s) {
                Some((_, _, last)) => {
                    let i = *last;
                    if i < pieces[piece].0 {
                        let (leave, rejoin) = (end(i, true), end(j, false));
                        let between = own(i + 1, j);
                        if !reference.holes[&s].adjacent(between.bp, &leave, &rejoin) {
                            let own_tiles = tiles_of(s, i + 1..j);
                            let departure = Departure {
                                path: &path.name,
                                hap_start: path.start + before[i + 1],
                                own: between,
                                leave,
                                rejoin,
                                own_tiles: &own_tiles,
                            };
                            let lines = departure.file(
                                self.chunks.first[s as usize],
                                self.chunks.size,
                                &mut self.departures,
                            )?;
                            filed = (filed.0 + 1, filed.1 + lines);
                            *self.departure_lines.entry(s).or_default() += lines;
                        }
                    }
                    *last = j;
                }
                None => on.push((s, j, j)),
            }
        }
        let ends = &mut self.ends[r];
        for (s, first, last) in on {
            ends.insert(
                (record, s),
                RecordEnds {
                    first: end(first, false),
                    last: end(last, true),
                    lead: own(0, first),
                    tail: own(last + 1, n),
                    lead_tiles: tiles_of(s, 0..first),
                    tail_tiles: tiles_of(s, last + 1..n),
                },
            );
        }
        let reference = &mut self.references[r];
        reference.departures += filed.0;
        reference.departure_rows += filed.1;
        Ok(())
    }

    // Files the departures across each contig's records, from a record's last
    // step on a reference sequence to the next record's first step there.
    fn record_contig_departures(&mut self, lines: &dyn Lines) -> Result<(), String> {
        let records = &self.records;
        let links = &link_records(records, &self.names)?;
        for r in 0..self.references.len() {
            let ends = std::mem::take(&mut self.ends[r]);
            let mut filed = (0, 0);
            for (&(k, s), here) in &ends {
                let record = &records[k as usize];
                let name = self.names[record.name as usize].as_slice();
                let runs = self.gaps.get(name).map_or(&[][..], Vec::as_slice);
                let (next, between) =
                    contig_after(records, links, k, runs, |j| ends.contains_key(&(j, s)));
                if next != NONE {
                    let there = &ends[&(next, s)];
                    let hap_start = record.end - here.tail.bp;
                    let mut own = here.tail + between + there.lead;
                    let seq = self.names[s as usize].as_slice();
                    if let Some((missing, n)) = lines.missing(name, seq, hap_start, own.bp)? {
                        (own.missing, own.n) = (missing, n);
                    }

                    if !self.references[r].holes[&s].adjacent(own.bp, &here.last, &there.first) {
                        let mut own_tiles = here.tail_tiles.clone();
                        own_tiles.extend(
                            there
                                .lead_tiles
                                .iter()
                                .filter(|t| !here.tail_tiles.contains(t)),
                        );
                        let departure = Departure {
                            path: &self.names[record.name as usize],
                            hap_start,
                            own,
                            leave: here.last,
                            rejoin: there.first,
                            own_tiles: &own_tiles,
                        };
                        let lines = departure.file(
                            self.chunks.first[s as usize],
                            self.chunks.size,
                            &mut self.departures,
                        )?;
                        filed = (filed.0 + 1, filed.1 + lines);
                        *self.departure_lines.entry(s).or_default() += lines;
                    }
                }
            }
            let reference = &mut self.references[r];
            reference.departures += filed.0;
            reference.departure_rows += filed.1;
        }
        Ok(())
    }
}

// One end of a departure: the step `handle`, of `length` bp, on the pass
// `at` of the reference's `passes` over its node, as the leave or the rejoin
fn step_end(handle: u32, at: Visit, length: u64, passes: u32, leave: bool) -> End {
    let against = (handle & 1 == 1) != at.reverse;
    End {
        bp: if against == leave {
            at.offset
        } else {
            at.offset + length
        },
        against,
        node: (at.offset, at.offset + length),
        passes,
    }
}

// The nearest record after record `k` on its contig with a step on S, NONE
// for none, and the contig's own sequence for S between the two: the records
// between, which have no step on S, and the gaps between the records, which
// no line covers, with how many of those are in `runs`, the contig's runs of N.
// `on_s` says whether a record has a step on S.
fn contig_after(
    records: &[Record],
    links: &[Link],
    k: u32,
    runs: &[(i64, i64)],
    on_s: impl Fn(u32) -> bool,
) -> (u32, Own) {
    let between = |from: u32, to: u32| {
        let (start, end) = (records[from as usize].end, records[to as usize].start);
        Own {
            bp: end - start,
            missing: end - start,
            // coordinates are checked against MAX_COORDINATE
            n: n_within(runs, start as i64, end as i64) as u64,
        }
    };
    let mut own = Own::default();
    let mut edge = k;
    let mut at = links[k as usize].next;
    while at != NONE && !on_s(at) {
        let record = &records[at as usize];
        own = own
            + between(edge, at)
            + Own {
                bp: record.end - record.start,
                ..Own::default()
            };
        edge = at;
        at = links[at as usize].next;
    }
    if at != NONE {
        own = own + between(edge, at);
    }
    (at, own)
}

// A path's steps against a reference, for placing them on its passes
struct Along<'a> {
    reference: &'a Reference,
    handles: &'a [u32],
    before: &'a [u64],
    lengths: &'a [u32],
}

impl Along<'_> {
    fn id(&self, i: usize) -> usize {
        (self.handles[i] >> 1) as usize
    }

    fn on(&self, i: usize) -> bool {
        self.reference.on_reference(self.id(i))
    }

    fn length(&self, i: usize) -> i64 {
        i64::from(self.lengths[self.id(i)])
    }

    // The offset step `j` takes from step `i` on the pass `at`: as far along
    // the reference as the path has gone between them, in the direction their
    // strands agree on
    fn predict(&self, i: usize, at: Visit, j: usize) -> i64 {
        let gone = self.before[j] as i64 - self.before[i] as i64;
        if (self.handles[i] & 1 == 1) == at.reverse {
            at.offset as i64 + gone
        } else {
            at.offset as i64 + self.length(i) - gone - self.length(j)
        }
    }
}

// Keeps a run of steps away from the current piece's chunk, its home, in
// that chunk when the path comes back to it, the run spends at most `stay`
// bp on reference nodes and holds no node the reference passes once, and
// each of its steps on a node the home chunk's R holds has a pass there
// within `stay` bp of where `visits_along` predicts it from the run's
// previous placed step. Such a step moves to the nearest such pass, and a
// step on a node the home chunk's R lacks becomes route interior. Any other
// run moves the piece on to the run's first chunk.
fn stay_home(chunk_of: &mut [u32], pass: &mut [Visit], along: &Along, chunks: &Chunks, stay: u64) {
    let n = chunk_of.len();
    let mut home = chunk_of[0];
    let mut i = 1;
    let mut moves: Vec<(usize, Visit)> = Vec::new();
    while i < n {
        if chunk_of[i] == home {
            i += 1;
        } else {
            let mut content = 0;
            let mut once = false;
            let mut j = i;
            while j < n && chunk_of[j] != home && content <= stay {
                if along.on(j) {
                    content += along.length(j) as u64;
                    once |= !along.reference.revisited.get(along.id(j));
                }
                j += 1;
            }
            let returns = j < n && chunk_of[j] == home && content <= stay && !once;
            if returns && rehome(&mut moves, pass, along, chunks, home, i..j, stay) {
                for &(k, v) in &moves {
                    pass[k] = v;
                }
                chunk_of[i..j].fill(home);
                i = j;
            } else {
                home = chunk_of[i];
                i += 1;
            }
        }
    }
}

// The pass in chunk `home` each placed step of `run` moves to, INTERIOR for
// one on a node the chunk's R lacks, into `moves`; false where a step's
// nearest pass there lies more than `stay` bp from where the run's previous
// placed step predicts it
fn rehome(
    moves: &mut Vec<(usize, Visit)>,
    pass: &[Visit],
    along: &Along,
    chunks: &Chunks,
    home: u32,
    run: std::ops::Range<usize>,
    stay: u64,
) -> bool {
    moves.clear();
    let (name, start) = chunks.starts[home as usize];
    let reference = along.reference;
    let mut previous = (0..run.start)
        .rev()
        .find(|&k| pass[k].name != NONE)
        .map(|k| (k, pass[k]));
    run.filter(|&k| pass[k].name != NONE).all(|k| {
        let (from, to) = reference.visits_of[&(along.id(k) as u32)];
        let visits = &reference.visits[from as usize..to as usize];
        let lo = visits.partition_point(|v| (v.name, v.offset) < (name, start));
        let hi = visits.partition_point(|v| (v.name, v.offset) < (name, start + chunks.size));
        let here = &visits[lo..hi];
        if here.is_empty() {
            moves.push((k, Visit::INTERIOR));
            true
        } else {
            let nearest = previous.map(|(p, at)| {
                let expected = along.predict(p, at, k);
                let distance = |v: &Visit| (v.offset as i64 - expected).unsigned_abs();
                let nearest = *here
                    .iter()
                    .min_by_key(|v| distance(v))
                    .expect("a pass in the home tile");
                (nearest, distance(&nearest))
            });
            match nearest {
                Some((nearest, distance)) if distance <= stay => {
                    moves.push((k, nearest));
                    previous = Some((k, nearest));
                    true
                }
                _ => false,
            }
        }
    })
}

// Calls `place` with the reference pass each reference step of a path takes.
// A node the reference passes once has one. For a node it passes more than
// once, the path's last placed step predicts an offset, as far along the
// reference as the path has gone since, in the direction their strands agree
// on, and the pass nearest it wins. Placing starts at the path's first step
// on a node the reference passes once and runs outward both ways, so a path
// that follows the reference through a collapsed tandem repeat takes each
// copy in turn.
fn visits_along(along: &Along, mut place: impl FnMut(usize, Visit)) {
    let (reference, n) = (along.reference, along.handles.len());
    let anchor = (0..n)
        .find(|&i| along.on(i) && !reference.revisited.get(along.id(i)))
        .or_else(|| (0..n).find(|&i| along.on(i)));
    if let Some(anchor) = anchor {
        let start = reference.first_visit(along.id(anchor));
        place(anchor, start);
        let mut from = |order: &mut dyn Iterator<Item = usize>| {
            let (mut i, mut at) = (anchor, start);
            for j in order.filter(|&j| along.on(j)) {
                at = reference.visit_near(along.id(j), at.name, along.predict(i, at, j));
                i = j;
                place(j, at);
            }
        };
        from(&mut (anchor + 1..n));
        from(&mut (0..anchor).rev());
    }
}

// Chains the records of each contig in start order, refusing two that start
// at the same place or overlap.
fn link_records(records: &[Record], names: &Interner) -> Result<Vec<Link>, String> {
    let mut order: Vec<u32> = (0..records.len() as u32).collect();
    order.sort_unstable_by_key(|&i| (records[i as usize].name, records[i as usize].start));
    let mut links = vec![Link { next: NONE }; records.len()];
    for pair in order.windows(2) {
        let (a, b) = (&records[pair[0] as usize], &records[pair[1] as usize]);
        if a.name != b.name {
            continue;
        }
        let name = &names[a.name as usize];
        if let Some(refusal) = collision(name, (a.start, a.end), (b.start, b.end)) {
            return Err(refusal);
        }
        links[pair[0] as usize].next = pair[1];
    }
    Ok(links)
}

struct TempDir(PathBuf);

impl Drop for TempDir {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

const SORT_BUDGET: usize = 512 << 20;
const DEPARTURE_SORT_BUDGET: usize = 128 << 20;

// A tile's or a detail record's lines, each starting with the sequence and
// its piece's span, or for a ref, nodes or route row the unit's extent: from
// the first base its ref rows' stretches cover to the last, or in a detail
// record, which has no ref rows, its pieces' spans. Fails where a piece's
// span leaves the extent.
struct Unit {
    extent: Span,
    text: Vec<u8>,
    lines: u64,
}

fn unit_of(seq: &[u8], rows: &[(Stretch, &[u8])]) -> Result<Unit, String> {
    let union = |of: fn(Stretch) -> Option<Span>| {
        rows.iter()
            .filter_map(|&(stretch, _)| of(stretch))
            .reduce(|(a, b), (c, d)| (a.min(c), b.max(d)))
    };
    let extent = union(|s| match s {
        Stretch::Ref(span) => Some(span),
        _ => None,
    })
    .or_else(|| {
        union(|s| match s {
            Stretch::Piece(span) => Some(span),
            _ => None,
        })
    })
    .ok_or("a unit with no step on the reference")?;
    let outside = rows.iter().find_map(|&(stretch, _)| match stretch {
        Stretch::Piece((a, b)) if a < extent.0 || b > extent.1 => Some((a, b)),
        _ => None,
    });
    match outside {
        Some((a, b)) => Err(format!(
            "the writer broke its guarantee that every line lies within its unit's extent {}-{}: a row at {a}-{b}",
            extent.0, extent.1
        )),
        None => {
            let mut text = Vec::new();
            for &(stretch, row) in rows {
                let (a, b) = match stretch {
                    Stretch::Piece(span) => span,
                    Stretch::Ref(_) | Stretch::Dictionary => extent,
                };
                text.extend_from_slice(seq);
                text.push(b'\t');
                push_u64(&mut text, a);
                text.push(b'\t');
                push_u64(&mut text, b);
                text.push(b'\t');
                text.extend_from_slice(row);
            }
            Ok(Unit {
                extent,
                text,
                lines: rows.len() as u64,
            })
        }
    }
}

// The detail records and blocks units of the sequence being written, held on
// disk until its tiles and departure blocks are written: each as its tile's
// start, its number there or `BLOCKS`, its extent and its lines
struct Details {
    file: BufWriter<File>,
    path: PathBuf,
}

const BLOCKS: u64 = u64::MAX;

impl Details {
    fn create(dir: &std::path::Path, n: usize) -> Result<Details, String> {
        let path = dir.join(format!("details{n}"));
        let file = File::create(&path).map_err(|e| format!("{}: {e}", path.display()))?;
        Ok(Details {
            file: BufWriter::new(file),
            path,
        })
    }

    fn add(&mut self, start: u64, k: u64, unit: &Unit) -> Result<(), String> {
        let path = &self.path;
        let io = |e: std::io::Error| format!("{}: {e}", path.display());
        let (lo, hi) = unit.extent;
        for n in [start, k, lo, hi, unit.lines, unit.text.len() as u64] {
            self.file.write_all(&n.to_le_bytes()).map_err(io)?;
        }
        self.file.write_all(&unit.text).map_err(io)
    }

    // Writes the held records as `detail` units of `seq`, each named by its
    // tile's start and its number there, and as `blocks` units named by their
    // tile's start, and empties the file. Returns how many lines they hold.
    fn flush(&mut self, seq: &[u8], out: &mut UnitFile) -> Result<u64, String> {
        let path = &self.path;
        let io = |e: std::io::Error| format!("{}: {e}", path.display());
        self.file.flush().map_err(io)?;
        let mut reader = BufReader::new(File::open(path).map_err(io)?);
        let (mut word, mut text) = ([0u8; 8], Vec::new());
        let mut lines = 0;
        let mut read_u64 = |reader: &mut BufReader<File>| -> Result<Option<u64>, String> {
            match reader.read_exact(&mut word) {
                Ok(()) => Ok(Some(u64::from_le_bytes(word))),
                Err(e) if e.kind() == std::io::ErrorKind::UnexpectedEof => Ok(None),
                Err(e) => Err(io(e)),
            }
        };
        while let Some(start) = read_u64(&mut reader)? {
            let mut next = || -> Result<u64, String> {
                read_u64(&mut reader)?.ok_or_else(|| "a detail record ends early".into())
            };
            let (k, lo, hi, count, len) = (next()?, next()?, next()?, next()?, next()?);
            text.resize(len as usize, 0);
            reader.read_exact(&mut text).map_err(io)?;
            if k == BLOCKS {
                out.begin(seq, (lo, hi), "blocks", &start.to_string())?;
            } else {
                out.begin(seq, (lo, hi), "detail", &format!("{start}:{k}"))?;
            }
            out.write(&text)?;
            out.end()?;
            lines += count;
        }
        self.file = BufWriter::new(File::create(path).map_err(io)?);
        Ok(lines)
    }
}

// One reference's walk file as the units reach it
struct Output {
    file: UnitFile,
    path: String,
    lines: u64,
    counts: routes::Counts,
    details: Details,
}

// The walk files, written in file order: each reference sequence's tiles
// with its departure blocks between them by start, a tile before the blocks
// that start with it, then its detail records, each tile's followed by its
// blocks unit, then its table. Each
// departure line written must overlap its block, which must be one of its
// cover's, and must not repeat there, and a sequence must get as many as
// its records' covers hold, so every record is in every block of its cover.
struct Outputs<'a> {
    outputs: Vec<Output>,
    departures: Merged,
    departure_lines: HashMap<u32, u64>,
    written: u64,
    chunks: &'a Chunks,
    names: &'a Interner,
    // every reference sequence in file order, and how many are written
    sequences: Vec<u32>,
    done: usize,
}

impl Outputs<'_> {
    // Writes the departure blocks of sequence `name` that start before `until`
    fn departures(&mut self, name: u32, until: u64) -> Result<(), String> {
        let key = self.chunks.first[name as usize];
        let seq = &self.names[name as usize];
        let out = &mut self.outputs[self.chunks.owner[name as usize] as usize];
        let mut open = None;
        let mut line = Vec::new();
        let mut previous = Vec::new();
        while let Some((k, row)) = self.departures.peek()
            && k == key
            && departures::unfile(row).block.0 < until
        {
            let filed = departures::unfile(row);
            let ((start, size), (lo, hi)) = (filed.block, filed.extent);
            let mut covered = false;
            departures::cover(lo, hi, self.chunks.size, |at, s| {
                covered |= (at, s) == (start, size);
            });
            let overlaps = lo < start + size && hi > start;
            if !(covered && overlaps && row != previous.as_slice()) {
                Err(format!(
                    "the writer broke its guarantee that a departure line overlaps each block of its cover, once: {}",
                    String::from_utf8_lossy(filed.body)
                ))?;
            }
            previous.clear();
            previous.extend_from_slice(row);
            if open != Some(filed.block) {
                if open.is_some() {
                    out.file.end()?;
                }
                out.file
                    .begin(seq, (start, start + size), "departures", ".")?;
                open = Some(filed.block);
            }
            line.clear();
            line.extend_from_slice(seq);
            line.push(b'\t');
            push_u64(&mut line, lo);
            line.push(b'\t');
            push_u64(&mut line, hi);
            line.push(b'\t');
            line.extend_from_slice(filed.body);
            line.push(b'\n');
            out.file.write(&line)?;
            out.lines += 1;
            self.written += 1;
            self.departures.advance()?;
        }
        if open.is_some() {
            out.file.end()?;
        }
        Ok(())
    }

    // Ends every sequence before `name` in file order, or every one left
    fn close_before(&mut self, name: Option<u32>) -> Result<(), String> {
        while let Some(&s) = self.sequences.get(self.done)
            && Some(s) != name
        {
            self.departures(s, u64::MAX)?;
            if self.written != self.departure_lines.get(&s).copied().unwrap_or(0) {
                Err(format!(
                    "{}: the writer broke its guarantee that every departure record is in every block of its cover",
                    text(&self.names[s as usize])
                ))?;
            }
            self.written = 0;
            let seq = &self.names[s as usize];
            let out = &mut self.outputs[self.chunks.owner[s as usize] as usize];
            out.lines += out.details.flush(seq, &mut out.file)?;
            out.file.table(seq, self.chunks.end[s as usize])?;
            self.done += 1;
        }
        Ok(())
    }

    fn tile(
        &mut self,
        chunk: u32,
        tile: &Unit,
        details: &[Unit],
        blocks: Option<&Unit>,
    ) -> Result<(), String> {
        let (name, start) = self.chunks.starts[chunk as usize];
        self.close_before(Some(name))?;
        self.departures(name, start)?;
        let seq = &self.names[name as usize];
        let out = &mut self.outputs[self.chunks.owner[name as usize] as usize];
        out.file
            .begin(seq, tile.extent, "tile", &start.to_string())?;
        out.file.write(&tile.text)?;
        out.file.end()?;
        out.lines += tile.lines;
        for (k, record) in details.iter().enumerate() {
            out.details.add(start, k as u64, record)?;
        }
        blocks.map_or(Ok(()), |unit| out.details.add(start, BLOCKS, unit))
    }

    // Returns each file's path, lines, counts and units
    fn finish(mut self) -> Result<Vec<(String, u64, routes::Counts, u64)>, String> {
        self.close_before(None)?;
        if self.departures.peek().is_some() {
            Err("departure lines of no reference sequence are left unwritten".into())
        } else {
            self.outputs
                .into_iter()
                .map(|out| Ok((out.path, out.lines, out.counts, out.file.finish()?)))
                .collect()
        }
    }
}

// The process's peak resident memory in GiB, where /proc says
fn peak_memory() -> Option<f64> {
    let status = fs::read_to_string("/proc/self/status").ok()?;
    let line = status.lines().find(|l| l.starts_with("VmHWM:"))?;
    let kb: f64 = line.split_whitespace().nth(1)?.parse().ok()?;
    Some(kb / (1 << 20) as f64)
}

pub fn run(gfa: &str, prefix: &str, options: &Options) -> Result<(), String> {
    if gfa == "-" {
        return Err("--walks reads the GFA more than once, so it needs a file, not stdin".into());
    }
    let gaps = match &options.gaps {
        Some(GapList::Bed(path)) => read_gaps(path)?,
        Some(GapList::Graph) => list_gaps::of(gfa)?,
        None => Gaps::new(),
    };
    write(&GfaFile(gfa), &gaps, prefix, options)
}

// The coarse file `path` of the graph `lines`. It has no abridged rows: every walk is
// short enough to read
pub fn write_coarse(
    lines: &dyn Lines,
    reference: &str,
    path: &str,
    states: &str,
) -> Result<(), String> {
    let options = Options {
        stay: 0,
        budget: routes::Budget { cost: 0, bytes: 0 },
        coarse: Some((path.to_string(), states.to_string())),
        ..Options::new(vec![reference.to_string()])
    };
    write(lines, &Gaps::new(), path, &options)
}

// The walk files of a graph read from `gfa`, whose assemblies' runs of N are `gaps`
fn write(gfa: &dyn Lines, gaps: &Gaps, prefix: &str, options: &Options) -> Result<(), String> {
    let clock = Instant::now();
    let elapsed = || {
        format!(
            "[{:6.1} s{}]",
            clock.elapsed().as_secs_f64(),
            peak_memory().map_or(String::new(), |gib| format!(", {gib:.1} GiB peak"))
        )
    };
    let mut names = Interner::default();
    let (graph, references, lines) = first_pass(gfa, options, gaps, &mut names)?;
    link_records(&lines, &names)?;
    if let Some(GapList::Bed(path)) = &options.gaps {
        if !gaps.keys().any(|name| names.get(name).is_some()) {
            return Err(format!("{path}: names no contig of the GFA"));
        }
        // a reference's own runs end none of its lines but in another's file
        let whole =
            |name: &[u8]| options.refs.len() == 1 && sample(name) == options.refs[0].as_bytes();
        let contigs = lines.iter().map(|r| names[r.name as usize].as_slice());
        warn_unlisted(path, gaps, contigs.filter(|name| !whole(name)));
    }
    let mut ends: HashMap<u32, (u32, u64)> = HashMap::new();
    for (r, reference) in references.iter().enumerate() {
        let mut extend = |name: u32, end: u64| {
            let held = ends.entry(name).or_insert((r as u32, 0));
            held.1 = held.1.max(end);
        };
        let mut on = 0;
        for (id, &placement) in reference.placement.iter().enumerate() {
            if reference.on_reference(id) {
                on += 1;
                extend(
                    placement,
                    reference.offset[id] + u64::from(graph.lengths[id]),
                );
            }
        }
        for (&name, &end) in &reference.path_ends {
            extend(name, end);
        }
        eprintln!(
            "{} reference {}: {} paths, {on} nodes",
            elapsed(),
            text(&reference.sample),
            reference.walks
        );
    }
    let chunks = Chunks::new(options.tile, &ends, &names)?;

    let temp = TempDir(PathBuf::from(format!(
        "{prefix}.walks-tmp-{}",
        std::process::id()
    )));
    fs::create_dir_all(&temp.0).map_err(|e| format!("{}: {e}", temp.0.display()))?;
    let mut builder = Builder {
        options,
        gaps,
        left_out: (0, 0),
        graph,
        names,
        chunks,
        references,
        rows: Sorter::new(&temp.0, "rows", SORT_BUDGET),
        departures: Sorter::new(&temp.0, "departures", DEPARTURE_SORT_BUDGET),
        departure_lines: HashMap::new(),
        records: Vec::new(),
        ends: options.refs.iter().map(|_| FastMap::default()).collect(),
        paths: 0,
        steps: 0,
        placed: vec![false; options.refs.len()],
        handles: Vec::new(),
        before: Vec::new(),
        chunk_of: Vec::new(),
        pass: Vec::new(),
        positions: Vec::new(),
        pieces: Vec::new(),
    };
    gfa.each(&mut |_, line| match line.first() {
        Some(b'W' | b'P') if line.get(1) == Some(&b'\t') => match path_line(line)? {
            Some(path) => builder.path(path),
            None => Ok(()),
        },
        _ => Ok(()),
    })?;
    builder.record_contig_departures(gfa)?;
    eprintln!(
        "{} {} paths, {} steps",
        elapsed(),
        builder.paths,
        builder.steps
    );
    if builder.left_out.0 > 0 {
        eprintln!(
            "{} steps on a run of N left out, where their line ends: {} bp of them are not N",
            builder.left_out.0, builder.left_out.1
        );
    }
    for reference in &builder.references {
        eprintln!(
            "{}: {} pieces, {} departure records in {} rows, {} paths visit no {} node and are left out",
            text(&reference.sample),
            reference.pieces,
            reference.departures,
            reference.departure_rows,
            reference.unplaced,
            text(&reference.sample)
        );
    }

    let Builder {
        graph,
        names,
        chunks,
        references,
        rows,
        departures,
        departure_lines,
        ..
    } = builder;
    let threads = thread::available_parallelism().map_or(4, |n| n.get());
    // the runs of N read, without which a departure that states none says nothing
    let runs_read = match gaps.values().map(Vec::len).sum::<usize>() {
        0 => String::new(),
        n => format!("\tnRuns:i:{n}"),
    };
    let mut outputs = Vec::with_capacity(references.len());
    for reference in &references {
        let first = match &options.coarse {
            Some((_, states)) => format!(
                "#coarse-walks\trows:i:8\ttile:i:{}\trevisited:i:{}\t{states}",
                chunks.size,
                reference.visits_of.len()
            ),
            None => format!(
                "#walks\tformat:i:8\ttile:i:{}\trevisited:i:{}\tstay:i:{}\tabridge:i:{}\tabridgebytes:i:{}\tgraph:Z:{}\tleftout:i:{}{runs_read}",
                chunks.size,
                reference.visits_of.len(),
                options.stay,
                options.budget.cost,
                options.budget.bytes,
                graph.hash,
                reference.unplaced
            ),
        };
        let path = match &options.coarse {
            Some((path, _)) => path.clone(),
            None => format!("{prefix}.{}.walks.gz", text(&reference.sample)),
        };
        let mut header = format!("{first}\n#reference\t{}\n", text(&reference.sample)).into_bytes();
        for name in &reference.haplotypes {
            header.extend_from_slice(b"#haplotype\t");
            header.extend_from_slice(name);
            header.push(b'\n');
        }
        let mut holes: Vec<(&[u8], u64, u64)> = reference
            .holes
            .iter()
            .flat_map(|(&name, holes)| {
                let name = names[name as usize].as_slice();
                holes
                    .spans()
                    .iter()
                    .map(move |&(start, end)| (name, start, end))
            })
            .collect();
        holes.sort_unstable();
        for (name, start, end) in holes {
            header.extend_from_slice(b"#hole\t");
            header.extend_from_slice(name);
            header.extend_from_slice(format!("\t{start}\t{end}\n").as_bytes());
        }
        let file = UnitFile::create(&path, &header, threads)?;
        let details = Details::create(&temp.0, outputs.len())?;
        outputs.push(Output {
            file,
            path,
            lines: 0,
            counts: routes::Counts::default(),
            details,
        });
    }
    let mut sequences: Vec<u32> = chunks.starts.iter().map(|&(name, _)| name).collect();
    sequences.dedup();
    let mut outputs = Outputs {
        outputs,
        departures: departures.merged()?,
        departure_lines,
        written: 0,
        chunks: &chunks,
        names: &names,
        sequences,
        done: 0,
    };
    let sequence_of = |id: usize| graph.sequence(id);
    let sequence = options.sequences.then_some(&sequence_of);
    // Tiles encode in parallel, a batch at a time, and are written in order.
    type Encoded = Result<(Unit, Vec<Unit>, Option<Unit>, routes::Counts), String>;
    let encode = |chunk: u32, raw: &[Vec<u8>]| -> Encoded {
        let (name, _) = chunks.starts[chunk as usize];
        let reference = &references[chunks.owner[name as usize] as usize];
        let seq = &names[name as usize];
        let (mut lines, mut ends) = (Vec::new(), Vec::new());
        let mut counts = routes::Counts::default();
        let mut moved = routes::Moved::default();
        routes::write_chunk(
            raw,
            routes::Nodes {
                lengths: &graph.lengths,
                ids: graph.nodes.ids(),
                passes: &|id| reference.passes(id),
            },
            sequence,
            options.budget,
            &mut counts,
            &mut |stretch, rest| {
                lines.extend_from_slice(rest);
                ends.push((stretch, lines.len()));
                Ok(())
            },
            &mut moved,
        )?;
        let mut from = 0;
        let rows: Vec<(Stretch, &[u8])> = ends
            .iter()
            .map(|&(stretch, end)| {
                let row = &lines[from..end];
                from = end;
                (stretch, row)
            })
            .collect();
        let tile = unit_of(seq, &rows)?;
        let unit = |record: &Vec<routes::Row>| {
            let rows: Vec<(Stretch, &[u8])> = record
                .iter()
                .map(|(span, row)| (*span, row.as_slice()))
                .collect();
            unit_of(seq, &rows)
        };
        let details = moved.details.iter().map(unit).collect::<Result<_, _>>()?;
        let blocks = (!moved.blocks.is_empty())
            .then(|| unit(&moved.blocks))
            .transpose()?;
        Ok((tile, details, blocks, counts))
    };
    let mut write_batch = |batch: &mut Vec<(u32, Vec<Vec<u8>>)>| -> Result<(), String> {
        let next = AtomicUsize::new(0);
        let encoded: Vec<Mutex<Option<Encoded>>> = batch.iter().map(|_| Mutex::new(None)).collect();
        thread::scope(|scope| {
            for _ in 0..threads.min(batch.len()) {
                scope.spawn(|| {
                    loop {
                        let k = next.fetch_add(1, Ordering::Relaxed);
                        let Some((chunk, raw)) = batch.get(k) else {
                            break;
                        };
                        *encoded[k].lock().unwrap() = Some(encode(*chunk, raw));
                    }
                });
            }
        });
        for ((chunk, _), slot) in batch.iter().zip(encoded) {
            let (name, start) = chunks.starts[*chunk as usize];
            let (tile, details, blocks, counts) = slot
                .into_inner()
                .unwrap()
                .expect("every tile of the batch is encoded")
                .map_err(|e| format!("{}:{start}: {e}", text(&names[name as usize])))?;
            outputs.outputs[chunks.owner[name as usize] as usize].counts += counts;
            outputs.tile(*chunk, &tile, &details, blocks.as_ref())?;
        }
        batch.clear();
        Ok(())
    };
    let batch_size = 4 * threads;
    let mut batch: Vec<(u32, Vec<Vec<u8>>)> = Vec::new();
    rows.merge(|chunk, rest| {
        if batch.last().is_none_or(|(c, _)| *c != chunk) {
            if batch.len() == batch_size {
                write_batch(&mut batch)?;
            }
            batch.push((chunk, Vec::new()));
        }
        batch
            .last_mut()
            .expect("a tile is open")
            .1
            .push(rest.to_vec());
        Ok(())
    })?;
    write_batch(&mut batch)?;
    for (path, lines, counts, units) in outputs.finish()? {
        eprintln!(
            "{} {lines} lines in {units} units -> {path} (+ .idx): {} routes, {} walk rows, {} copies named; {} paths abridged to {} detail walk rows",
            elapsed(),
            counts.routes,
            counts.walks,
            counts.copies,
            counts.abridged,
            counts.detail_walks
        );
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{Chunks, DEPARTURE_SORT_BUDGET, SORT_BUDGET, Visit};
    use crate::intern::Interner;
    use std::collections::HashMap;

    fn visit(name: u32, offset: u64) -> Visit {
        Visit {
            name,
            offset,
            reverse: false,
        }
    }

    #[test]
    fn a_step_placed_in_another_tile_is_found() {
        let mut names = Interner::default();
        let chr1 = names.id(b"chr1");
        let chr2 = names.id(b"chr2");
        let ends = HashMap::from([(chr1, (0, 2500)), (chr2, (0, 1500))]);
        let chunks = Chunks::new(1000, &ends, &names).unwrap();
        let tile = chunks.of(chr1, 1200);
        let inside = [visit(chr1, 1000), Visit::INTERIOR, visit(chr1, 1999)];
        assert_eq!(chunks.outside(tile, &inside), None);
        assert_eq!(
            chunks.outside(tile, &[visit(chr1, 1500), visit(chr1, 2000)]),
            Some(1)
        );
        assert_eq!(chunks.outside(tile, &[visit(chr2, 1200)]), Some(0));
    }

    #[test]
    fn the_sorts_wait_in_512_and_128_mb() {
        assert_eq!(SORT_BUDGET, 512 << 20);
        assert_eq!(DEPARTURE_SORT_BUDGET, 128 << 20);
    }
}

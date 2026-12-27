// gfa-to-tabix coarse: a walk file's coarse file (docs/adr/0026), read from the walk
// file alone. Each walk loses its small, isolated changes (simplify.rs), the
// reference's nodes are merged between the places where a walk still leaves it, and
// the walk writer (walks.rs) writes the graph that makes, from memory. Its first
// line has a word of its own, so a reader that does not know it refuses the file:
// it is no graph's, holds made-up changes under `--below`, and folds at that or more.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs::File;
use std::thread;

use crate::runs::{Part, Sequence, table};
use crate::simplify::{APART, Counts, Walk, simplify};
use crate::walk_file::{Table, WalkFile, cols, in_order, number};
use crate::walks::{self, Each, Lines};

// The most bp of a merged reference node. A reader draws the whole of a node its
// window touches, so one of megabases would draw them for a window of a few kb
const LONGEST: i64 = 8192;

pub struct Options {
    pub below: u64,
}

// One reference sequence's nodes in the coarse graph: the bounds of each, as places
// among the source's nodes, and the id before the first
struct Merged {
    name: String,
    offsets: Vec<i64>,
    cuts: Vec<u32>,
    before: u64,
    // the first of its places on a scale over all sequences, from 1
    place: u64,
}

impl Merged {
    fn new(name: &str, offsets: Vec<i64>, parts: &[Part]) -> Merged {
        let nodes = offsets.len() - 1;
        let mut cut = vec![false; nodes + 1];
        cut[0] = true;
        cut[nodes] = true;
        for s in parts.iter().flat_map(|p| &p.walk.stretches) {
            cut[s.from as usize] = true;
            cut[s.to as usize] = true;
        }
        let mut last = 0;
        for k in 1..=nodes {
            // the bound before one that would make a node too long
            if offsets[k] - offsets[last] > LONGEST && last < k - 1 {
                cut[k - 1] = true;
                last = k - 1;
            }
            if cut[k] {
                last = k;
            }
        }
        let cuts = (0..=nodes).filter(|&k| cut[k]).map(|k| k as u32).collect();
        Merged {
            name: name.to_string(),
            offsets,
            cuts,
            before: 0,
            place: 0,
        }
    }

    fn len(&self) -> u64 {
        self.cuts.len() as u64 - 1
    }

    // The ids of the nodes between two places, first and last
    fn ids(&self, from: u32, to: u32) -> (u64, u64) {
        let id = |place: u32| {
            self.before
                + self
                    .cuts
                    .binary_search(&place)
                    .expect("a walk's end is cut") as u64
        };
        (id(from) + 1, id(to))
    }
}

// A line of the coarse graph: its parts in order, each on a sequence
struct Line {
    path: Vec<u8>,
    start: u64,
    end: u64,
    parts: Vec<(usize, Walk)>,
}

// The coarse graph, as the GFA lines the walk writer reads
struct Coarse {
    source: String,
    sequences: Vec<Merged>,
    lines: Vec<Line>,
    // own sequence, by the places it lies between and its bp, and the bp of each
    // in the order of their ids, from `own`
    ids: HashMap<(u64, u64, i64), u64>,
    lengths: Vec<i64>,
    own: u64,
    // bases of lines the source left out, as lines of a node of their own
    fill: Vec<(Vec<u8>, u64, u64)>,
}

const START: u64 = 0;
const END: u64 = u64::MAX;

impl Coarse {
    // Calls `own` with each of a line's stretches of own sequence, as the places it
    // lies between, its bp and whether it is read from the greater to the lesser, and
    // `read` with each stretch of reference, in order
    fn walk(
        &self,
        line: &Line,
        mut own: impl FnMut(u64, u64, i64, bool),
        mut read: impl FnMut(u64, u64, bool),
    ) {
        let (mut before, mut bp) = (START, 0);
        for (k, walk) in &line.parts {
            let on = &self.sequences[*k];
            bp += walk.lead;
            for s in &walk.stretches {
                bp += s.own;
                let place = |node: u32| on.place + u64::from(node);
                let (into, out) = if s.reverse {
                    (place(s.to), place(s.from))
                } else {
                    (place(s.from), place(s.to))
                };
                if bp > 0 {
                    // at one place, an insertion's, the strand says which way it is read
                    own(
                        before,
                        into,
                        bp,
                        before > into || before == into && s.reverse,
                    );
                }
                let (first, last) = on.ids(s.from, s.to);
                read(first, last, s.reverse);
                (before, bp) = (out, 0);
            }
            bp += walk.tail;
        }
        if bp > 0 {
            own(before, END, bp, false);
        }
    }

    fn number(&mut self) {
        let mut ids = HashMap::new();
        let mut lengths = Vec::new();
        for line in &self.lines {
            self.walk(
                line,
                |a, b, bp, _| {
                    ids.entry((a.min(b), a.max(b), bp)).or_insert_with(|| {
                        lengths.push(bp);
                        self.own + lengths.len() as u64
                    });
                },
                |_, _, _| {},
            );
        }
        (self.ids, self.lengths) = (ids, lengths);
    }
}

// A P or W line's start: its name and, for a W line, its coordinates
fn named(out: &mut Vec<u8>, path: &[u8], start: u64, end: u64) -> bool {
    let parts: Vec<&[u8]> = path.splitn(3, |&b| b == b'#').collect();
    if let [sample, haplotype, contig] = parts[..] {
        for field in [b"W".as_slice(), sample, haplotype, contig] {
            out.extend_from_slice(field);
            out.push(b'\t');
        }
        out.extend_from_slice(format!("{start}\t{end}\t").as_bytes());
        true
    } else {
        out.extend_from_slice(b"P\t");
        out.extend_from_slice(path);
        out.extend_from_slice(format!("[{start}]\t").as_bytes());
        false
    }
}

// Writes a step after those of the line so far
fn step(out: &mut Vec<u8>, is_w: bool, id: u64, reverse: bool) {
    if is_w {
        out.push(if reverse { b'<' } else { b'>' });
        out.extend_from_slice(id.to_string().as_bytes());
    } else {
        if out.last() != Some(&b'\t') {
            out.push(b',');
        }
        out.extend_from_slice(id.to_string().as_bytes());
        out.push(if reverse { b'-' } else { b'+' });
    }
}

impl Lines for Coarse {
    fn name(&self) -> &str {
        &self.source
    }

    fn each(&self, each: &mut Each) -> Result<(), String> {
        let mut number = 0;
        let mut send = |line: &[u8]| {
            number += 1;
            each(number, line)
        };
        let segment = |id: u64, bp: i64| format!("S\t{id}\t*\tLN:i:{bp}").into_bytes();
        for on in &self.sequences {
            for (k, ends) in on.cuts.windows(2).enumerate() {
                let bp = on.offsets[ends[1] as usize] - on.offsets[ends[0] as usize];
                send(&segment(on.before + k as u64 + 1, bp))?;
            }
        }
        for (k, &bp) in self.lengths.iter().enumerate() {
            send(&segment(self.own + k as u64 + 1, bp))?;
        }
        let filled = self.own + self.lengths.len() as u64;
        for (k, (_, start, end)) in self.fill.iter().enumerate() {
            send(&segment(filled + k as u64 + 1, (end - start) as i64))?;
        }
        let mut out = Vec::new();
        let mut finish = |out: &mut Vec<u8>, is_w: bool| {
            if !is_w {
                out.extend_from_slice(b"\t*");
            }
            let sent = send(out);
            out.clear();
            sent
        };
        for on in &self.sequences {
            let ends = [on.offsets[0], on.offsets[on.offsets.len() - 1]];
            let is_w = named(&mut out, on.name.as_bytes(), ends[0] as u64, ends[1] as u64);
            for k in 1..=on.len() {
                step(&mut out, is_w, on.before + k, false);
            }
            finish(&mut out, is_w)?;
        }
        for line in &self.lines {
            let is_w = named(&mut out, &line.path, line.start, line.end);
            let steps = std::cell::RefCell::new(&mut out);
            self.walk(
                line,
                |a, b, bp, reverse| {
                    let id = self.ids[&(a.min(b), a.max(b), bp)];
                    step(&mut steps.borrow_mut(), is_w, id, reverse);
                },
                |first, last, reverse| {
                    let mut steps = steps.borrow_mut();
                    if reverse {
                        (first..=last)
                            .rev()
                            .for_each(|id| step(&mut steps, is_w, id, true));
                    } else {
                        (first..=last).for_each(|id| step(&mut steps, is_w, id, false));
                    }
                },
            );
            finish(&mut out, is_w)?;
        }
        for (k, (path, start, end)) in self.fill.iter().enumerate() {
            let is_w = named(&mut out, path, *start, *end);
            step(&mut out, is_w, filled + k as u64 + 1, false);
            finish(&mut out, is_w)?;
        }
        Ok(())
    }
}

// The departures over bases the walk file has no line for: by path and where on the
// contig each starts, how many of them no path of the source's graph has, the most
// where several start there
type Missing = HashMap<Vec<u8>, HashMap<u64, u64>>;

fn missing(
    walks: &WalkFile,
    name: &str,
    table: &Table,
    missing: &mut Missing,
) -> Result<(), String> {
    let mut file = File::open(&walks.path).map_err(|e| format!("{}: {e}", walks.path))?;
    for bin in table.of_kind("departures") {
        let what = format!("{}: {name} departures {}", walks.path, bin.start);
        for line in walks.unit(&mut file, name, bin)?.split(|&b| b == b'\n') {
            let c = cols(line);
            if c.len() > 12 && c[3] == b"departure" {
                let bp = number(c[7], &what)?;
                if bp > 0 {
                    let starts = missing.entry(c[4].to_vec()).or_default();
                    let held = starts.entry(number(c[5], &what)?).or_default();
                    *held = bp.max(*held);
                }
            }
        }
    }
    Ok(())
}

// A line for the bases between two of a contig's lines that are on lines the source
// left out for reaching no reference, so that they do not read as missing here
fn filled(lines: &[Line], missing: &Missing) -> Vec<(Vec<u8>, u64, u64)> {
    let mut by_path: BTreeMap<&[u8], Vec<&Line>> = BTreeMap::new();
    for line in lines {
        by_path.entry(&line.path).or_default().push(line);
    }
    let mut out = Vec::new();
    for (path, mut held) in by_path {
        held.sort_unstable_by_key(|l| l.start);
        let starts = missing.get(path);
        for pair in held.windows(2) {
            let tail = pair[0].parts.last().map_or(0, |(_, walk)| walk.tail) as u64;
            let from = pair[0].end - tail;
            let between = pair[1].start.saturating_sub(pair[0].end);
            // with no departure over them, every base between is on a line left out
            let no_path = starts.and_then(|s| s.get(&from)).copied().unwrap_or(0);
            let bp = between - no_path.min(between);
            if bp > 0 {
                out.push((path.to_vec(), pair[0].end, pair[0].end + bp));
            }
        }
    }
    out
}

// Each line's parts, with the number of the sequence each is on, by its path and the
// start of the line
type Held = BTreeMap<(Vec<u8>, u64), Vec<(usize, Part)>>;

fn refuse(walks: &WalkFile) -> Result<(), String> {
    if walks.runs_of_n {
        return Err(format!(
            "{}: it states the gaps in its assemblies, nRuns:i:, which a coarse file does not \
             carry yet",
            walks.path
        ));
    }
    if !walks.holes.is_empty() {
        return Err(format!(
            "{}: its reference has holes: a coarse file is not written of one yet",
            walks.path
        ));
    }
    Ok(())
}

pub fn run(path: &str, options: &Options) -> Result<(), String> {
    let walks = WalkFile::open(
        path,
        "A coarse file is written only of a walk file whose reference passes every node once \
         (ADR 0026)",
    )?;
    refuse(&walks)?;
    let threads = thread::available_parallelism().map_or(4, |n| n.get());
    let mut file = File::open(path).map_err(|e| format!("{path}: {e}"))?;
    let mut counts = Counts::default();
    let mut held: Held = BTreeMap::new();
    let mut sequences = Vec::new();
    let mut gaps = Missing::new();
    let mut greatest = 0;
    let references: HashSet<&[u8]> = walks.sequences.iter().map(|s| s.0.as_bytes()).collect();
    for (k, (name, _, _)) in walks.sequences.iter().enumerate() {
        let table = table(&walks, &mut file, k)?;
        let sequence = Sequence::read(&walks, name, &table, threads)?;
        let done = in_order(path, sequence.len(), threads, |_, k| {
            let mut part = sequence.part(k)?;
            let mut counts = Counts::default();
            let bp = part.walk.bp(&sequence.offsets);
            part.walk = simplify(
                &part.walk,
                &sequence.offsets,
                options.below as i64,
                &mut counts,
            );
            if part.walk.bp(&sequence.offsets) != bp || bp as u64 != part.end - part.start {
                return Err(format!(
                    "path {} from {} is not as long simplified as it was",
                    String::from_utf8_lossy(&part.path),
                    part.start
                ));
            }
            Ok((part, counts))
        })?;
        let mut parts = Vec::new();
        for (part, one) in done {
            counts.stretches += one.stretches;
            counts.left += one.left;
            counts.pads += one.pads;
            parts.push(part);
        }
        missing(&walks, name, &table, &mut gaps)?;
        greatest = greatest.max(sequence.greatest);
        sequences.push(Merged::new(name, sequence.offsets, &parts));
        for part in parts {
            if !references.contains(part.path.as_slice())
                && part.path.split(|&b| b == b'#').next() == Some(walks.reference.as_bytes())
            {
                return Err(format!(
                    "{path}: path {} is of the reference's sample {} and is no reference \
                     sequence of the file",
                    String::from_utf8_lossy(&part.path),
                    walks.reference
                ));
            }
            held.entry((part.path.clone(), part.frag))
                .or_default()
                .push((k, part));
        }
    }
    let (mut before, mut place) = (greatest, 1);
    for on in &mut sequences {
        (on.before, on.place) = (before, place);
        before += on.len();
        place += on.offsets.len() as u64;
    }
    let mut lines = Vec::new();
    for ((path, frag), mut parts) in held {
        parts.sort_unstable_by_key(|(_, part)| part.first);
        let (mut next, mut at) = (0, frag);
        for (_, part) in &parts {
            if part.first != next || part.start != at {
                return Err(format!(
                    "path {} from {frag} holds no piece {next}",
                    String::from_utf8_lossy(&path)
                ));
            }
            (next, at) = (next + part.pieces, part.end);
        }
        lines.push(Line {
            path,
            start: frag,
            end: at,
            parts: parts.into_iter().map(|(k, p)| (k, p.walk)).collect(),
        });
    }
    let fill = filled(&lines, &gaps);
    let mut coarse = Coarse {
        source: path.to_string(),
        sequences,
        lines,
        ids: HashMap::new(),
        lengths: Vec::new(),
        own: before,
        fill,
    };
    coarse.number();
    eprintln!(
        "{} lines: {} stretches of reference, {} left, {} made-up changes under {} bp",
        coarse.lines.len(),
        counts.stretches,
        counts.left,
        counts.pads,
        options.below
    );
    walks::write_coarse(
        &coarse,
        &walks.reference,
        walks.tile,
        &format!("{path}.coarse.gz"),
        &format!(
            "floor:i:{}\tapart:i:{APART}\twalks:Z:{}",
            options.below, walks.hash
        ),
    )
}

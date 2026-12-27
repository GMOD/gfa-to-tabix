// gfa-to-tabix coarse: a walk file's coarse file (docs/adr/0026), read from the walk
// file alone. Each walk loses its small, isolated changes (simplify.rs), the
// reference's nodes are merged between the places where a walk still leaves it, and
// the walk writer (walks.rs) writes the graph that makes, from memory. Its first
// line has a word of its own, so a reader that does not know it refuses the file:
// it is no graph's, holds made-up changes under `--below`, and folds at that or more.
// Each line ends at the gaps in its assembly before it is simplified, by the walk file's
// own list or by `--gaps`: the other way round a gap's place on its contig is off.

use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};
use std::fs::File;
use std::thread;

use crate::gaps::{Gaps, n_within, read_gaps_or_none, warn_unlisted};
use crate::runs::{Part, Sequence, table};
use crate::simplify::{APART, Counts, Walk, simplify};
use crate::walk_file::{Table, WalkFile, cols, in_order, number};
use crate::walks::{self, Each, Lines};

// The most bp of a merged reference node of more than one of the walk file's. A reader
// draws the whole of a node its window touches, so one of megabases would draw them for a
// window of a few kb
const LONGEST: i64 = 8192;

pub struct Options {
    pub below: u64,
    // the BED file of the assemblies' runs of N
    pub gaps: Option<String>,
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

impl Line {
    // Whether it steps on the reference: one that does not is in no walk file's rows
    fn placed(&self) -> bool {
        self.parts
            .iter()
            .any(|(_, walk)| !walk.stretches.is_empty())
    }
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

// A departure's bases: where on the contig they start, how many they are, how many no
// path of the source's graph has, and how many of those are N
type Bases = (u64, u64, u64, u64);

// By path, the departures with bases of the path's own
type Departures = HashMap<Vec<u8>, BTreeSet<Bases>>;

fn departures(
    walks: &WalkFile,
    name: &str,
    table: &Table,
    out: &mut Departures,
) -> Result<(), String> {
    let mut file = File::open(&walks.path).map_err(|e| format!("{}: {e}", walks.path))?;
    for bin in table.of_kind("departures") {
        let what = format!("{}: {name} departures {}", walks.path, bin.start);
        for line in walks.unit(&mut file, name, bin)?.split(|&b| b == b'\n') {
            let c = cols(line);
            if c.len() > 14 && c[3] == b"departure" {
                let own = number(c[6], &what)?;
                if own > 0 {
                    let n = c[15..].iter().find_map(|tag| tag.strip_prefix(b"nBp:i:"));
                    let n = n.map_or(Ok(0), |n| number(n, &what))?;
                    out.entry(c[4].to_vec()).or_default().insert((
                        number(c[5], &what)?,
                        own,
                        number(c[7], &what)?,
                        n,
                    ));
                }
            }
        }
    }
    Ok(())
}

// Between each two of a contig's lines, `spans`, how many bases no path of the source's
// graph has, and how many of those are N. The rest are on lines the source left out for
// reaching no reference. A departure over several such places gives their sum, so those
// over one are read first. Where none is over a place, no row says and it counts none
fn missing(
    path: &[u8],
    spans: &[(u64, u64)],
    over: &BTreeSet<Bases>,
) -> Result<Vec<(u64, u64)>, String> {
    let mut crossing = Vec::new();
    for &(start, own, missing, n) in over {
        let from = spans.partition_point(|&(_, end)| end < start);
        let to = spans.partition_point(|&(_, end)| end <= start + own);
        if to >= spans.len() {
            return Err(format!(
                "path {}: the departure of {own} bp at {start} does not end on one of its lines",
                String::from_utf8_lossy(path)
            ));
        }
        if from < to {
            crossing.push((to - from, from, missing, n));
        }
    }
    crossing.sort_unstable();
    let mut held: Vec<Option<(u64, u64)>> = vec![None; spans.len() - 1];
    for (places, from, mut missing, mut n) in crossing {
        let places = from..from + places;
        for (bp, of_n) in held[places.clone()].iter().flatten() {
            missing = missing.saturating_sub(*bp);
            n = n.saturating_sub(*of_n);
        }
        for k in places {
            if held[k].is_none() {
                let bp = missing.min(spans[k + 1].0 - spans[k].1);
                let of_n = n.min(bp);
                held[k] = Some((bp, of_n));
                (missing, n) = (missing - bp, n - of_n);
            }
        }
        if missing > 0 || n > 0 {
            eprintln!(
                "path {}: {missing} missing bases, {n} of them N, could not be placed between its \
                 lines",
                String::from_utf8_lossy(path)
            );
        }
    }
    Ok(held.into_iter().map(Option::unwrap_or_default).collect())
}

// The parts of each of the walk file's lines, with the number of the sequence each is on,
// by its path and the start of the line
type Held = BTreeMap<(Vec<u8>, u64), Vec<(usize, Part)>>;

// The lines a coarse file has: their paths, and what lies between them
#[derive(Default)]
struct Ended {
    lines: Vec<Line>,
    // bases on lines the walk file has no row of, as lines of a node of their own, so that
    // they do not read as missing here
    fill: Vec<(Vec<u8>, u64, u64)>,
    // runs of N, each put at the end of the missing bases it is among
    gaps: Gaps,
}

impl Ended {
    // The walk file's lines, each ended where `listed` ended it
    fn new(held: Held, departures: &Departures, listed: &Gaps) -> Result<Ended, String> {
        let mut contigs: BTreeMap<Vec<u8>, Vec<Vec<Line>>> = BTreeMap::new();
        for ((path, frag), parts) in held {
            let lines = ended(&path, frag, parts)?;
            contigs.entry(path).or_default().push(lines);
        }
        let mut out = Ended::default();
        let none = BTreeSet::new();
        for (path, held) in contigs {
            let spans: Vec<(u64, u64)> = held
                .iter()
                .map(|lines| (lines[0].start, lines[lines.len() - 1].end))
                .collect();
            let missing = missing(&path, &spans, departures.get(&path).unwrap_or(&none))?;
            out.contig(&path, held, &missing, listed.get(&path));
        }
        Ok(out)
    }

    fn contig(
        &mut self,
        path: &[u8],
        held: Vec<Vec<Line>>,
        between: &[(u64, u64)],
        listed: Option<&Vec<(i64, i64)>>,
    ) {
        // where the last line on the reference ends, and the bases since that no path has
        let mut last: Option<u64> = None;
        let (mut missing, mut n) = (0, 0);
        let among = |from: u64, to: u64| {
            listed.map_or(0, |runs| n_within(runs, from as i64, to as i64) as u64)
        };
        // where the walk file's own line before ends
        let mut whole = 0;
        for (k, lines) in held.into_iter().enumerate() {
            if k > 0 {
                let (bp, of_n) = between[k - 1];
                // no row says whether a listed run is on a line the walk file left out, which
                // would end there: its N are missing at least
                missing += bp.max(among(whole, lines[0].start));
                n += of_n;
            }
            whole = lines[lines.len() - 1].end;
            let mut end = None;
            for line in lines {
                // a segment a run of N lies on
                missing += end.map_or(0, |end| line.start - end);
                end = Some(line.end);
                if !line.placed() {
                    continue;
                }
                if let Some(last) = last {
                    n += among(last, line.start);
                    let start = line.start - missing;
                    if start > last {
                        self.fill.push((path.to_vec(), last, start));
                    }
                    if n > 0 {
                        let runs = self.gaps.entry(path.to_vec()).or_default();
                        runs.push(((line.start - n) as i64, line.start as i64));
                    }
                }
                last = Some(line.end);
                (missing, n) = (0, 0);
                self.lines.push(line);
            }
        }
    }
}

// The lines one of the walk file's lines ends as, checked to be whole
fn ended(path: &[u8], frag: u64, mut parts: Vec<(usize, Part)>) -> Result<Vec<Line>, String> {
    parts.sort_unstable_by_key(|(_, part)| part.first);
    let mut lines: Vec<Line> = Vec::new();
    let mut next = 0;
    for (on, part) in parts {
        let (piece, ends) = part.first;
        let at = lines.last().map_or(frag, |line| line.end);
        let follows = if ends == 0 {
            piece == next && part.start == at
        } else {
            piece + 1 == next && part.start > at
        };
        if !follows {
            return Err(format!(
                "path {} from {frag} holds no piece {next}",
                String::from_utf8_lossy(path)
            ));
        }
        next = part.last + 1;
        match lines.last_mut() {
            Some(line) if ends == 0 => {
                line.end = part.end;
                line.parts.push((on, part.walk));
            }
            _ => lines.push(Line {
                path: path.to_vec(),
                start: part.start,
                end: part.end,
                parts: vec![(on, part.walk)],
            }),
        }
    }
    Ok(lines)
}

// The list of gaps to end lines at, and how many runs of N the coarse file's lines are
// ended at
fn gaps(walks: &WalkFile, list: Option<&str>) -> Result<(Gaps, u64), String> {
    match (walks.runs_of_n, list) {
        (None, None) => Err(format!(
            "{}: it does not say where its assemblies have gaps, as it states no nRuns:i:, and a \
             coarse file has to. Give the list with --gaps, a BED file as `gfa-to-tabix gaps` \
             writes it, or an empty file if they have none",
            walks.path
        )),
        (Some(_), Some(list)) => Err(format!(
            "{}: its lines already end at the gaps in its assemblies, as its nRuns:i: says. Leave \
             out --gaps {list}",
            walks.path
        )),
        (Some(runs), None) => Ok((Gaps::new(), runs)),
        (None, Some(list)) => {
            let gaps = read_gaps_or_none(list)?;
            let runs = gaps.values().map(Vec::len).sum::<usize>() as u64;
            Ok((gaps, runs))
        }
    }
}

// Refuses a list that names none of the file's contigs, and names the haplotypes it has no
// contig of
fn check_names(walks: &WalkFile, held: &Held, gaps: &Gaps, list: &str) -> Result<(), String> {
    if gaps.is_empty() {
        return Ok(());
    }
    let contigs = || held.keys().map(|(path, _)| path.as_slice());
    let references = walks.sequences.iter().map(|s| s.0.as_bytes());
    if !contigs()
        .chain(references)
        .any(|name| gaps.contains_key(name))
    {
        return Err(format!(
            "{list}: names no contig of {}. If all its runs are on contigs that file left out, \
             give an empty list",
            walks.path
        ));
    }
    warn_unlisted(list, gaps, contigs());
    Ok(())
}

pub fn run(path: &str, prefix: &str, options: &Options) -> Result<(), String> {
    let walks = WalkFile::open(
        path,
        "A coarse file is written only of a walk file whose reference passes every node once \
         (ADR 0026)",
    )?;
    if !walks.holes.is_empty() {
        return Err(format!(
            "{path}: its reference has holes: a coarse file is not written of one yet"
        ));
    }
    let (listed, runs) = gaps(&walks, options.gaps.as_deref())?;
    let threads = thread::available_parallelism().map_or(4, |n| n.get());
    let mut file = File::open(path).map_err(|e| format!("{path}: {e}"))?;
    let mut counts = Counts::default();
    let mut held: Held = BTreeMap::new();
    let mut sequences = Vec::new();
    let mut departed = Departures::new();
    let mut greatest = 0;
    let references: HashSet<&[u8]> = walks.sequences.iter().map(|s| s.0.as_bytes()).collect();
    for (k, (name, _, _)) in walks.sequences.iter().enumerate() {
        let table = table(&walks, &mut file, k)?;
        let sequence = Sequence::read(&walks, &listed, name, &table, threads)?;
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
        departures(&walks, name, &table, &mut departed)?;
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
    if let Some(list) = &options.gaps {
        check_names(&walks, &held, &listed, list)?;
    }
    let Ended { lines, fill, gaps } = Ended::new(held, &departed, &listed)?;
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
    let left_out = walks.left_out;
    walks::write_coarse(
        &coarse,
        &gaps,
        &walks.reference,
        &format!("{prefix}.coarse.gz"),
        &format!(
            "floor:i:{}\tapart:i:{APART}\tnRuns:i:{runs}\twalks:Z:{}{}",
            options.below,
            walks.hash,
            left_out.map_or(String::new(), |n| format!("\tleftout:i:{n}"))
        ),
    )
}

// A minigraph rGFA has no W or P lines. This writes it out as a base-level GFA
// that `--walks` reads: integer node ids, blunt links, the reference's walks
// from its rank-0 segments, and each assembly's walks from its primary
// `minigraph -cxasm --vc` alignments back onto the graph.
//
// A W line's coordinates are its nodes' lengths added up, so a walk can only
// follow an alignment whose indels are in the graph. The ones of SHOWN bp and
// over are added to it: an insertion as a segment of its own, a deletion as a
// link past what it skips, the segments cut where either starts or ends.
// Smaller ones are added only to keep a walk within DRIFT of its contig, the
// largest first, and one added for one walk is added for every walk with it.

use std::cmp::Reverse;
use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs::File;
use std::io::{BufRead, Write};
use std::thread;

use flate2::Compression;
use indexmap::IndexMap;

use crate::gfa::{parse_u64, text};
use crate::units::Temp;
use crate::{open_input, parallel_bgzf};

// The shortest variant minigraph puts in a graph, its -L
const SHOWN: i64 = 50;
const DRIFT: i64 = 1000;

#[derive(Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
struct Handle {
    node: u64,
    reversed: bool,
}

impl Handle {
    fn flip(self) -> Handle {
        Handle {
            reversed: !self.reversed,
            ..self
        }
    }
}

#[derive(Clone, Copy)]
struct Step {
    handle: Handle,
    length: i64,
}

struct Run {
    start: i64,
    steps: Vec<Step>,
}

impl Run {
    fn span(&self) -> i64 {
        self.steps.iter().map(|s| s.length).sum()
    }
}

#[derive(Default)]
struct Counts {
    placed_already_or_off: u64,
    w_lines: u64,
}

struct Out {
    writer: parallel_bgzf::Writer,
    temp: Temp,
    path: String,
    line: Vec<u8>,
}

impl Out {
    fn create(path: &str) -> Result<Out, String> {
        let temp = Temp::new(path);
        let file = File::create(&temp.0).map_err(|e| format!("{path}: {e}"))?;
        let threads = thread::available_parallelism().map_or(4, |n| n.get());
        Ok(Out {
            writer: parallel_bgzf::Writer::new(file, Compression::new(6), threads),
            temp,
            path: path.to_string(),
            line: Vec::new(),
        })
    }

    fn put(&mut self, fields: &[&[u8]]) -> Result<(), String> {
        self.line.clear();
        for field in fields {
            self.line.extend_from_slice(field);
            self.line.push(b'\t');
        }
        *self.line.last_mut().expect("a line has fields") = b'\n';
        self.writer
            .write(&self.line)
            .map(drop)
            .map_err(|e| format!("{}: {e}", self.path))
    }

    fn put_walk(
        &mut self,
        name: [&[u8]; 3],
        start: i64,
        end: i64,
        steps: &[Step],
    ) -> Result<(), String> {
        let mut walk = Vec::new();
        for step in steps {
            write!(
                walk,
                "{}{}",
                if step.handle.reversed { '<' } else { '>' },
                step.handle.node
            )
            .expect("writing to a Vec");
        }
        let (start, end) = (start.to_string(), end.to_string());
        self.put(&[
            b"W",
            name[0],
            name[1],
            name[2],
            start.as_bytes(),
            end.as_bytes(),
            &walk,
        ])
    }

    fn finish(self) -> Result<(), String> {
        let fail = |e: std::io::Error| format!("{}: {e}", self.path);
        self.writer.finish().map_err(fail)?;
        self.temp.rename(&self.path).map_err(fail)
    }
}

fn each_line(
    path: &str,
    mut handle: impl FnMut(&[&[u8]]) -> Result<(), String>,
) -> Result<(), String> {
    let mut input = open_input(path)?;
    let mut line = Vec::new();
    while input
        .read_until(b'\n', &mut line)
        .map_err(|e| format!("{path}: {e}"))?
        > 0
    {
        let body = line.strip_suffix(b"\n").unwrap_or(&line);
        let fields: Vec<&[u8]> = body.split(|&b| b == b'\t').collect();
        handle(&fields)?;
        line.clear();
    }
    Ok(())
}

fn tag<'a>(fields: &[&'a [u8]], key: &[u8]) -> Option<&'a [u8]> {
    fields
        .iter()
        .find(|f| f.starts_with(key))
        .map(|f| &f[key.len()..])
}

fn int(bytes: &[u8], what: &str) -> Result<i64, String> {
    i64::try_from(parse_u64(bytes, what)?)
        .map_err(|_| format!("{what}: {} is too large", text(bytes)))
}

fn columns(fields: &[&[u8]], n: usize, path: &str) -> Result<(), String> {
    if fields.len() < n {
        Err(format!(
            "{path}: a {} line has {} columns, not {n}",
            text(fields[0]),
            fields.len()
        ))
    } else {
        Ok(())
    }
}

fn pansn(name: &[u8]) -> Result<[&[u8]; 3], String> {
    let parts: Vec<&[u8]> = name.split(|&b| b == b'#').collect();
    <[&[u8]; 3]>::try_from(parts)
        .map_err(|_| format!("{}: not a PanSN name, sample#hap#seqid", text(name)))
}

// Each step of a path column, which `minigraph --vc` writes as [<>]s<digits>
fn path_steps(path: &[u8]) -> Option<Vec<(bool, &[u8])>> {
    let mut steps = Vec::new();
    let mut rest = path;
    while let Some((&orientation, after)) = rest.split_first()
        && matches!(orientation, b'<' | b'>')
        && let Some(after) = after.strip_prefix(b"s")
    {
        let digits = after.iter().take_while(|b| b.is_ascii_digit()).count();
        steps.push((orientation == b'<', &after[..digits]));
        rest = &after[digits..];
    }
    (rest.is_empty() && !steps.is_empty() && steps.iter().all(|(_, id)| !id.is_empty()))
        .then_some(steps)
}

// Where an indel is on an alignment's path, and its bp, above 0 for an
// insertion
type Indel = (i64, i32);

// One primary alignment: its stretch of contig and of path, the path's steps
// with where each starts on the path, and the CIGAR's indels
struct Alignment {
    reversed: bool,
    query: (i64, i64),
    path: (i64, i64),
    steps: Vec<Step>,
    starts: Vec<i64>,
    indels: Vec<Indel>,
}

// A base of a node, by its offset on the node's forward strand
type Base = (u64, i64);

// An indel by where it is in the graph, whichever strand a walk meets it on:
// the bases either side of an insertion, or a deletion's first and last
type Place = (Base, Base, i32);

impl Alignment {
    fn read(f: &[&[u8]], lengths: &HashMap<u64, i64>) -> Result<Alignment, String> {
        let query = (int(f[2], "query start")?, int(f[3], "query end")?);
        let path = (int(f[7], "path start")?, int(f[8], "path end")?);
        let cigar = tag(&f[12..], b"cg:Z:").ok_or("a primary alignment has no cg:Z: tag")?;
        let (mut steps, mut starts, mut at) = (Vec::new(), Vec::new(), 0);
        for (reversed, id) in path_steps(f[5]).ok_or_else(|| {
            format!(
                "{}: path {} is not segment ids like >s1<s2; map with `minigraph -cxasm --vc`",
                text(f[0]),
                text(&f[5][..f[5].len().min(60)])
            )
        })? {
            let node = parse_u64(id, "a path step")?;
            let length = *lengths
                .get(&node)
                .ok_or_else(|| format!("s{node} is in a path but not the rGFA"))?;
            starts.push(at);
            steps.push(Step {
                handle: Handle { node, reversed },
                length,
            });
            at += length;
        }
        let (indels, end, bp) = indels(cigar, path.0)?;
        if end != path.1 || end > at || bp != query.1 - query.0 {
            return Err(format!(
                "{}: the CIGAR covers {} bp of path and {bp} of contig, not the {} and {} its columns state",
                text(f[0]),
                end - path.0,
                path.1 - path.0,
                query.1 - query.0
            ));
        }
        Ok(Alignment {
            reversed: f[4] == b"-",
            query,
            path,
            steps,
            starts,
            indels,
        })
    }

    // The step holding the path's base `at`
    fn step(&self, at: i64) -> usize {
        self.starts.partition_point(|&s| s <= at) - 1
    }

    fn base(&self, at: i64) -> Base {
        let i = self.step(at);
        let (step, offset) = (self.steps[i], at - self.starts[i]);
        (
            step.handle.node,
            if step.handle.reversed {
                step.length - 1 - offset
            } else {
                offset
            },
        )
    }

    fn place(&self, (at, bp): Indel) -> Place {
        let (a, b) = if bp > 0 {
            (self.base(at - 1), self.base(at))
        } else {
            (self.base(at), self.base(at - i64::from(bp) - 1))
        };
        (a.min(b), a.max(b), bp)
    }

    fn shown(&self, indel: Indel, small: &HashSet<Place>) -> bool {
        i64::from(indel.1.abs()) >= SHOWN || small.contains(&self.place(indel))
    }

    // Adds to `small` the indels that keep the walk within DRIFT of its
    // contig, and at its end within SHOWN
    fn settle(&self, small: &mut HashSet<Place>) {
        let mut drift = 0;
        let mut passed: Vec<Indel> = Vec::new();
        for (k, &indel) in self.indels.iter().enumerate() {
            if !self.shown(indel, small) {
                drift += i64::from(indel.1);
                passed.push(indel);
            }
            let (most, keep) = if k + 1 == self.indels.len() {
                (SHOWN, SHOWN / 2)
            } else {
                (DRIFT, DRIFT / 2)
            };
            if drift.abs() > most {
                passed.retain(|&(_, bp)| i64::from(bp).signum() == drift.signum());
                passed.sort_by_key(|&(_, bp)| Reverse(bp.abs()));
                for &indel in &passed {
                    if drift.abs() <= keep || i64::from(indel.1.abs()) > drift.abs() + keep {
                        continue;
                    }
                    small.insert(self.place(indel));
                    drift -= i64::from(indel.1);
                }
                passed.clear();
            }
        }
    }

    // Cuts the node at path offset `at`, unless a node starts there
    fn cut(&self, at: i64, cuts: &mut HashMap<u64, Vec<i64>>) {
        let i = self.step(at);
        if self.starts[i] != at {
            let (node, offset) = self.base(at);
            cuts.entry(node)
                .or_default()
                .push(if self.steps[i].handle.reversed {
                    offset + 1
                } else {
                    offset
                });
        }
    }

    // Where the alignment's indels in the graph start and end, and where it
    // does, if a stretch of SHOWN bp of the node there is its own
    fn cuts(&self, small: &HashSet<Place>, cuts: &mut HashMap<u64, Vec<i64>>) {
        for &indel in self.indels.iter().filter(|&&i| self.shown(i, small)) {
            self.cut(indel.0, cuts);
            if indel.1 < 0 {
                self.cut(indel.0 - i64::from(indel.1), cuts);
            }
        }
        let (start, end) = self.path;
        let (first, last) = (self.step(start), self.step(end - 1));
        if self.starts[first] + self.steps[first].length - start >= SHOWN {
            self.cut(start, cuts);
        }
        if end - self.starts[last] >= SHOWN && end < self.starts[last] + self.steps[last].length {
            self.cut(end, cuts);
        }
    }

    // The steps the alignment covers whole, with the insertions between them,
    // at their contig start and in the contig's own orientation
    fn run(&self, small: &HashSet<Place>, segments: &mut Segments) -> Option<Run> {
        let mut steps: Vec<Step> = Vec::new();
        // the path's base the walk is at, where the contig is less `at`, and
        // where the deletion it is in ends
        let (mut at, mut ahead, mut skip) = (0, 0, 0);
        let mut start = 0;
        let mut inserted = Vec::new();
        let mut indels = self.indels.iter().copied().peekable();
        for step in &self.steps {
            for part in segments.parts(step) {
                while let Some(&(place, bp)) = indels.peek().filter(|&&(p, _)| p <= at) {
                    if self.shown((place, bp), small) {
                        if bp > 0 {
                            inserted.push(i64::from(bp));
                        } else {
                            skip = place - i64::from(bp);
                        }
                    }
                    ahead += i64::from(bp);
                    indels.next();
                }
                if at >= self.path.0 && at + part.length <= self.path.1 && at >= skip {
                    match steps.last() {
                        Some(&before) => {
                            for bp in inserted.drain(..) {
                                let handle = segments.insertion(before.handle, part.handle, bp);
                                steps.push(Step { handle, length: bp });
                            }
                        }
                        None => {
                            inserted.clear();
                            start = at - self.path.0 + ahead;
                        }
                    }
                    steps.push(part);
                }
                at += part.length;
            }
        }
        let run = Run { start, steps };
        (!run.steps.is_empty()).then(|| {
            if self.reversed {
                Run {
                    start: self.query.1 - (run.start + run.span()),
                    steps: run
                        .steps
                        .iter()
                        .rev()
                        .map(|s| Step {
                            handle: s.handle.flip(),
                            ..*s
                        })
                        .collect(),
                }
            } else {
                Run {
                    start: self.query.0 + run.start,
                    ..run
                }
            }
        })
    }
}

// The CIGAR's indels, from path offset `start`, with where it ends on the path
// and how much of the contig it covers; operations outside MIDNX= are skipped
// with their counts
fn indels(cigar: &[u8], start: i64) -> Result<(Vec<Indel>, i64, i64), String> {
    let mut indels = Vec::new();
    let (mut path, mut query) = (start, 0);
    let mut from = 0;
    for (i, op) in cigar
        .iter()
        .enumerate()
        .filter(|(_, b)| !b.is_ascii_digit())
    {
        let n = int(&cigar[from..i], "a CIGAR length")?;
        let bp = i32::try_from(n).map_err(|_| format!("a CIGAR length: {n} is too large"))?;
        from = i + 1;
        match op {
            b'M' | b'=' | b'X' => {
                path += n;
                query += n;
            }
            b'D' | b'N' if n > 0 => {
                indels.push((path, -bp));
                path += n;
            }
            b'I' if n > 0 => {
                indels.push((path, bp));
                query += n;
            }
            _ => {}
        }
    }
    Ok((indels, path, query))
}

// The graph as written: the rGFA's segments, the cut ones as parts, and a
// segment per insertion
struct Segments {
    // by cut node, its parts in order along its forward strand
    parts: HashMap<u64, Vec<Step>>,
    // by the handles either side and its bp, read the way round that sorts
    // first
    insertions: IndexMap<(Handle, Handle, i64), u64>,
    next: u64,
}

impl Segments {
    // Each cut node's first part keeps its id, and the rest are numbered on
    // from the graph's highest
    fn new(cuts: HashMap<u64, Vec<i64>>, lengths: &HashMap<u64, i64>) -> Segments {
        let mut next = lengths.keys().max().map_or(1, |id| id + 1);
        let mut cuts: Vec<(u64, Vec<i64>)> = cuts.into_iter().collect();
        cuts.sort_unstable();
        let parts = cuts
            .into_iter()
            .map(|(node, mut ends)| {
                ends.push(lengths[&node]);
                ends.sort_unstable();
                ends.dedup();
                let mut start = 0;
                let parts = ends
                    .into_iter()
                    .map(|end| {
                        let id = if start == 0 {
                            node
                        } else {
                            next += 1;
                            next - 1
                        };
                        let length = end - start;
                        start = end;
                        Step {
                            handle: Handle {
                                node: id,
                                reversed: false,
                            },
                            length,
                        }
                    })
                    .collect();
                (node, parts)
            })
            .collect();
        Segments {
            parts,
            insertions: IndexMap::new(),
            next,
        }
    }

    // A step of the rGFA as steps of the graph written
    fn parts(&self, step: &Step) -> Vec<Step> {
        match self.parts.get(&step.handle.node) {
            None => vec![*step],
            Some(parts) if step.handle.reversed => parts
                .iter()
                .rev()
                .map(|p| Step {
                    handle: p.handle.flip(),
                    ..*p
                })
                .collect(),
            Some(parts) => parts.clone(),
        }
    }

    // The segment for `bp` inserted between two handles, which every walk
    // that inserts as much there shares
    fn insertion(&mut self, before: Handle, after: Handle, bp: i64) -> Handle {
        let flipped = (after.flip(), before.flip());
        let reversed = flipped < (before, after);
        let (a, b) = if reversed { flipped } else { (before, after) };
        let next = &mut self.next;
        let node = *self.insertions.entry((a, b, bp)).or_insert_with(|| {
            *next += 1;
            *next - 1
        });
        Handle { node, reversed }
    }

    // The rGFA handle a link leaves from or goes to, as the part at that end
    fn end(&self, handle: Handle, leaves: bool) -> Handle {
        match self.parts.get(&handle.node) {
            None => handle,
            Some(parts) => {
                let part = if leaves == handle.reversed {
                    parts.first()
                } else {
                    parts.last()
                };
                Handle {
                    node: part.expect("a cut node has parts").handle.node,
                    ..handle
                }
            }
        }
    }
}

type Link = (Handle, Handle);

// A link the way round that sorts first
fn canonical((a, b): Link) -> Link {
    (a, b).min((b.flip(), a.flip()))
}

// A contig's runs, longest first, each node left out where it overlaps one
// placed already or falls off the contig: contig start to (end, steps). A
// run's ends are within SHOWN of where the alignment's are, so one that goes
// no further past the contig's is on it.
fn place(
    mut runs: Vec<Run>,
    contig_length: i64,
    counts: &mut Counts,
) -> BTreeMap<i64, (i64, Vec<Step>)> {
    runs.sort_by_cached_key(|r| Reverse(r.span()));
    let mut placed: BTreeMap<i64, (i64, Vec<Step>)> = BTreeMap::new();
    for run in runs {
        let mut new = Vec::new();
        let mut line: Option<(i64, Vec<Step>)> = None;
        let mut pos = run.start.max(0);
        for step in run.steps {
            let end = pos + step.length;
            let clash = placed
                .range(..=pos)
                .next_back()
                .is_some_and(|(_, &(before_end, _))| before_end > pos)
                || placed
                    .range(pos + 1..)
                    .next()
                    .is_some_and(|(&start, _)| start < end);
            if clash || end > contig_length + SHOWN {
                counts.placed_already_or_off += 1;
                new.extend(line.take());
            } else {
                line.get_or_insert_with(|| (pos, Vec::new())).1.push(step);
            }
            pos = end;
        }
        new.extend(line);
        placed.extend(new.into_iter().map(|(start, steps)| {
            let end = start + steps.iter().map(|s| s.length).sum::<i64>();
            (start, (end, steps))
        }));
    }
    placed
}

// What the rGFA's lines say apart from their bases: each segment's length,
// each reference sequence's walk, and the links
struct Graph {
    lengths: HashMap<u64, i64>,
    reference: IndexMap<Vec<u8>, Vec<(i64, u64)>>,
}

fn read_graph(rgfa: &str) -> Result<Graph, String> {
    let mut lengths = HashMap::new();
    let mut reference: IndexMap<Vec<u8>, Vec<(i64, u64)>> = IndexMap::new();
    each_line(rgfa, |f| {
        if f[0] == b"S" {
            columns(f, 3, rgfa)?;
            let node = segment(f[1])?;
            let length = i64::try_from(f[2].len()).expect("a sequence fits in memory");
            lengths.insert(node, length);
            if tag(&f[3..], b"SR:i:") == Some(b"0") {
                let name =
                    tag(&f[3..], b"SN:Z:").ok_or_else(|| format!("s{node} has no SN:Z: tag"))?;
                let offset =
                    tag(&f[3..], b"SO:i:").ok_or_else(|| format!("s{node} has no SO:i: tag"))?;
                reference
                    .entry(name.to_vec())
                    .or_default()
                    .push((int(offset, "an SO:i: tag")?, node));
            }
        }
        Ok(())
    })?;
    for (name, segments) in &mut reference {
        segments.sort_unstable();
        segments
            .iter()
            .try_fold(segments[0].0, |pos, &(offset, node)| {
                if offset == pos {
                    Ok(pos + lengths[&node])
                } else {
                    Err(format!(
                        "{}: a gap at {pos}, next segment at {offset}",
                        text(name)
                    ))
                }
            })?;
    }
    Ok(Graph { lengths, reference })
}

fn segment(id: &[u8]) -> Result<u64, String> {
    parse_u64(id.get(1..).unwrap_or_default(), "a segment id")
}

fn sign(handle: Handle) -> &'static [u8] {
    if handle.reversed { b"-" } else { b"+" }
}

fn put_link(out: &mut Out, (a, b): Link) -> Result<(), String> {
    let (from, to) = (a.node.to_string(), b.node.to_string());
    out.put(&[
        b"L",
        from.as_bytes(),
        sign(a),
        to.as_bytes(),
        sign(b),
        b"0M",
    ])
}

// The rGFA's segments and links, then the ones the walks add. The bases of an
// insertion are not in a GAF, so its segment has a length and no sequence.
fn write_graph(
    rgfa: &str,
    segments: &Segments,
    walks: &[Walk],
    out: &mut Out,
) -> Result<(), String> {
    let mut links: HashSet<Link> = HashSet::new();
    out.put(&[b"H", b"VN:Z:1.1"])?;
    each_line(rgfa, |f| match f[0] {
        b"S" => {
            let node = segment(f[1])?;
            let whole = Step {
                handle: Handle {
                    node,
                    reversed: false,
                },
                length: f[2].len() as i64,
            };
            let parts = segments.parts(&whole);
            let mut start = 0;
            for part in &parts {
                let end = start + part.length as usize;
                out.put(&[
                    b"S",
                    part.handle.node.to_string().as_bytes(),
                    &f[2][start..end],
                ])?;
                start = end;
            }
            for pair in parts.windows(2) {
                let link = (pair[0].handle, pair[1].handle);
                links.insert(canonical(link));
                put_link(out, link)?;
            }
            Ok(())
        }
        b"L" => {
            columns(f, 5, rgfa)?;
            let end = |id: &[u8], strand: &[u8], leaves: bool| {
                let reversed = strand == b"-";
                segment(id).map(|node| segments.end(Handle { node, reversed }, leaves))
            };
            let link = (end(f[1], f[2], true)?, end(f[3], f[4], false)?);
            links.insert(canonical(link));
            put_link(out, link)
        }
        _ => Ok(()),
    })?;
    for (&(_, _, bp), id) in &segments.insertions {
        let length = format!("LN:i:{bp}");
        out.put(&[b"S", id.to_string().as_bytes(), b"*", length.as_bytes()])?;
    }
    for walk in walks {
        for pair in walk.steps.windows(2) {
            let link = (pair[0].handle, pair[1].handle);
            if links.insert(canonical(link)) {
                put_link(out, link)?;
            }
        }
    }
    Ok(())
}

// A W line
struct Walk {
    name: Vec<u8>,
    start: i64,
    end: i64,
    steps: Vec<Step>,
}

// By contig, its length and its primary alignments
type Contigs = IndexMap<Vec<u8>, (i64, Vec<Alignment>)>;

fn read_alignments(gafs: &[String], lengths: &HashMap<u64, i64>) -> Result<Contigs, String> {
    let mut contigs = Contigs::new();
    for gaf in gafs {
        each_line(gaf, |f| {
            if f.len() > 12 && tag(&f[12..], b"tp:A:") == Some(b"P") {
                pansn(f[0])?;
                let length = int(f[1], "a query length")?;
                let alignment = Alignment::read(f, lengths).map_err(|e| format!("{gaf}: {e}"))?;
                let contig = contigs.entry(f[0].to_vec()).or_default();
                contig.0 = length;
                contig.1.push(alignment);
            }
            Ok(())
        })?;
    }
    Ok(contigs)
}

// The indels under SHOWN that go in the graph. One added for a walk moves
// every other walk that has it, so the walks are settled again until none
// adds another.
fn small_indels(contigs: &Contigs) -> HashSet<Place> {
    let mut small = HashSet::new();
    loop {
        let before = small.len();
        for alignment in contigs.values().flat_map(|(_, alignments)| alignments) {
            alignment.settle(&mut small);
        }
        if small.len() == before {
            return small;
        }
    }
}

pub fn run(rgfa: &str, gafs: &[String], out_path: &str) -> Result<(), String> {
    let graph = read_graph(rgfa)?;
    let contigs = read_alignments(gafs, &graph.lengths)?;
    let small = small_indels(&contigs);
    let mut cuts = HashMap::new();
    for alignment in contigs.values().flat_map(|(_, alignments)| alignments) {
        alignment.cuts(&small, &mut cuts);
    }
    let mut segments = Segments::new(cuts, &graph.lengths);
    let cut = segments.parts.len();

    let mut walks = Vec::new();
    for (name, placed) in &graph.reference {
        let steps: Vec<Step> = placed
            .iter()
            .flat_map(|&(_, node)| {
                segments.parts(&Step {
                    handle: Handle {
                        node,
                        reversed: false,
                    },
                    length: graph.lengths[&node],
                })
            })
            .collect();
        let start = placed[0].0;
        walks.push(Walk {
            name: name.clone(),
            start,
            end: start + steps.iter().map(|s| s.length).sum::<i64>(),
            steps,
        });
    }
    let mut counts = Counts::default();
    for (name, (length, alignments)) in contigs {
        let runs = alignments
            .iter()
            .filter_map(|a| a.run(&small, &mut segments))
            .collect();
        for (start, (end, steps)) in place(runs, length, &mut counts) {
            walks.push(Walk {
                name: name.clone(),
                start,
                end,
                steps,
            });
            counts.w_lines += 1;
        }
    }

    let mut out = Out::create(out_path)?;
    write_graph(rgfa, &segments, &walks, &mut out)?;
    for walk in &walks {
        out.put_walk(pansn(&walk.name)?, walk.start, walk.end, &walk.steps)?;
    }
    out.finish()?;
    eprintln!("W lines: {}", counts.w_lines);
    for (what, n) in [
        (
            "segments added for insertions",
            segments.insertions.len() as u64,
        ),
        ("segments cut", cut as u64),
        (
            "steps left out, placed already or off the contig",
            counts.placed_already_or_off,
        ),
    ] {
        if n > 0 {
            eprintln!("{what}: {n}");
        }
    }
    Ok(())
}

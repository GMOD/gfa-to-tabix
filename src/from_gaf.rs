// A minigraph rGFA has no W or P lines. This writes it out as a base-level GFA
// that `--walks` reads: integer node ids, blunt links, the reference's walks
// from its rank-0 segments, and each assembly's walks from its primary
// `minigraph -cxasm --vc` alignments back onto the graph.
//
// A W line's coordinates are its nodes' lengths added up, so a walk can only
// follow an alignment whose indels are in the graph. The ones of SHOWN bp and
// over are added to it: an insertion as a segment of its own, a deletion as a
// link past what it skips, the segments cut where either starts or ends.
// Smaller ones are added only to keep a walk within DRIFT of its contig, and at
// its end inside the stretch it aligns, the largest first.
//
// With --gaps, a walk stops at a run of N in its contig that an indel lies beside.
// A run of N is as long as its assembler made it, so an indel that holds one or
// touches one measures nothing, and the sequence near one is often misassembled.

use std::cmp::Reverse;
use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs::{self, File};
use std::io::{BufRead, Write};
use std::iter::once;
use std::ops::RangeInclusive;
use std::thread;

use flate2::Compression;
use indexmap::IndexMap;

use crate::gfa::{parse_u64, text};
use crate::units::Temp;
use crate::{open_input, parallel_bgzf};

// The shortest variant minigraph puts in a graph, its -L
const SHOWN: i64 = 50;
const DRIFT: i64 = 1000;
// How near a run of N an indel lies for it to be put down to the assembly. In 18
// mouse assemblies, indels crowd to 1 kb and past it, thinning all the way out
const BESIDE: i64 = 1000;
// How far an alignment lies from the ones either side of it, and how many
// times longer they are, for it to be left out as astray
const ASTRAY: i64 = 1_000_000;
const LONGER: i64 = 10;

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
        let body = body.strip_suffix(b"\r").unwrap_or(body);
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
// with where each starts on the path, the CIGAR's indels, and the ones under
// SHOWN that go in the graph
struct Alignment {
    reversed: bool,
    query: (i64, i64),
    path: (i64, i64),
    steps: Vec<Step>,
    starts: Vec<i64>,
    indels: Vec<Indel>,
    small: HashSet<Indel>,
}

// A place on the reference: which of its sequences, and the offset there
type Offset = (usize, i64);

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
        let stated = int(f[6], "path length")?;
        if at != stated {
            return Err(format!(
                "{}: its path is {stated} bp in the GAF and {at} in the rGFA; was it mapped to another graph?",
                text(f[0])
            ));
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
            small: HashSet::new(),
        })
    }

    // The alignment over a stretch of its contig, from its first matched base
    // there to its last
    fn clip(&self, (from, to): (i64, i64)) -> Option<Alignment> {
        let (from, to) = if self.reversed {
            (self.query.1 - to, self.query.1 - from)
        } else {
            (from - self.query.0, to - self.query.0)
        };
        // the contig, from the alignment's start on the path, and the path
        let (mut contig, mut path) = (0, self.path.0);
        let mut ends: Option<[(i64, i64); 2]> = None;
        for &(place, bp) in self.indels.iter().chain(once(&(self.path.1, 0))) {
            let matched = contig + place - path;
            let (a, b) = (contig.max(from), matched.min(to));
            if a < b {
                let last = (b, path + b - contig);
                ends.get_or_insert([(a, path + a - contig), last])[1] = last;
            }
            contig = matched + i64::from(bp.max(0));
            path = place - i64::from(bp.min(0));
        }
        let [(from, start), (to, end)] = ends?;
        let steps = self.step(start)..self.step(end - 1) + 1;
        Some(Alignment {
            reversed: self.reversed,
            query: if self.reversed {
                (self.query.1 - to, self.query.1 - from)
            } else {
                (self.query.0 + from, self.query.0 + to)
            },
            path: (start, end),
            steps: self.steps[steps.clone()].to_vec(),
            starts: self.starts[steps].to_vec(),
            indels: self
                .indels
                .iter()
                .copied()
                .filter(|&(place, _)| start < place && place < end)
                .collect(),
            small: HashSet::new(),
        })
    }

    // The stretches of the contig that hold an indel of SHOWN bp or more and the
    // runs of N it lies beside. `gaps` are the contig's, in order, none overlapping
    fn holes(&self, gaps: &[(i64, i64)]) -> Vec<(i64, i64)> {
        let (mut contig, mut path) = (0, self.path.0);
        let mut holes = Vec::new();
        for &(place, bp) in &self.indels {
            let from = contig + place - path;
            contig = from + i64::from(bp.max(0));
            path = place - i64::from(bp.min(0));
            let (start, end) = if self.reversed {
                (self.query.1 - contig, self.query.1 - from)
            } else {
                (self.query.0 + from, self.query.0 + contig)
            };
            let first = gaps.partition_point(|gap| gap.1 < start - BESIDE);
            let beside = gaps[first..].iter().take_while(|gap| gap.0 <= end + BESIDE);
            if i64::from(bp).abs() >= SHOWN
                && let Some(last) = beside.last()
            {
                holes.push((start.min(gaps[first].0), end.max(last.1)));
            }
        }
        holes
    }

    // The alignment without `holes`, which are in contig order
    fn without(self, holes: &[(i64, i64)]) -> Vec<Alignment> {
        let (from, to) = self.query;
        if !holes.iter().any(|hole| hole.0 < to && from < hole.1) {
            return vec![self];
        }
        let mut from = from;
        let mut pieces = Vec::new();
        for &(start, end) in holes.iter().chain(once(&(to, to))) {
            if from < start.min(to) {
                pieces.extend(self.clip((from, start.min(to))));
            }
            from = from.max(end);
        }
        pieces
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

    fn shown(&self, indel: Indel) -> bool {
        i64::from(indel.1.abs()) >= SHOWN || self.small.contains(&indel)
    }

    // The indels not shown yet to show, for the walk to keep within DRIFT of
    // its contig and at its end be no longer than the contig it aligns and
    // less than SHOWN shorter. Each time they are the latest since the walk was
    // last corrected, the ones `first` is true of and then the largest, so that
    // the walk before them stays where it was.
    fn settle(&self, first: impl Fn(Indel) -> bool) -> Vec<Indel> {
        let mut drift = 0;
        let (mut earlier, mut passed, mut more) = (Vec::new(), Vec::new(), Vec::new());
        let mut show = |from: &mut Vec<Indel>, drift: &mut i64, keep: RangeInclusive<i64>| {
            let sign = drift.signum();
            from.sort_by_cached_key(|&indel| (!first(indel), Reverse(indel.1.abs())));
            from.retain(|&indel| {
                let bp = i64::from(indel.1);
                let taken = bp.signum() == sign && !keep.contains(drift);
                if taken {
                    more.push(indel);
                    *drift -= bp;
                }
                !taken
            });
        };
        for &indel in self.indels.iter().filter(|&&i| !self.shown(i)) {
            drift += i64::from(indel.1);
            passed.push(indel);
            if drift.abs() > DRIFT {
                show(&mut passed, &mut drift, -DRIFT / 2..=DRIFT / 2);
                earlier.append(&mut passed);
            }
        }
        for from in [&mut passed, &mut earlier] {
            show(from, &mut drift, 0..=SHOWN - 1);
        }
        more
    }

    // Where its first and last bases on the reference's own segments are, in
    // the contig's order
    fn on_reference(&self, reference: &HashMap<u64, Offset>) -> Option<(Offset, Offset)> {
        let place = |at: i64| {
            let (node, offset) = self.base(at);
            reference
                .get(&node)
                .map(|&(name, start)| (name, start + offset))
        };
        let ends = |i: usize| {
            let start = self.starts[i].max(self.path.0);
            (
                start,
                (self.starts[i] + self.steps[i].length).min(self.path.1) - 1,
            )
        };
        let first = (0..self.steps.len()).find_map(|i| place(ends(i).0))?;
        let last = (0..self.steps.len()).rev().find_map(|i| place(ends(i).1))?;
        Some(if self.reversed {
            (last, first)
        } else {
            (first, last)
        })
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

    // Where the alignment starts and ends, and its indels in the graph do
    fn cuts(&self, cuts: &mut HashMap<u64, Vec<i64>>) {
        let (start, end) = self.path;
        self.cut(start, cuts);
        if end < self.starts[self.steps.len() - 1] + self.steps[self.steps.len() - 1].length {
            self.cut(end, cuts);
        }
        for &indel in self.indels.iter().filter(|&&i| self.shown(i)) {
            self.cut(indel.0, cuts);
            if indel.1 < 0 {
                self.cut(indel.0 - i64::from(indel.1), cuts);
            }
        }
    }

    // The steps of the graph written, in the contig's own orientation
    fn walk(&self, segments: &mut Segments) -> Vec<Step> {
        let mut steps: Vec<Step> = Vec::new();
        // the path's base the walk is at, and where the deletion it is in ends
        let (mut at, mut skip) = (self.starts[0], self.path.0);
        let mut inserted = Vec::new();
        let mut indels = self.indels.iter().filter(|&&i| self.shown(i)).peekable();
        for part in self
            .steps
            .iter()
            .flat_map(|s| segments.parts(s))
            .collect::<Vec<_>>()
        {
            while let Some(&(place, bp)) = indels.next_if(|i| i.0 <= at) {
                if bp > 0 {
                    inserted.push(i64::from(bp));
                } else {
                    skip = place - i64::from(bp);
                }
            }
            if skip <= at && at < self.path.1 {
                if let Some(&before) = steps.last() {
                    for length in inserted.drain(..) {
                        let handle = segments.insertion(before.handle, part.handle, length);
                        steps.push(Step { handle, length });
                    }
                }
                steps.push(part);
            }
            at += part.length;
        }
        if self.reversed {
            steps.reverse();
            for step in &mut steps {
                step.handle = step.handle.flip();
            }
        }
        steps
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
    // by the handles either side and its bp, read the way round that has more
    // of them forward, so a walk along the graph inserts forward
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
        let order = |(a, b): Link| (u8::from(a.reversed) + u8::from(b.reversed), a, b);
        let flipped = (after.flip(), before.flip());
        let reversed = order(flipped) < order((before, after));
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

// A contig's alignments clipped to the stretches no longer one covers, in contig
// order, each with the index of the alignment it is from, and how many bp that
// leaves out
fn apart(alignments: &[Alignment]) -> (Vec<(usize, Alignment)>, i64) {
    let mut order: Vec<usize> = (0..alignments.len()).collect();
    order.sort_by_key(|&i| {
        let query = alignments[i].query;
        (Reverse(query.1 - query.0), query.0)
    });
    let mut placed: BTreeMap<i64, (i64, usize, Alignment)> = BTreeMap::new();
    let mut left_out = 0;
    for i in order {
        let (mut from, end) = alignments[i].query;
        let first = placed.range(..=from).next_back().map_or(from, |(&s, _)| s);
        let mut free = Vec::new();
        for (&start, &(to, _, _)) in placed.range(first..end) {
            free.push((from, start));
            left_out += to.min(end) - start.max(from).min(to);
            from = from.max(to);
        }
        free.push((from, end));
        for stretch in free.into_iter().filter(|(from, to)| from < to) {
            if let Some(piece) = alignments[i].clip(stretch) {
                placed.insert(piece.query.0, (piece.query.1, i, piece));
            }
        }
    }
    let pieces = placed
        .into_values()
        .map(|(_, i, piece)| (i, piece))
        .collect();
    (pieces, left_out)
}

// Which of a contig's alignments, in contig order, are astray: on another of
// the reference's sequences than the nearest ones either side that are LONGER
// times as long, or over ASTRAY bp from where the reference goes between those
// two. Such a one is a stretch that aligns nowhere in place and is like a copy
// elsewhere, and a walk over it would show there as a strand of its own.
fn astray(alignments: &[Alignment], reference: &HashMap<u64, Offset>) -> Vec<bool> {
    let spans: Vec<_> = alignments
        .iter()
        .map(|a| (a.query.1 - a.query.0, a.on_reference(reference)))
        .collect();
    let is_astray = |i: usize, &(bp, at): &(i64, Option<(Offset, Offset)>)| {
        let longer = |&&(other, at): &&(i64, Option<_>)| other >= LONGER * bp && at.is_some();
        let before = spans[..i].iter().rev().find(longer).and_then(|s| s.1);
        let after = spans[i + 1..].iter().find(longer).and_then(|s| s.1);
        let (Some((a, b)), Some((_, from)), Some((to, _))) = (at, before, after) else {
            return false;
        };
        let between = from.1.min(to.1) - ASTRAY..=from.1.max(to.1) + ASTRAY;
        from.0 == to.0
            && [a, b]
                .iter()
                .all(|end| end.0 != from.0 || !between.contains(&end.1))
    };
    spans
        .iter()
        .enumerate()
        .map(|(i, span)| is_astray(i, span))
        .collect()
}

// A contig's alignments as its W lines: clipped apart, then without the pieces
// astray, clipped apart again from what is left of each alignment, so that a
// stretch one astray took from another goes back to it. With the pieces left
// out, and the bp still in a longer alignment.
fn lay_out(
    alignments: Vec<Alignment>,
    reference: &HashMap<u64, Offset>,
) -> (Vec<Alignment>, Vec<Alignment>, i64) {
    let (pieces, left_out) = apart(&alignments);
    let (origins, pieces): (Vec<usize>, Vec<Alignment>) = pieces.into_iter().unzip();
    let flags = astray(&pieces, reference);
    if !flags.contains(&true) {
        return (pieces, Vec::new(), left_out);
    }
    let mut gone: Vec<Vec<(i64, i64)>> = vec![Vec::new(); alignments.len()];
    let mut left = Vec::new();
    for ((origin, piece), astray) in origins.into_iter().zip(pieces).zip(flags) {
        if astray {
            gone[origin].push(piece.query);
            left.push(piece);
        }
    }
    let mut rest = Vec::new();
    for (alignment, gone) in alignments.into_iter().zip(gone) {
        if gone.is_empty() {
            rest.push(alignment);
            continue;
        }
        // the pieces are in contig order, and do not overlap
        let mut from = alignment.query.0;
        for (start, end) in gone.into_iter().chain(once((alignment.query.1, 0))) {
            if from < start {
                rest.extend(alignment.clip((from, start)));
            }
            from = end;
        }
    }
    let (pieces, left_out) = apart(&rest);
    (
        pieces.into_iter().map(|(_, piece)| piece).collect(),
        left,
        left_out,
    )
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
            let length = length(f)?;
            if lengths.insert(node, length).is_some() {
                return Err(format!("segment s{node} has two S lines"));
            }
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
    id.strip_prefix(b"s")
        .and_then(|digits| parse_u64(digits, "").ok())
        .ok_or_else(|| {
            format!(
                "segment {} is not named s and a number, as minigraph names them",
                text(id)
            )
        })
}

// An S line's bp, by its LN:i: tag where it states no sequence
fn length(f: &[&[u8]]) -> Result<i64, String> {
    if f[2] == b"*" {
        let ln = tag(&f[3..], b"LN:i:")
            .ok_or_else(|| format!("{} has no sequence and no LN:i: tag", text(f[1])))?;
        int(ln, "an LN:i: tag")
    } else {
        Ok(i64::try_from(f[2].len()).expect("a sequence fits in memory"))
    }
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

// A segment with a length and no bases
fn put_bare(out: &mut Out, id: &str, bp: i64) -> Result<(), String> {
    out.put(&[b"S", id.as_bytes(), b"*", format!("LN:i:{bp}").as_bytes()])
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
                length: length(f)?,
            };
            let parts = segments.parts(&whole);
            let mut start = 0;
            for part in &parts {
                let end = start + part.length as usize;
                let id = part.handle.node.to_string();
                if f[2] == b"*" {
                    put_bare(out, &id, part.length)?;
                } else {
                    out.put(&[b"S", id.as_bytes(), &f[2][start..end]])?;
                }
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
        put_bare(out, &id.to_string(), bp)?;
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

// By contig, its primary alignments
type Contigs = IndexMap<Vec<u8>, Vec<Alignment>>;

fn read_alignments(gafs: &[String], lengths: &HashMap<u64, i64>) -> Result<Contigs, String> {
    let mut contigs = Contigs::new();
    for gaf in gafs {
        each_line(gaf, |f| {
            if f.len() > 12 && tag(&f[12..], b"tp:A:") == Some(b"P") {
                pansn(f[0])?;
                let alignment = Alignment::read(f, lengths).map_err(|e| format!("{gaf}: {e}"))?;
                contigs.entry(f[0].to_vec()).or_default().push(alignment);
            }
            Ok(())
        })?;
    }
    Ok(contigs)
}

// By contig, its runs of N, from a BED file's first three columns
type Gaps = HashMap<Vec<u8>, Vec<(i64, i64)>>;

fn read_gaps(path: &str) -> Result<Gaps, String> {
    let mut gaps = Gaps::new();
    each_line(path, |f| {
        if f[0].is_empty() || f[0].starts_with(b"#") {
            return Ok(());
        }
        columns(f, 3, path)?;
        let named = |e: String| format!("{path}: {e}");
        let start = int(f[1], "a gap's start").map_err(named)?;
        let end = int(f[2], "a gap's end").map_err(named)?;
        if start < end {
            gaps.entry(f[0].to_vec()).or_default().push((start, end));
        }
        Ok(())
    })?;
    if gaps.is_empty() {
        return Err(format!(
            "{path}: holds no run of N. Leave --gaps out if the assemblies have none"
        ));
    }
    for runs in gaps.values_mut() {
        runs.sort_unstable();
        join_overlaps(runs);
    }
    Ok(gaps)
}

// Spans in order, with each that overlaps or touches the one before joined to it
fn join_overlaps(spans: &mut Vec<(i64, i64)>) {
    spans.dedup_by(|next, held| {
        let joins = next.0 <= held.1;
        if joins {
            held.1 = held.1.max(next.1);
        }
        joins
    });
}

// The haplotypes `gaps` names no contig of: ones with no run of N, or ones the BED
// file calls something else
fn without_gaps(contigs: &Contigs, gaps: &Gaps) -> Result<Vec<String>, String> {
    let mut named = BTreeMap::new();
    for name in contigs.keys() {
        let [sample, hap, _] = pansn(name)?;
        *named.entry((sample, hap)).or_insert(false) |= gaps.contains_key(name);
    }
    Ok(named
        .into_iter()
        .filter(|&(_, named)| !named)
        .map(|((sample, hap), _)| format!("{}#{}", text(sample), text(hap)))
        .collect())
}

// Chooses the indels under SHOWN that go in the graph. The ones each walk needs
// go in every walk that has them, which moves those walks, so each then
// corrects itself alone, by indels no other walk has where it can. Sharing the
// corrections too would move the others again, and that does not settle: 18
// mouse strains' chr9 put a third of their small indels in the graph. A walk
// alone settles again too: its first picks are the largest since it was last
// corrected, often well before where it passed DRIFT, so with them in from the
// start it can pass DRIFT the other way in between.
fn choose_small(contigs: &mut Contigs) {
    let (mut seen, mut shared) = (HashSet::new(), HashSet::new());
    let mut needed = HashSet::new();
    for alignment in contigs.values().flatten() {
        for &indel in &alignment.indels {
            let place = alignment.place(indel);
            if !seen.insert(place) {
                shared.insert(place);
            }
        }
        let more = alignment.settle(|_| true);
        needed.extend(more.into_iter().map(|indel| alignment.place(indel)));
    }
    drop(seen);
    for alignment in contigs.values_mut().flatten() {
        let has = |&indel: &Indel| needed.contains(&alignment.place(indel));
        alignment.small = alignment.indels.iter().copied().filter(has).collect();
        let more = alignment.settle(|indel| !shared.contains(&alignment.place(indel)));
        alignment.small.extend(more);
    }
}

pub fn run(rgfa: &str, gafs: &[String], gaps: Option<&str>, out_path: &str) -> Result<(), String> {
    if rgfa == "-" || fs::metadata(rgfa).is_ok_and(|m| !m.is_file()) {
        return Err(
            "from-gaf reads the rGFA twice, so it needs a file, not stdin or a pipe".into(),
        );
    }
    let gaps = gaps
        .map(|path| Ok::<_, String>((path, read_gaps(path)?)))
        .transpose()?;
    let graph = read_graph(rgfa)?;
    let offsets: HashMap<u64, Offset> = graph
        .reference
        .values()
        .enumerate()
        .flat_map(|(name, segments)| segments.iter().map(move |&(at, node)| (node, (name, at))))
        .collect();
    let (mut left_out, mut astray, mut astray_bp) = (0, 0, 0);
    let mut contigs: Contigs = read_alignments(gafs, &graph.lengths)?
        .into_iter()
        .map(|(name, alignments)| {
            let (pieces, left, bp) = lay_out(alignments, &offsets);
            left_out += bp;
            for alignment in left {
                astray += 1;
                astray_bp += alignment.query.1 - alignment.query.0;
            }
            (name, pieces)
        })
        .collect();
    let mut stops = 0;
    if let Some((path, gaps)) = &gaps {
        if !contigs.keys().any(|name| gaps.contains_key(name)) {
            return Err(format!("{path}: names no contig of the GAFs"));
        }
        let without = without_gaps(&contigs, gaps)?;
        if !without.is_empty() {
            eprintln!("{path} names no contig of {}", without.join(", "));
        }
        for (name, pieces) in &mut contigs {
            let Some(gaps) = gaps.get(name) else {
                continue;
            };
            let mut holes: Vec<_> = pieces.iter().flat_map(|piece| piece.holes(gaps)).collect();
            holes.sort_unstable();
            join_overlaps(&mut holes);
            stops += holes.len();
            *pieces = std::mem::take(pieces)
                .into_iter()
                .flat_map(|piece| piece.without(&holes))
                .collect();
        }
    }
    choose_small(&mut contigs);
    let mut cuts = HashMap::new();
    for alignment in contigs.values().flatten() {
        alignment.cuts(&mut cuts);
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
    let references = walks.len();
    for (name, alignments) in &contigs {
        for alignment in alignments {
            let steps = alignment.walk(&mut segments);
            let start = alignment.query.0;
            walks.push(Walk {
                name: name.clone(),
                start,
                end: start + steps.iter().map(|s| s.length).sum::<i64>(),
                steps,
            });
        }
    }

    if segments.next > 1 << 31 {
        return Err(format!(
            "{rgfa}: its ids leave no room below 2^31 for the {} segments to add; renumber it",
            segments.next - 1 - graph.lengths.keys().max().copied().unwrap_or(0)
        ));
    }

    let mut out = Out::create(out_path)?;
    write_graph(rgfa, &segments, &walks, &mut out)?;
    for walk in &walks {
        out.put_walk(pansn(&walk.name)?, walk.start, walk.end, &walk.steps)?;
    }
    out.finish()?;
    eprintln!("W lines: {}", walks.len() - references);
    for (what, n) in [
        ("segments added for insertions", segments.insertions.len()),
        ("segments cut", cut),
        (
            "bp left out, in a longer alignment already",
            usize::try_from(left_out).expect("an overlap is not negative"),
        ),
        ("stops at runs of N", stops),
        ("alignments left out, far from those either side", astray),
        (
            "bp in them",
            usize::try_from(astray_bp).expect("a span is not negative"),
        ),
    ] {
        if n > 0 {
            eprintln!("{what}: {n}");
        }
    }
    Ok(())
}

// The `changes` and `lines` units of an events file (docs/events-format.md, ADR 0027): each
// line of the walk file on one reference sequence, as the changes it takes that a fold can
// draw or needs, and the bp folded away between them.

use std::collections::HashMap;

use crate::events::Key;
use crate::runs::{Part, Sequence};
use crate::simplify::{Stretch, kept, skipped};
use crate::walk_file::in_order;

// A departure record's leave and rejoin, with its bases missing, and how many of those are N
pub struct Break {
    pub ends: Key,
    pub n: u64,
}

// A sequence's departure records by path and where on the contig each starts
pub type Breaks = HashMap<(Vec<u8>, u64), Break>;

// Where a part comes on to the reference and which way, and where it goes off it
struct Ends {
    enter: (u64, u8),
    exit: (u64, u8),
}

// A row of the `lines` unit, but for the numbers of its changes
struct Line {
    path: Vec<u8>,
    frag: u64,
    start: u64,
    end: u64,
    lead: i64,
    tail: i64,
    ends: Ends,
    // the bases missing before it and how many of those are N, but on its contig's first
    missing: Option<(u64, u64)>,
    // each change, and whether the line takes it the other way round
    changes: Vec<(Key, bool)>,
    // where something is folded away, as how many changes come before it, with the bp that
    // adds and the bp it skips
    folded: Vec<(usize, i64, i64)>,
}

fn strand(s: &Stretch) -> u8 {
    if s.reverse { b'-' } else { b'+' }
}

// where a walk comes on to a stretch, and where it goes off it
fn on(sequence: &Sequence, s: &Stretch) -> (u64, u8) {
    let at = sequence.position(if s.reverse { s.to } else { s.from }, !s.reverse);
    (at as u64, strand(s))
}

fn off(sequence: &Sequence, s: &Stretch) -> (u64, u8) {
    let at = sequence.position(if s.reverse { s.from } else { s.to }, s.reverse);
    (at as u64, strand(s))
}

impl Line {
    // The row of a part, with whether the change before each of its `stretches` is kept
    fn new(
        sequence: &Sequence,
        part: Part,
        ends: Ends,
        missing: Option<(u64, u64)>,
        kept: &[bool],
    ) -> Line {
        let stretches = &part.walk.stretches;
        let mut changes = Vec::new();
        let mut folded: Vec<(usize, i64, i64)> = Vec::new();
        for k in 1..stretches.len() {
            let own = stretches[k].own;
            if kept[k] {
                let (leave, ls) = off(sequence, &stretches[k - 1]);
                let (rejoin, rs) = on(sequence, &stretches[k]);
                let key = Key::new(leave, ls, rejoin, rs, own as u64, 0);
                changes.push((key, (key.leave, key.leave_strand) != (leave, ls)));
            } else {
                let (from, to) = skipped(&stretches[k - 1], &stretches[k]);
                let skips = sequence.offsets[to as usize] - sequence.offsets[from as usize];
                match folded.last_mut().filter(|f| f.0 == changes.len()) {
                    Some(held) => (held.1, held.2) = (held.1 + own, held.2 + skips),
                    None => folded.push((changes.len(), own, skips)),
                }
            }
        }
        Line {
            path: part.path,
            frag: part.frag,
            start: part.start,
            end: part.end,
            lead: part.walk.lead,
            tail: part.walk.tail,
            ends,
            missing,
            changes,
            folded,
        }
    }
}

// The bases missing between a part and the contig's next one on the sequence, and how many of
// those are N, by the walk file's departure record from the one to the other
fn missing_between(
    (part, ends): (&Part, &Ends),
    (next, after): (&Part, &Ends),
    breaks: &Breaks,
) -> Result<(u64, u64), String> {
    let from = part.end - part.walk.tail as u64;
    let own = next.start + next.walk.lead as u64 - from;
    let stated = |missing| {
        let ((leave, ls), (rejoin, rs)) = (ends.exit, after.enter);
        Key::new(leave, ls, rejoin, rs, own, missing)
    };
    match breaks.get(&(part.path.clone(), from)) {
        Some(held) if held.ends == stated(held.ends.missing) => Ok((held.ends.missing, held.n)),
        // it goes on where it left off
        None if own == 0 => Ok((0, 0)),
        _ => Err(format!(
            "path {}: no departure record goes from {from} on the contig, where a line leaves \
             the reference, to {}, where the next one rejoins it",
            String::from_utf8_lossy(&part.path),
            from + own
        )),
    }
}

// Whether a reader can join a row to the one before it. Not over a gap in the assembly, nor where
// the graph lacks some of the contig and the row reads on further along: joined, that would be a
// deletion that nobody knows of
fn joins(before: &Ends, (missing, n): (u64, u64), after: &Ends) -> bool {
    let ((leave, from), (rejoin, to)) = (before.exit, after.enter);
    let further = from == to
        && if to == b'-' {
            rejoin < leave
        } else {
            rejoin > leave
        };
    n == 0 && !(missing > 0 && further)
}

// The rows of a contig's parts, in its order. Which changes are kept goes by all the rows
// together that a reader can join
fn contig(
    sequence: &Sequence,
    parts: Vec<Part>,
    breaks: &Breaks,
    floor: i64,
) -> Result<Vec<Line>, String> {
    let ends: Vec<Ends> = parts
        .iter()
        .map(|part| {
            let stretches = &part.walk.stretches;
            Ends {
                enter: on(sequence, &stretches[0]),
                exit: off(sequence, &stretches[stretches.len() - 1]),
            }
        })
        .collect();
    let mut missing = vec![None];
    for k in 1..parts.len() {
        missing.push(Some(missing_between(
            (&parts[k - 1], &ends[k - 1]),
            (&parts[k], &ends[k]),
            breaks,
        )?));
    }
    // each stretch's, for the parts in order
    let mut all: Vec<Vec<bool>> = Vec::with_capacity(parts.len());
    let mut from = 0;
    for to in 1..=parts.len() {
        let apart = |between| !joins(&ends[to - 1], between, &ends[to]);
        if to == parts.len() || missing[to].is_some_and(apart) {
            let mut rows = Vec::with_capacity(to - from);
            let mut stretches = Vec::new();
            for part in &parts[from..to] {
                rows.push(stretches.len());
                stretches.extend_from_slice(&part.walk.stretches);
            }
            let kept = kept(&stretches, &rows, &sequence.offsets, floor);
            for (part, &first) in parts[from..to].iter().zip(&rows) {
                all.push(kept[first..first + part.walk.stretches.len()].to_vec());
            }
            from = to;
        }
    }
    Ok(parts
        .into_iter()
        .zip(ends)
        .zip(missing)
        .zip(all)
        .map(|(((part, ends), missing), kept)| Line::new(sequence, part, ends, missing, &kept))
        .collect())
}

fn list<T>(items: &[T], text: impl Fn(&T) -> String) -> String {
    if items.is_empty() {
        return ".".to_string();
    }
    items.iter().map(text).collect::<Vec<_>>().join(",")
}

// The rows of a sequence's `changes` unit and of its `lines` unit, and how many each has
pub struct Units {
    pub changes: Vec<u8>,
    pub lines: Vec<u8>,
    pub counts: (usize, usize),
}

pub fn units(
    walks: &str,
    sequence: &Sequence,
    breaks: &Breaks,
    floor: i64,
    threads: usize,
) -> Result<Units, String> {
    // the parts of each contig, which are in its order and side by side
    let mut contigs = Vec::new();
    let mut from = 0;
    for to in 1..=sequence.len() {
        if to == sequence.len() || sequence.path(to) != sequence.path(from) {
            contigs.push(from..to);
            from = to;
        }
    }
    let lines: Vec<Line> = in_order(walks, contigs.len(), threads, |_, c| {
        let parts = contigs[c]
            .clone()
            .map(|k| sequence.part(k))
            .collect::<Result<_, _>>()?;
        contig(sequence, parts, breaks, floor)
    })?
    .into_iter()
    .flatten()
    .collect();
    let mut distinct: Vec<Key> = lines
        .iter()
        .flat_map(|line| line.changes.iter().map(|c| c.0))
        .collect();
    distinct.sort_unstable();
    distinct.dedup();
    let mut before = 0;
    let mut changes = String::new();
    for c in &distinct {
        changes.push_str(&format!(
            "{}\t{}{}\t{}\t{}\n",
            c.leave - before,
            c.leave_strand as char,
            c.rejoin_strand as char,
            c.rejoin - c.leave,
            c.own
        ));
        before = c.leave;
    }
    let mut rows = in_order(walks, lines.len(), threads, |_, k| {
        let line = &lines[k];
        let missing = line
            .missing
            .map_or(".\t.".to_string(), |(missing, n)| format!("{missing}\t{n}"));
        let mut last = 0;
        let mut taken = Vec::new();
        for (change, turned) in &line.changes {
            let number = distinct.binary_search(change).expect("it holds each") as i64;
            taken.push(2 * (number - last) + i64::from(*turned));
            last = number;
        }
        let mut last = 0;
        let mut places = Vec::new();
        for &(place, _, _) in &line.folded {
            places.push(place - last);
            last = place;
        }
        let row = format!(
            "{}\t{}\t{}\t{}\t{missing}\t{}\t{}\t{}\t{}\t{}\t{}\t{}\t{}\t{}\n",
            String::from_utf8_lossy(&line.path),
            line.frag,
            line.start,
            line.end,
            line.lead,
            line.tail,
            line.ends.enter.0,
            line.ends.enter.1 as char,
            line.ends.exit.0,
            list(&taken, i64::to_string),
            list(&places, usize::to_string),
            list(&line.folded, |f| f.1.to_string()),
            list(&line.folded, |f| f.2.to_string()),
        );
        Ok((line.ends.enter.0, k, row))
    })?;
    // by where they come on to the reference, so that haplotypes alike are side by side
    rows.sort_unstable();
    Ok(Units {
        changes: changes.into_bytes(),
        lines: rows.iter().flat_map(|r| r.2.bytes()).collect(),
        counts: (distinct.len(), rows.len()),
    })
}

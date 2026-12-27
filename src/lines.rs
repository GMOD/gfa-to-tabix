// The `changes` and `lines` units of an events file (docs/events-format.md, ADR 0027): each
// line of the walk file on one reference sequence, as the changes it takes that a fold can
// draw or needs, and the bp folded away between them.

use std::collections::HashMap;

use crate::events::Key;
use crate::runs::{Part, Sequence};
use crate::simplify::{kept, skipped};
use crate::walk_file::in_order;

// A departure record's leave and rejoin, with its bases missing, and how many of those are N
pub struct Break {
    pub ends: Key,
    pub n: u64,
}

// A sequence's departure records by path and where on the contig each starts
pub type Breaks = HashMap<(Vec<u8>, u64), Break>;

// A row of the `lines` unit, but for the numbers of its changes
struct Line {
    path: Vec<u8>,
    frag: u64,
    start: u64,
    end: u64,
    lead: i64,
    tail: i64,
    // where it comes on to the reference and which way, and where it goes off
    enter: (u64, u8),
    exit: (u64, u8),
    // each change, and whether the line takes it the other way round
    changes: Vec<(Key, bool)>,
    // where something is folded away, as how many changes come before it, with the bp that
    // adds and the bp it skips
    folded: Vec<(usize, i64, i64)>,
}

impl Line {
    fn new(sequence: &Sequence, part: Part, floor: i64) -> Line {
        let stretches = &part.walk.stretches;
        let strand = |reverse| if reverse { b'-' } else { b'+' };
        // where a walk comes on to a stretch, and where it goes off it
        let on = |k: usize| {
            let s = &stretches[k];
            let at = sequence.position(if s.reverse { s.to } else { s.from }, !s.reverse);
            (at as u64, strand(s.reverse))
        };
        let off = |k: usize| {
            let s = &stretches[k];
            let at = sequence.position(if s.reverse { s.from } else { s.to }, s.reverse);
            (at as u64, strand(s.reverse))
        };
        let mut changes = Vec::new();
        let mut folded: Vec<(usize, i64, i64)> = Vec::new();
        let kept = kept(stretches, &sequence.offsets, floor);
        for k in 1..stretches.len() {
            let own = stretches[k].own;
            if kept[k] {
                let ((leave, ls), (rejoin, rs)) = (off(k - 1), on(k));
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
            enter: on(0),
            exit: off(stretches.len() - 1),
            path: part.path,
            frag: part.frag,
            start: part.start,
            end: part.end,
            lead: part.walk.lead,
            tail: part.walk.tail,
            changes,
            folded,
        }
    }

    // The bases missing between this line and the contig's next one on the sequence, and how
    // many of those are N, by the walk file's departure record from the one to the other
    fn break_before(&self, next: &Line, breaks: &Breaks) -> Result<(u64, u64), String> {
        let from = self.end - self.tail as u64;
        let own = next.start + next.lead as u64 - from;
        let ends = |missing| {
            let ((leave, ls), (rejoin, rs)) = (self.exit, next.enter);
            Key::new(leave, ls, rejoin, rs, own, missing)
        };
        match breaks.get(&(self.path.clone(), from)) {
            Some(held) if held.ends == ends(held.ends.missing) => Ok((held.ends.missing, held.n)),
            // it goes on where it left off
            None if own == 0 => Ok((0, 0)),
            _ => Err(format!(
                "path {}: no departure record goes from {from} on the contig, where a line leaves \
                 the reference, to {}, where the next one rejoins it",
                String::from_utf8_lossy(&self.path),
                from + own
            )),
        }
    }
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
    let lines = in_order(walks, sequence.len(), threads, |_, k| {
        Ok(Line::new(sequence, sequence.part(k)?, floor))
    })?;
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
        let previous = k.checked_sub(1).map(|k| &lines[k]);
        let missing = match previous.filter(|p| p.path == line.path) {
            Some(previous) => {
                let (missing, n) = previous.break_before(line, breaks)?;
                format!("{missing}\t{n}")
            }
            None => ".\t.".to_string(),
        };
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
            line.enter.0,
            line.enter.1 as char,
            line.exit.0,
            list(&taken, i64::to_string),
            list(&places, usize::to_string),
            list(&line.folded, |f| f.1.to_string()),
            list(&line.folded, |f| f.2.to_string()),
        );
        Ok((line.enter.0, k, row))
    })?;
    // by where they come on to the reference, so that haplotypes alike are side by side
    rows.sort_unstable();
    Ok(Units {
        changes: changes.into_bytes(),
        lines: rows.iter().flat_map(|r| r.2.bytes()).collect(),
        counts: (distinct.len(), rows.len()),
    })
}

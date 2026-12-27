// Every line of a walk file on one reference sequence, whole and in order, from its
// tiles' and detail units' walk rows: the stretches of reference it reads and the
// bp of its own between them. A line's `blocks` rows say what its detail rows do
// and are not read. Given the assemblies' runs of N, a line ends at each segment one
// lies on, as `--walks --gaps` ends it (docs/adr/0024). A walk file states no bases, so
// that is every such segment, where `--walks` spares one whose bases have no N.

use std::collections::{HashMap, HashSet};
use std::fs::File;

use crate::gaps::{Gaps, n_within};
use crate::simplify::{Stretch, Walk};
use crate::walk_file::{
    Entry, Place, Reference, Route, Table, WalkFile, cols, in_order, number, read_unit, tokens,
};

// A piece of a line, the part in one tile, whose stretches are packed at `at`
struct Piece {
    path: Vec<u8>,
    frag: u64,
    piece: u32,
    // how many of the piece's steps on a run of N come before it, each the end of a line
    ended: u32,
    start: u64,
    tile: usize,
    at: usize,
}

struct Tile {
    // where each node of its reference starts, and where the last ends
    starts: Vec<i64>,
    end: i64,
    pieces: Vec<Piece>,
    packed: Vec<u8>,
    // the greatest id of a node in it
    greatest: u64,
}

// Consecutive pieces of a line, on one reference sequence
pub struct Part {
    pub path: Vec<u8>,
    pub frag: u64,
    // its first piece, with how many ends of a line at a run of N are in that piece before
    // it, and its last piece
    pub first: (u32, u32),
    pub last: u32,
    // where on its contig it starts and ends
    pub start: u64,
    pub end: u64,
    pub walk: Walk,
}

pub struct Sequence {
    // the bp before each reference node, and after the last
    pub offsets: Vec<i64>,
    pub greatest: u64,
    // the first node of each tile
    first: Vec<u32>,
    packed: Vec<Vec<u8>>,
    // the pieces of each part, in order
    parts: Vec<Vec<Piece>>,
}

fn push(out: &mut Vec<u8>, mut n: u64) {
    while n >= 128 {
        out.push(n as u8 | 128);
        n >>= 7;
    }
    out.push(n as u8);
}

fn pull(from: &[u8], at: &mut usize) -> u64 {
    let (mut n, mut shift) = (0, 0);
    loop {
        let byte = from[*at];
        *at += 1;
        n |= u64::from(byte & 127) << shift;
        if byte < 128 {
            return n;
        }
        shift += 7;
    }
}

// A walk row's stretches, each as (from, to, reverse) on the tile's reference with the
// walk's own steps before it, and those after the last
type Row<'a> = (Vec<((usize, usize, bool), Own<'a>)>, Own<'a>);

// The bp of the walk's own steps along a route
#[derive(Clone, Copy, Default)]
struct Own<'a> {
    bp: u64,
    steps: &'a [u64],
    reverse: bool,
}

impl Own<'_> {
    fn each(self) -> impl Iterator<Item = u64> {
        let n = self.steps.len();
        (0..n).map(move |k| self.steps[if self.reverse { n - 1 - k } else { k }])
    }
}

fn walk_row<'a>(
    c: &[&[u8]],
    reference: &Reference,
    routes: &'a [Route],
    what: &str,
) -> Result<Row<'a>, String> {
    let row = || {
        format!(
            "{what}: the walk row of {} piece {}",
            String::from_utf8_lossy(c[4]),
            String::from_utf8_lossy(c[7])
        )
    };
    let wanted = number(c[8], what)?;
    let mut on = reference.place(number(c[9], what)?, what)?;
    let mut stretches = Vec::new();
    let (mut own, mut steps, mut id) = (Own::default(), 0, 0i64);
    let mut ended = false;
    let turned = |place: Place| Place {
        at: place.at,
        along: !place.along,
    };
    for (k, t) in tokens(c[10], what)?.into_iter().enumerate() {
        id += t.div_euclid(2);
        let route = routes
            .get(id as usize)
            .ok_or_else(|| format!("{} takes route {id}, which is not listed", row()))?;
        let reverse = t.rem_euclid(2) == 1;
        let (entry, exit) = if reverse {
            (route.exit.map(turned), route.entry.map(turned))
        } else {
            (route.entry, route.exit)
        };
        if ended {
            return Err(format!("{} goes on past a route with no exit", row()));
        }
        if let Some(entry) = entry {
            let behind = if on.along {
                entry.at < on.at
            } else {
                entry.at > on.at
            };
            if entry.along != on.along || behind {
                return Err(format!("{} leaves by a step it has not reached", row()));
            }
            let (from, to) = (on.at.min(entry.at), on.at.max(entry.at) + 1);
            stretches.push(((from, to, !on.along), own));
            steps += (to - from) as u64;
        } else if k > 0 || exit != Some(on) {
            return Err(format!("{} has a route with no entry inside it", row()));
        }
        own = Own {
            bp: route.own,
            steps: &route.steps,
            reverse,
        };
        steps += route.steps.len() as u64;
        match exit {
            Some(exit) => on = exit,
            None => ended = true,
        }
    }
    if !ended {
        let left = wanted
            .checked_sub(steps)
            .filter(|&left| left > 0)
            .map(|left| left as usize);
        let last = left.and_then(|left| {
            if on.along {
                Some(on.at + left - 1).filter(|&at| at < reference.positions.len())
            } else {
                on.at.checked_sub(left - 1)
            }
        });
        let last = last.ok_or_else(|| format!("{} is not of {wanted} steps", row()))?;
        stretches.push(((on.at.min(last), on.at.max(last) + 1, !on.along), own));
        own = Own::default();
    } else if steps != wanted {
        return Err(format!("{} is of {steps} steps, not {wanted}", row()));
    }
    Ok((stretches, own))
}

// A piece's stretches, as (from, to, reverse, own bp before), and its own bp after them
#[derive(Default)]
struct Held {
    start: u64,
    stretches: Vec<(usize, usize, bool, u64)>,
    tail: u64,
}

// A row's walk from `start`, ended at each step that one of `runs` lies on, which is in
// no piece: the pieces before, between and after those, with nothing in one where a
// piece starts or ends on such a step
fn held(row: Row, start: u64, reference: &Reference, runs: &[(i64, i64)]) -> Vec<Held> {
    let (stretches, tail) = row;
    let length = |at: usize| reference.positions[at].1;
    let bp = |(from, to, _): (usize, usize, bool)| (from..to).map(length).sum::<u64>();
    let on_n = |at: u64, bp: u64| n_within(runs, at as i64, (at + bp) as i64) > 0;
    let whole = tail.bp
        + stretches
            .iter()
            .map(|&(s, own)| own.bp + bp(s))
            .sum::<u64>();
    if runs.is_empty() || !on_n(start, whole) {
        let stretches = stretches
            .into_iter()
            .map(|((from, to, reverse), own)| (from, to, reverse, own.bp))
            .collect();
        return vec![Held {
            start,
            stretches,
            tail: tail.bp,
        }];
    }
    let mut out = vec![Held {
        start,
        ..Held::default()
    }];
    let mut at = start;
    let mut step = |bp: u64, place: Option<(usize, bool, bool)>| {
        let more = out.len() > 1;
        let held = out.last_mut().expect("a piece is open");
        if on_n(at, bp) {
            // a run of N can be many steps, which end one line
            if more && held.stretches.is_empty() && held.tail == 0 {
                held.start = at + bp;
            } else {
                out.push(Held {
                    start: at + bp,
                    ..Held::default()
                });
            }
        } else {
            match (place, held.stretches.last_mut()) {
                (None, _) => held.tail += bp,
                (Some((node, false, false)), Some(last)) if last.1 == node && held.tail == 0 => {
                    last.1 += 1;
                }
                (Some((node, true, false)), Some(last)) if last.0 == node + 1 && held.tail == 0 => {
                    last.0 = node;
                }
                (Some((node, reverse, _)), _) => {
                    let own = std::mem::take(&mut held.tail);
                    held.stretches.push((node, node + 1, reverse, own));
                }
            }
        }
        at += bp;
    };
    for ((from, to, reverse), own) in stretches {
        own.each().for_each(|bp| step(bp, None));
        // a stretch's first node starts one, whatever is before it
        for k in 0..to - from {
            let node = if reverse { to - 1 - k } else { from + k };
            step(length(node), Some((node, reverse, k == 0)));
        }
    }
    tail.each().for_each(|bp| step(bp, None));
    out
}

fn tile(
    walks: &WalkFile,
    gaps: &Gaps,
    name: &str,
    file: &mut File,
    entry: &Entry,
    details: &[&Entry],
    number_of: usize,
) -> Result<Tile, String> {
    let what = format!("{}: {name} tile {}", walks.path, entry.name);
    let rows = walks.unit(file, name, entry)?;
    let reference = Reference::read(&rows, &what)?;
    let mut out = Tile {
        starts: reference
            .positions
            .iter()
            .map(|&(_, _, s)| s as i64)
            .collect(),
        end: 0,
        pieces: Vec::new(),
        packed: Vec::new(),
        greatest: 0,
    };
    let mut at = entry.start as i64;
    for &(handle, length, start) in &reference.positions {
        // a hole, or a tile whose first node is not where the table says
        if start as i64 != at {
            return Err(format!(
                "{what}: its reference has a node at {start} and none before it from {at}"
            ));
        }
        at += length as i64;
        out.greatest = out.greatest.max(handle >> 1);
    }
    out.end = at;
    // the pieces the tile says are in a detail unit, less those read from one
    let mut moved: HashSet<[Vec<u8>; 3]> = HashSet::new();
    let mut read = |rows: &[u8], what: &str| -> Result<(), String> {
        let routes = reference.routes(rows, what)?;
        for line in rows.split(|&b| b == b'\n') {
            let c = cols(line);
            if c.len() > 5 && c[3] == b"nodes" {
                let greatest: i64 = tokens(c[4], what)?.iter().sum();
                out.greatest = out.greatest.max(greatest as u64);
            }
            let piece = || [c[4], c[5], c[7]].map(<[u8]>::to_vec);
            if c.len() == 11 && c[3] == b"abridged" {
                moved.insert(piece());
            }
            if c.len() < 11 || c[3] != b"walk" {
                continue;
            }
            moved.remove(&piece());
            let row = walk_row(&c, &reference, &routes, what)?;
            let runs = gaps.get(c[4]).map_or(&[][..], Vec::as_slice);
            let start = number(c[6], what)?;
            for (ended, held) in held(row, start, &reference, runs).into_iter().enumerate() {
                out.pieces.push(Piece {
                    path: c[4].to_vec(),
                    frag: number(c[5], what)?,
                    piece: number(c[7], what)? as u32,
                    ended: ended as u32,
                    start: held.start,
                    tile: number_of,
                    at: out.packed.len(),
                });
                push(&mut out.packed, held.stretches.len() as u64);
                for (from, to, reverse, own) in held.stretches {
                    push(&mut out.packed, from as u64);
                    push(&mut out.packed, 2 * (to - from) as u64 + u64::from(reverse));
                    push(&mut out.packed, own);
                }
                push(&mut out.packed, held.tail);
            }
        }
        Ok(())
    };
    read(&rows, &what)?;
    for detail in details {
        let rows = walks.unit(file, name, detail)?;
        read(&rows, &format!("{what} detail {}", detail.name))?;
    }
    if let Some([path, frag, piece]) = moved.iter().min() {
        let text = String::from_utf8_lossy;
        return Err(format!(
            "{what}: piece {} of path {} from {} is in no detail unit its table lists",
            text(piece),
            text(path),
            text(frag)
        ));
    }
    Ok(out)
}

impl Sequence {
    pub fn read(
        walks: &WalkFile,
        gaps: &Gaps,
        name: &str,
        table: &Table,
        threads: usize,
    ) -> Result<Sequence, String> {
        let entries = table.of_kind("tile");
        let details = table.details();
        let tiles = in_order(&walks.path, entries.len(), threads, |file, k| {
            let own = details
                .get(entries[k].name.as_str())
                .map_or(&[][..], Vec::as_slice);
            tile(walks, gaps, name, file, entries[k], own, k)
        })?;
        let mut out = Sequence {
            offsets: Vec::new(),
            greatest: 0,
            first: Vec::new(),
            packed: Vec::new(),
            parts: Vec::new(),
        };
        let mut lines: HashMap<(Vec<u8>, u64), Vec<Piece>> = HashMap::new();
        let mut end = None;
        for tile in tiles {
            if end.is_some_and(|end| tile.starts.first() != Some(&end)) {
                return Err(format!(
                    "{}: {name} has a hole at {}: a coarse file is not written of one yet",
                    walks.path,
                    end.unwrap_or_default()
                ));
            }
            end = Some(tile.end);
            out.first.push(out.offsets.len() as u32);
            out.offsets.extend(tile.starts);
            out.greatest = out.greatest.max(tile.greatest);
            out.packed.push(tile.packed);
            for piece in tile.pieces {
                lines
                    .entry((piece.path.clone(), piece.frag))
                    .or_default()
                    .push(piece);
            }
        }
        if end.is_some_and(|end| end as u64 != table.length) {
            return Err(format!(
                "{}: {name}'s tiles end at {}, and its table says it is {} bp",
                walks.path,
                end.unwrap_or_default(),
                table.length
            ));
        }
        out.offsets.extend(end);
        for (_, mut pieces) in lines {
            pieces.sort_unstable_by_key(|p| (p.piece, p.ended));
            for piece in pieces {
                match out.parts.last_mut().and_then(|part| part.last()) {
                    Some(last)
                        if last.path == piece.path
                            && last.frag == piece.frag
                            && last.piece + 1 == piece.piece
                            && piece.ended == 0 =>
                    {
                        out.parts.last_mut().expect("a part is open").push(piece);
                    }
                    _ => out.parts.push(vec![piece]),
                }
            }
        }
        out.parts
            .sort_unstable_by(|a, b| key(&a[0]).cmp(&key(&b[0])));
        Ok(out)
    }

    pub fn len(&self) -> usize {
        self.parts.len()
    }

    // The part numbered `k`, its pieces joined: two stretches either side of a tile's
    // edge are one where the walk reads on
    pub fn part(&self, k: usize) -> Result<Part, String> {
        let pieces = &self.parts[k];
        let mut stretches: Vec<Stretch> = Vec::new();
        let (mut lead, mut own) = (0, 0);
        let mut at = pieces[0].start;
        for piece in pieces {
            if piece.start != at {
                return Err(format!(
                    "path {} from {}: piece {} starts at {}, and the one before it ends at {at}",
                    String::from_utf8_lossy(&piece.path),
                    piece.frag,
                    piece.piece,
                    piece.start
                ));
            }
            let packed = &self.packed[piece.tile];
            let first = self.first[piece.tile];
            let mut from = piece.at;
            for _ in 0..pull(packed, &mut from) {
                let start = first + pull(packed, &mut from) as u32;
                let length = pull(packed, &mut from);
                let (end, reverse) = (start + (length / 2) as u32, length % 2 == 1);
                let before = pull(packed, &mut from);
                own += before as i64;
                at += before + (self.offsets[end as usize] - self.offsets[start as usize]) as u64;
                match stretches.last_mut() {
                    None => {
                        lead = own;
                        stretches.push(Stretch {
                            from: start,
                            to: end,
                            reverse,
                            own: 0,
                        });
                    }
                    Some(last) if own == 0 && !reverse && !last.reverse && start == last.to => {
                        last.to = end;
                    }
                    Some(last) if own == 0 && reverse && last.reverse && end == last.from => {
                        last.from = start;
                    }
                    Some(_) => stretches.push(Stretch {
                        from: start,
                        to: end,
                        reverse,
                        own,
                    }),
                }
                own = 0;
            }
            let tail = pull(packed, &mut from);
            own += tail as i64;
            at += tail;
        }
        Ok(Part {
            path: pieces[0].path.clone(),
            frag: pieces[0].frag,
            first: (pieces[0].piece, pieces[0].ended),
            last: pieces[0].piece + pieces.len() as u32 - 1,
            start: pieces[0].start,
            end: at,
            walk: Walk {
                lead,
                stretches,
                tail: own,
            },
        })
    }
}

fn key(piece: &Piece) -> (&[u8], u64, u32, u32) {
    (&piece.path, piece.frag, piece.piece, piece.ended)
}

pub fn table(walks: &WalkFile, file: &mut File, k: usize) -> Result<Table, String> {
    let (name, offset, length) = &walks.sequences[k];
    let text = read_unit(file, &walks.path, *offset, *length)?;
    Table::read(walks, name, &text)
}

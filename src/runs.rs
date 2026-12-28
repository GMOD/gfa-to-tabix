// The lines of a walk file on one reference sequence, whole and in order, from its tiles'
// and detail units' walk rows: the stretches of reference each reads and the bp of its own
// between them. A line that leaves the sequence for another of the reference and comes
// back is a part for each stay. A line's `blocks` rows say what its detail rows do and are
// not read.

use std::collections::{HashMap, HashSet};

use crate::simplify::{Stretch, Walk};
use crate::walk_file::{Place, Reference, Route, cols, number, tokens};

// A piece of a line, the part in one tile, whose stretches are packed at `at`
struct Piece {
    path: Vec<u8>,
    frag: u64,
    piece: u32,
    start: u64,
    at: usize,
}

// A piece with the number of the tile it is in
type InTile = (usize, Piece);

// A tile's reference and the pieces in it
pub struct Tile {
    // where each node of its reference starts, and its bp
    nodes: Vec<(u64, u64)>,
    pieces: Vec<Piece>,
    packed: Vec<u8>,
    // the pieces the tile says are in a detail unit, less those read from one
    moved: HashSet<[Vec<u8>; 3]>,
}

// Consecutive pieces of a line, on one reference sequence
pub struct Part {
    pub path: Vec<u8>,
    pub frag: u64,
    // where on its contig it starts and ends
    pub start: u64,
    pub end: u64,
    pub walk: Walk,
}

pub struct Sequence {
    // the bp of the reference before each of its nodes, and after the last, holes left out
    pub offsets: Vec<i64>,
    // each hole's place on that scale, with the bp of it and of those before it
    holes: Vec<(i64, u64)>,
    // the first node of each tile
    first: Vec<u32>,
    packed: Vec<Vec<u8>>,
    // the pieces of each part, in order, each with its tile
    parts: Vec<Vec<InTile>>,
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

// Packs a walk row's stretches, how many first, each as the walk's own bp before it and
// its nodes of the tile's reference, then the walk's own bp after the last
fn pack(
    out: &mut Vec<u8>,
    c: &[&[u8]],
    reference: &Reference,
    routes: &[Route],
    what: &str,
) -> Result<(), String> {
    let row = || {
        format!(
            "{what}: the walk row of {} piece {}",
            String::from_utf8_lossy(c[4]),
            String::from_utf8_lossy(c[7])
        )
    };
    let wanted = number(c[8], what)?;
    let mut on = reference.place(number(c[9], what)?, what)?;
    let mut stretches: Vec<(usize, usize, bool, u64)> = Vec::new();
    let (mut own, mut steps, mut id) = (0, 0, 0i64);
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
        let (entry, exit) = if t.rem_euclid(2) == 1 {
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
            stretches.push((from, to, !on.along, own));
            steps += (to - from) as u64;
        } else if k > 0 || exit != Some(on) {
            return Err(format!("{} has a route with no entry inside it", row()));
        }
        own = route.own;
        steps += route.steps;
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
        stretches.push((on.at.min(last), on.at.max(last) + 1, !on.along, own));
        own = 0;
    } else if steps != wanted {
        return Err(format!("{} is of {steps} steps, not {wanted}", row()));
    }
    push(out, stretches.len() as u64);
    for (from, to, reverse, own) in stretches {
        push(out, own);
        push(out, from as u64);
        push(out, 2 * (to - from) as u64 + u64::from(reverse));
    }
    push(out, own);
    Ok(())
}

impl Tile {
    pub fn new(reference: &Reference) -> Tile {
        let nodes = reference.positions.iter();
        Tile {
            nodes: nodes.map(|&(_, length, start)| (start, length)).collect(),
            pieces: Vec::new(),
            packed: Vec::new(),
            moved: HashSet::new(),
        }
    }

    // Adds the pieces of the tile's own rows, or of one of its detail units'
    pub fn read(
        &mut self,
        rows: &[u8],
        reference: &Reference,
        routes: &[Route],
        what: &str,
    ) -> Result<(), String> {
        for line in rows.split(|&b| b == b'\n') {
            let c = cols(line);
            let piece = || [c[4], c[5], c[7]].map(<[u8]>::to_vec);
            if c.len() > 10 && c[3] == b"abridged" {
                self.moved.insert(piece());
            } else if c.len() > 10 && c[3] == b"walk" {
                self.moved.remove(&piece());
                self.pieces.push(Piece {
                    path: c[4].to_vec(),
                    frag: number(c[5], what)?,
                    piece: number(c[7], what)? as u32,
                    start: number(c[6], what)?,
                    at: self.packed.len(),
                });
                pack(&mut self.packed, &c, reference, routes, what)?;
            }
        }
        Ok(())
    }

    // Refuses a tile with a piece in a detail unit that was not read
    pub fn whole(self, what: &str) -> Result<Tile, String> {
        match self.moved.iter().min() {
            None => Ok(self),
            Some([path, frag, piece]) => {
                let text = String::from_utf8_lossy;
                Err(format!(
                    "{what}: piece {} of path {} from {} is in no detail unit its table lists",
                    text(piece),
                    text(path),
                    text(frag)
                ))
            }
        }
    }
}

impl Sequence {
    // The tiles of a sequence of `length` bp with these holes, in order
    pub fn new(
        tiles: Vec<Tile>,
        holes: &[(u64, u64)],
        length: u64,
        what: &str,
    ) -> Result<Sequence, String> {
        let mut out = Sequence {
            offsets: Vec::new(),
            holes: Vec::new(),
            first: Vec::new(),
            packed: Vec::new(),
            parts: Vec::new(),
        };
        let mut lines: HashMap<(Vec<u8>, u64), Vec<InTile>> = HashMap::new();
        // where the nodes so far end, and the bp of the holes among them
        let (mut end, mut gone) = (0, 0);
        let mut holes = holes.iter();
        for (k, tile) in tiles.into_iter().enumerate() {
            out.first.push(out.offsets.len() as u32);
            for (start, bp) in tile.nodes {
                if start != end {
                    if holes.next() != Some(&(end, start)) {
                        return Err(format!(
                            "{what} has a node at {start} and none before it from {end}, and no \
                             #hole line says so"
                        ));
                    }
                    let at = end - gone;
                    gone += start - end;
                    out.holes.push((at as i64, gone));
                }
                out.offsets.push((start - gone) as i64);
                end = start + bp;
            }
            out.packed.push(tile.packed);
            for piece in tile.pieces {
                let line = (piece.path.clone(), piece.frag);
                lines.entry(line).or_default().push((k, piece));
            }
        }
        if end != length || holes.next().is_some() {
            return Err(format!(
                "{what}: its tiles end at {end}, and it is {length} bp with {} holes",
                out.holes.len() + holes.len()
            ));
        }
        out.offsets.push((end - gone) as i64);
        for mut pieces in lines.into_values() {
            pieces.sort_unstable_by_key(|(_, p)| p.piece);
            for (k, piece) in pieces {
                match out.parts.last_mut() {
                    Some(part)
                        if part.last().is_some_and(|(_, last)| {
                            last.path == piece.path
                                && last.frag == piece.frag
                                && last.piece + 1 == piece.piece
                        }) =>
                    {
                        part.push((k, piece));
                    }
                    _ => out.parts.push(vec![(k, piece)]),
                }
            }
        }
        out.parts.sort_unstable_by(|a, b| {
            let key = |part: &[InTile]| (part[0].1.frag, part[0].1.piece);
            a[0].1.path.cmp(&b[0].1.path).then(key(a).cmp(&key(b)))
        });
        Ok(out)
    }

    pub fn len(&self) -> usize {
        self.parts.len()
    }

    // The path of the part numbered `k`
    pub fn path(&self, k: usize) -> &[u8] {
        &self.parts[k][0].1.path
    }

    // The position between two nodes, as the start of the second or the end of the first:
    // they differ where a hole lies between
    pub fn position(&self, node: u32, start: bool) -> i64 {
        let at = self.offsets[node as usize];
        let before = self
            .holes
            .partition_point(|&(hole, _)| if start { hole <= at } else { hole < at });
        at + before.checked_sub(1).map_or(0, |k| self.holes[k].1 as i64)
    }

    // The part numbered `k`, in order of path and place on the contig. Its pieces are
    // joined: two stretches either side of a tile's edge are one where the walk reads on
    pub fn part(&self, k: usize) -> Result<Part, String> {
        let pieces = &self.parts[k];
        let start = pieces[0].1.start;
        let mut stretches: Vec<Stretch> = Vec::new();
        let (mut lead, mut own) = (0, 0);
        let mut at = start;
        for (tile, piece) in pieces {
            if piece.start != at {
                return Err(format!(
                    "path {} from {}: piece {} starts at {}, and the one before it ends at {at}",
                    String::from_utf8_lossy(&piece.path),
                    piece.frag,
                    piece.piece,
                    piece.start
                ));
            }
            let (packed, first) = (&self.packed[*tile], self.first[*tile]);
            let mut next = piece.at;
            for _ in 0..pull(packed, &mut next) {
                let before = pull(packed, &mut next);
                let from = first + pull(packed, &mut next) as u32;
                let length = pull(packed, &mut next);
                let (to, reverse) = (from + (length / 2) as u32, length % 2 == 1);
                own += before as i64;
                at += before + (self.offsets[to as usize] - self.offsets[from as usize]) as u64;
                match stretches.last_mut() {
                    Some(last) if own == 0 && !reverse && !last.reverse && from == last.to => {
                        last.to = to;
                    }
                    Some(last) if own == 0 && reverse && last.reverse && to == last.from => {
                        last.from = from;
                    }
                    last => {
                        if last.is_none() {
                            lead = std::mem::take(&mut own);
                        }
                        stretches.push(Stretch {
                            from,
                            to,
                            reverse,
                            own,
                        });
                    }
                }
                own = 0;
            }
            let tail = pull(packed, &mut next);
            own += tail as i64;
            at += tail;
        }
        Ok(Part {
            path: pieces[0].1.path.clone(),
            frag: pieces[0].1.frag,
            start,
            end: at,
            walk: Walk {
                lead,
                stretches,
                tail: own,
            },
        })
    }
}

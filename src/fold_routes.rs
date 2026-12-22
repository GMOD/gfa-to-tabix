// Routes through what the fold drops. A dropped group is a set of segments the
// fold leaves out that links join among themselves. A route enters it from one
// place on the backbone and leaves it to another, and at each segment goes in by
// one side and out by the other. Each allele on it can be small while the route
// is large, by its own length or by the reference between its two ends.
//
// Finding the longest route through a tangle is intractable, so a route here is
// a segment and the shortest way back to the backbone from each of its sides. In
// base-level graphs each small variant inside a long insertion makes a route as
// long, between the same two places, so the largest between each two is kept.

use std::cmp::Reverse;
use std::collections::{BinaryHeap, HashMap};

use crate::fold::{Side, Work, at, find};

// a kept segment and the side of it a route leaves or lands on
type Landing = (usize, Side);

// a segment of a group about to be left by a side: 2 * its place + the side
type State = usize;

#[derive(Clone, Copy)]
struct Way {
    bp: i64,
    next: Option<State>,
    landing: Landing,
}

fn between(work: &Work, a: Landing, b: Landing) -> i64 {
    let (m, n) = (&work.nodes[a.0], &work.nodes[b.0]);
    if m.sequence == n.sequence && m.rank == n.rank {
        (at(n, b.1) - at(m, a.1)).abs()
    } else {
        0
    }
}

// The dropped groups that could hold a route of `below`, each in node order:
// one whose segments sum under it, and whose landings on every sequence lie
// within it, cannot
fn groups(work: &Work, below: i64, kept: &[bool]) -> Vec<Vec<usize>> {
    let mut parent: Vec<usize> = (0..work.nodes.len()).collect();
    for (i, links) in work.links.iter().enumerate() {
        for &(j, _, _) in links {
            if !kept[i] && !kept[j] {
                let (a, b) = (find(&mut parent, i), find(&mut parent, j));
                if a != b {
                    parent[a.max(b)] = a.min(b);
                }
            }
        }
    }
    let mut members: HashMap<usize, Vec<usize>> = HashMap::new();
    let mut order = Vec::new();
    for (i, &kept) in kept.iter().enumerate() {
        if !kept {
            let root = find(&mut parent, i);
            members
                .entry(root)
                .or_insert_with(|| {
                    order.push(root);
                    Vec::new()
                })
                .push(i);
        }
    }
    order
        .into_iter()
        .filter_map(|root| members.remove(&root))
        .filter(|group| could_reach(work, group, below, kept))
        .collect()
}

fn could_reach(work: &Work, group: &[usize], below: i64, kept: &[bool]) -> bool {
    if group.iter().map(|&i| work.nodes[i].length).sum::<i64>() >= below {
        return true;
    }
    let mut spans: Vec<(&[u8], i64, i64, i64)> = Vec::new();
    for &i in group {
        for &(j, _, side) in &work.links[i] {
            if kept[j] {
                let node = &work.nodes[j];
                let here = at(node, side);
                match spans
                    .iter_mut()
                    .find(|s| s.0 == node.sequence && s.1 == node.rank)
                {
                    Some(span) => {
                        span.2 = span.2.min(here);
                        span.3 = span.3.max(here);
                    }
                    None => spans.push((node.sequence, node.rank, here, here)),
                }
            }
        }
    }
    spans.iter().any(|&(_, _, lo, hi)| hi - lo >= below)
}

struct Group<'a, 'b> {
    work: &'a Work<'b>,
    segments: &'a [usize],
    place: HashMap<usize, usize>,
    kept: &'a [bool],
}

impl Group<'_, '_> {
    fn state(&self, i: usize, side: Side) -> State {
        2 * self.place[&i] + usize::from(side == Side::End)
    }

    fn segment(&self, state: State) -> (usize, Side) {
        let side = if state % 2 == 1 {
            Side::End
        } else {
            Side::Start
        };
        (self.segments[state / 2], side)
    }

    // Shortest bp from each state out of the group, past its own segment, with
    // the state that way goes to next or the landing it ends at. Ties go to the
    // lower landing, then the lower next segment, by name, so the choice is the
    // same for any order nodes arrive in
    fn ways_back(&self) -> Vec<Option<Way>> {
        let name = |i: usize| self.work.nodes[i].name;
        let rank = |w: &Way| {
            let next = w.next.map(|s| self.segment(s));
            (
                w.bp,
                name(w.landing.0),
                w.landing.1,
                next.map(|(i, side)| (name(i), side)),
            )
        };
        let mut best: Vec<Option<Way>> = vec![None; 2 * self.segments.len()];
        let mut heap = BinaryHeap::new();
        for &i in self.segments {
            for &(j, side, there) in &self.work.links[i] {
                if self.kept[j] {
                    let state = self.state(i, side);
                    let way = Way {
                        bp: 0,
                        next: None,
                        landing: (j, there),
                    };
                    if best[state].is_none_or(|b| rank(&way) < rank(&b)) {
                        best[state] = Some(way);
                        heap.push(Reverse((0, name(j), there, state)));
                    }
                }
            }
        }
        while let Some(Reverse((bp, landing, side, state))) = heap.pop() {
            let held = best[state].expect("a state on the heap has a way");
            if (bp, landing, side) != (held.bp, name(held.landing.0), held.landing.1) {
                continue;
            }
            // what leads into this segment by its other side
            let (i, leaving) = self.segment(state);
            let bp = bp + self.work.nodes[i].length;
            for &(j, side, there) in &self.work.links[i] {
                if side == leaving.flip() && !self.kept[j] {
                    let before = self.state(j, there);
                    let way = Way {
                        bp,
                        next: Some(state),
                        landing: held.landing,
                    };
                    if best[before].is_none_or(|b| rank(&way) < rank(&b)) {
                        best[before] = Some(way);
                        heap.push(Reverse((bp, name(held.landing.0), held.landing.1, before)));
                    }
                }
            }
        }
        best
    }

    // The segments of every route of `below` or more that is kept
    fn routes(&self, below: i64) -> Vec<usize> {
        let nodes = &self.work.nodes;
        let ways = self.ways_back();
        // between each two landings, the largest: its size, middle and segments
        let mut largest: HashMap<(Landing, Landing), (i64, usize, Vec<usize>)> = HashMap::new();
        for &i in self.segments {
            let sides = [Side::Start, Side::End].map(|side| ways[self.state(i, side)]);
            let [Some(a), Some(b)] = sides else {
                continue;
            };
            if !nodes[a.landing.0].backbone() || !nodes[b.landing.0].backbone() {
                continue;
            }
            let bp = nodes[i].length + a.bp + b.bp;
            let size = bp.max(between(self.work, a.landing, b.landing));
            if size < below {
                continue;
            }
            let mut route = vec![i];
            for mut next in [a.next, b.next] {
                while let Some(state) = next {
                    route.push(self.segment(state).0);
                    next = ways[state].and_then(|way| way.next);
                }
            }
            // two ways back that share a segment count its bp twice
            route.sort_unstable();
            if route.windows(2).any(|two| two[0] == two[1]) {
                continue;
            }
            let ends = (a.landing.min(b.landing), a.landing.max(b.landing));
            let held = largest.get(&ends);
            if held.is_none_or(|&(bp, middle, _)| {
                size > bp || (size == bp && nodes[i].name < nodes[middle].name)
            }) {
                largest.insert(ends, (size, i, route));
            }
        }
        largest
            .into_values()
            .flat_map(|(_, _, route)| route)
            .collect()
    }
}

// Keeps, in each dropped group, the largest route of `below` or more between
// each two places on the backbone
pub fn keep_routes(work: &Work, below: i64, kept: &mut [bool]) {
    // two groups share no segment, so what one keeps leaves the other as it was
    for segments in groups(work, below, kept) {
        let group = Group {
            work,
            segments: &segments,
            place: segments.iter().enumerate().map(|(k, &i)| (i, k)).collect(),
            kept,
        };
        for i in group.routes(below) {
            kept[i] = true;
        }
    }
}

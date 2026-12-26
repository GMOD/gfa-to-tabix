// Ways back to the backbone, and the routes through what the fold drops. Each
// goes into a segment by one side and out by the other, as a haplotype does.
//
// A route leaves the backbone at one place and rejoins it at another. Each
// allele on it can be small while the route is large, by its own length or by
// the reference between its two ends. Finding the longest route through a tangle
// is intractable, so a route here is a segment and the way back from each of its
// sides. In base-level graphs each small variant inside a long insertion makes a
// route as long, between the same two places, so the largest between each two is
// kept.

use std::cmp::Reverse;
use std::collections::{BinaryHeap, HashMap, HashSet};

use crate::fold::{Keep, Side, Work, at, continues};

// a kept segment and the side of it a way back lands on
type Landing = (usize, Side);

// a segment about to be left by a side: 2 * the segment, + 1 for its end. The
// side it was entered by is then state ^ 1
pub type State = usize;

pub fn state_of(i: usize, side: Side) -> State {
    2 * i + usize::from(side == Side::End)
}

pub fn side_of(state: State) -> Side {
    if state % 2 == 1 {
        Side::End
    } else {
        Side::Start
    }
}

// A link as a way takes it: the state it leaves and the one it enters by
pub type Step = (State, State);

pub fn key((a, b): Step) -> Step {
    (a.min(b), a.max(b))
}

// The way back from a state to a kept segment: how often it goes from one
// sequence to another, its bp past the state's own segment, how many segments
// that is, the state it goes to next, if any, and where it lands
#[derive(Clone, Copy)]
pub struct Way {
    turns: i64,
    pub bp: i64,
    steps: i64,
    pub next: Option<State>,
    pub landing: Landing,
}

// Which of several ways back is taken. The one that changes sequence the fewest
// times, then the shortest, keeps the fewest segments, as what stays on one
// sequence merges: the shortest of all takes the shorter side of every small
// variant, and in a base-level graph kept 8,497 segments for 75 kb
#[derive(Clone, Copy, PartialEq)]
pub enum First {
    Turns,
    Length,
}

// The way back from every state of the segments not kept. Ties go to the fewer
// segments, so that one of no length that links to itself can't lead to itself,
// then to the lower landing and the lower next segment, by name, so the choice is
// the same for any order nodes arrive in
pub fn ways_back(work: &Work, kept: &[bool], first: First) -> Vec<Option<Way>> {
    let nodes = &work.nodes;
    let lands = |w: &Way| {
        (
            first.cost(w.turns, w.bp),
            w.steps,
            nodes[w.landing.0].name,
            w.landing.1,
        )
    };
    let rank = |w: &Way| (lands(w), w.next.map(|s| (nodes[s / 2].name, side_of(s))));
    let mut ways: Vec<Option<Way>> = vec![None; 2 * nodes.len()];
    let mut heap = BinaryHeap::new();
    let offer = |ways: &mut Vec<Option<Way>>, state: State, way: Way| {
        let better = ways[state].is_none_or(|w| rank(&way) < rank(&w));
        if better {
            ways[state] = Some(way);
        }
        better.then(|| Reverse((lands(&way), state)))
    };
    for (i, links) in work.links.iter().enumerate() {
        for &(j, side, there) in links {
            if !kept[i] && kept[j] {
                let way = Way {
                    turns: 0,
                    bp: 0,
                    steps: 0,
                    next: None,
                    landing: (j, there),
                };
                heap.extend(offer(&mut ways, state_of(i, side), way));
            }
        }
    }
    while let Some(Reverse((key, state))) = heap.pop() {
        let held = ways[state].expect("a state on the heap has a way");
        if key != lands(&held) {
            continue;
        }
        // what leads into this segment by its other side
        let node = &nodes[state / 2];
        for &(j, side, there) in &work.links[state / 2] {
            if side != side_of(state) && !kept[j] {
                let way = Way {
                    turns: held.turns + i64::from(!continues(&nodes[j], there, node, side)),
                    bp: held.bp + node.length,
                    steps: held.steps + 1,
                    next: Some(state),
                    landing: held.landing,
                };
                heap.extend(offer(&mut ways, state_of(j, there), way));
            }
        }
    }
    ways
}

// The size of the route that a run of `own` bp makes with the way back from a state at each
// end of it
pub fn route_size(work: &Work, own: i64, ends: [State; 2], ways: &[Option<Way>]) -> i64 {
    let [a, b] = ends.map(|state| ways[state].as_ref().expect("the state has a way"));
    let own = own + a.bp + b.bp;
    let (m, n) = (&work.nodes[a.landing.0], &work.nodes[b.landing.0]);
    if m.sequence == n.sequence && m.rank == n.rank {
        let feet = [a, b].map(|w| (at(&work.nodes[w.landing.0], w.landing.1), w.landing.1));
        let [lo, hi] = if feet[0].0 <= feet[1].0 {
            feet
        } else {
            [feet[1], feet[0]]
        };
        let beside_gap = ends.iter().any(|&state| goes_beside_gap(work, state, ways));
        work.way_size(own, m.sequence, lo, hi, beside_gap)
    } else {
        own
    }
}

// The places on the backbone that ways on from a state come to, by links that `holds` lets
// through and segments off it, the one with the least sequence on the way first
pub struct Reached {
    pub landings: Vec<Landed>,
    // by the state a way leaves a segment by, and whether it is beside a gap by then, those of
    // the segment before
    came: HashMap<(State, bool), (State, bool)>,
}

pub struct Landed {
    pub own: i64,
    // how often it goes from one sequence to another
    turns: i64,
    pub at: State,
    pub beside_gap: bool,
    from: (State, bool),
}

impl First {
    fn cost(self, turns: i64, bp: i64) -> (i64, i64) {
        match self {
            First::Turns => (turns, bp),
            First::Length => (bp, turns),
        }
    }
}

pub fn reached(
    work: &Work,
    start: State,
    first: First,
    holds: &impl Fn(State, State) -> bool,
) -> Reached {
    let nodes = &work.nodes;
    let mut landings: Vec<Landed> = Vec::new();
    let mut landed = HashSet::new();
    let mut came = HashMap::new();
    let set_out = (start, false);
    let mut heap = BinaryHeap::from([Reverse(((0, 0), set_out, set_out))]);
    while let Some(Reverse((cost, from, last))) = heap.pop() {
        if came.contains_key(&from) {
            continue;
        }
        came.insert(from, last);
        // its own inverse, as it sorts two numbers one way or the other
        let (turns, own) = first.cost(cost.0, cost.1);
        let (out, beside_gap) = from;
        for &(j, side, there) in &work.links[out / 2] {
            let at = state_of(j, there);
            if side != side_of(out) || !holds(out, at) {
                continue;
            }
            let beside_gap = beside_gap || work.is_beside_gap(out, at);
            if !nodes[j].backbone() {
                let along = continues(&nodes[out / 2], side, &nodes[j], there);
                let turns = turns + i64::from(!along);
                let cost = first.cost(turns, own + nodes[j].length);
                heap.push(Reverse((cost, (at ^ 1, beside_gap), from)));
            } else if landed.insert((at, beside_gap)) {
                landings.push(Landed {
                    own,
                    turns,
                    at,
                    beside_gap,
                    from,
                });
            }
        }
    }
    Reached { landings, came }
}

impl Reached {
    // The links to a landing, in order
    pub fn way(&self, landing: usize) -> Vec<Step> {
        let Landed { at, mut from, .. } = self.landings[landing];
        let mut way = vec![(from.0, at)];
        while self.came[&from] != from {
            let last = self.came[&from];
            way.push((last.0, from.0 ^ 1));
            from = last;
        }
        way.reverse();
        way
    }
}

// Of the ways through a segment, by links that `holds` lets through, the `first` that is a
// change of `below` or more and runs through none twice. The nearest of all can be over a gap, or claim what a turn's
// haplotype still has, where haplotypes go another way too
pub fn change_through(
    work: &Work,
    below: i64,
    i: usize,
    first: First,
    holds: &impl Fn(State, State) -> bool,
) -> Option<Change> {
    let ends = [Side::Start, Side::End].map(|side| state_of(i, side));
    let [before, after] = ends.map(|state| reached(work, state, first, holds));
    let foot = |landed: &Landed| {
        let (node, side) = (&work.nodes[landed.at / 2], side_of(landed.at));
        (node, (at(node, side), side))
    };
    let mut changes = Vec::new();
    for (p, a) in before.landings.iter().enumerate() {
        for (q, b) in after.landings.iter().enumerate() {
            let own = work.nodes[i].length + a.own + b.own;
            let ((m, one), (n, other)) = (foot(a), foot(b));
            let (lo, hi) = if one.0 <= other.0 {
                (one, other)
            } else {
                (other, one)
            };
            let size = if m.sequence == n.sequence {
                work.way_size(own, m.sequence, lo, hi, a.beside_gap || b.beside_gap)
            } else {
                own
            };
            let rank = (
                first.cost(a.turns + b.turns, own),
                [(m.name, one.1), (n.name, other.1)],
            );
            if size >= below {
                changes.push((rank, size, p, q));
            }
        }
    }
    changes.sort_unstable();
    changes.into_iter().find_map(|(_, size, p, q)| {
        let mut way = before.way(p);
        way.extend(after.way(q));
        let mut through = HashSet::new();
        let simple = way.iter().all(|&(_, into)| through.insert(into / 2));
        simple.then_some(Change { size, way })
    })
}

pub struct Change {
    pub size: i64,
    pub way: Vec<Step>,
}

fn goes_beside_gap(work: &Work, from: State, ways: &[Option<Way>]) -> bool {
    let mut next = Some(from);
    while let Some(state) = next {
        let way = ways[state].expect("a way back runs through states with one");
        let into = way
            .next
            .map_or(state_of(way.landing.0, way.landing.1), |s| s ^ 1);
        if work.is_beside_gap(state, into) {
            return true;
        }
        next = way.next;
    }
    false
}

// whether two ways back run through no segment twice, the one between them
// included, whose bp they would count again
fn apart(ways: &[Option<Way>], middle: usize, a: &Way, b: &Way) -> bool {
    let mut route = vec![middle];
    for mut next in [a.next, b.next] {
        while let Some(state) = next {
            route.push(state / 2);
            next = ways[state].and_then(|way| way.next);
        }
    }
    route.sort_unstable();
    route.windows(2).all(|two| two[0] != two[1])
}

// Keeps, of the routes of `below` or more through what the fold drops, the
// largest between each two places on the backbone. Each order of ways back finds
// some the other does not, so places the first joins by none are tried by length
pub fn keep_routes(work: &Work, below: i64, keep: &mut Keep) {
    let nodes = &work.nodes;
    let mut joined: HashSet<(Landing, Landing)> = HashSet::new();
    let mut says_nothing: HashSet<(Landing, Landing)> = HashSet::new();
    for first in [First::Turns, First::Length] {
        let ways = ways_back(work, &keep.segments, first);
        // between each two landings, the largest route's size and middle
        let mut largest: HashMap<(Landing, Landing), (i64, usize)> = HashMap::new();
        let mut others = Vec::new();
        for (i, node) in nodes.iter().enumerate() {
            let sides = [Side::Start, Side::End].map(|side| ways[state_of(i, side)]);
            let [Some(a), Some(b)] = sides else {
                continue;
            };
            let ends = (a.landing.min(b.landing), a.landing.max(b.landing));
            if !nodes[ends.0.0].backbone() || !nodes[ends.1.0].backbone() || joined.contains(&ends)
            {
                continue;
            }
            let ends_of = [Side::Start, Side::End].map(|side| state_of(i, side));
            let size = route_size(work, node.length, ends_of, &ways);
            // once for each two landings, which every small variant between them has
            if size == 0 && says_nothing.insert(ends) {
                others.extend(change_through(work, below, i, first, &|_, _| true));
            }
            let larger = largest.get(&ends).is_none_or(|&(held, middle)| {
                size > held || (size == held && node.name < nodes[middle].name)
            });
            if size >= below && larger && apart(&ways, i, &a, &b) {
                largest.insert(ends, (size, i));
            }
        }
        for (ends, (_, middle)) in largest {
            joined.insert(ends);
            for side in [Side::Start, Side::End] {
                keep.way_back(state_of(middle, side), &ways);
            }
        }
        for other in others {
            keep.way(&other.way);
        }
    }
}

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
use std::rc::Rc;

use crate::fold::{Keep, Side, Work, at, continues};
use crate::fold_turns::turns_round;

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
// the same for any order nodes arrive in. Only `among` some segments, which nothing not
// kept joins to any other
pub fn ways_back(work: &Work, kept: &[bool], among: &[bool], first: First) -> Vec<Option<Way>> {
    ways_back_to(work, kept, among, first, |_| true)
}

pub type Ways = Rc<Vec<Option<Way>>>;

// The ways back to go through a segment by, those of its start and those of its end: the
// nearest first, then with `straight_turns` those from an end of the reference to a start,
// and those from a start to an end
pub fn ways_through(work: &Work, kept: &[bool], among: &[bool], first: First) -> Vec<[Ways; 2]> {
    let to = |lands: &[Side]| {
        let ways = ways_back_to(work, kept, among, first, |side| lands.contains(&side));
        Rc::new(ways)
    };
    let any = to(&[Side::Start, Side::End]);
    let mut through = vec![[any.clone(), any]];
    if work.straight_turns {
        let [start, end] = [to(&[Side::Start]), to(&[Side::End])];
        through.extend([[end.clone(), start.clone()], [start, end]]);
    }
    through
}

// Which of those a haplotype goes through what lies between two states by: the nearest, but
// where these lead round a turn the nearest that don't, if it has any
pub fn chosen<'a>(
    work: &Work,
    below: i64,
    ends: [State; 2],
    through: &'a [[Ways; 2]],
) -> &'a [Ways; 2] {
    let landings = |ways: &[Ways; 2]| {
        let [a, b] = [0, 1].map(|n| ways[n][ends[n]].as_ref());
        let state = |way: &Way| state_of(way.landing.0, way.landing.1);
        Some((a?.bp + b?.bp, state(a?), state(b?)))
    };
    let round = landings(&through[0])
        .is_some_and(|(_, a, b)| turns_round(&work.nodes, a, b, below).is_some());
    let others = through[1..]
        .iter()
        .filter_map(|ways| Some((landings(ways)?.0, ways)));
    let other = others.min_by_key(|&(bp, _)| bp).filter(|_| round);
    other.map_or(&through[0], |(_, ways)| ways)
}

fn ways_back_to(
    work: &Work,
    kept: &[bool],
    among: &[bool],
    first: First,
    lands_on: impl Fn(Side) -> bool,
) -> Vec<Option<Way>> {
    let nodes = &work.nodes;
    let lands = |w: &Way| {
        let cost = match first {
            First::Turns => (w.turns, w.bp),
            First::Length => (w.bp, w.turns),
        };
        (cost, w.steps, nodes[w.landing.0].name, w.landing.1)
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
            if among[i] && !kept[i] && kept[j] && (!nodes[j].backbone() || lands_on(there)) {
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
pub fn route_size(work: &Work, own: i64, ends: [State; 2], ways: &[Ways; 2]) -> i64 {
    let [a, b] = [0, 1].map(|n| ways[n][ends[n]].as_ref().expect("the state has a way"));
    let own = own + a.bp + b.bp;
    let (m, n) = (&work.nodes[a.landing.0], &work.nodes[b.landing.0]);
    if m.sequence == n.sequence && m.rank == n.rank {
        let feet = [a, b].map(|w| (at(&work.nodes[w.landing.0], w.landing.1), w.landing.1));
        let [lo, hi] = if feet[0].0 <= feet[1].0 {
            feet
        } else {
            [feet[1], feet[0]]
        };
        let beside_gap = (0..2).any(|n| goes_beside_gap(work, ends[n], &ways[n]));
        work.way_size(own, m.sequence, lo, hi, beside_gap)
    } else {
        own
    }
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
fn apart(ways: &[Ways; 2], middle: usize, a: &Way, b: &Way) -> bool {
    let mut route = vec![middle];
    for (mut next, ways) in [a.next, b.next].into_iter().zip(ways) {
        while let Some(state) = next {
            route.push(state / 2);
            next = ways[state].and_then(|way| way.next);
        }
    }
    route.sort_unstable();
    route.windows(2).all(|two| two[0] != two[1])
}

// Keeps, of the routes of `below` or more through what the fold drops, the
// largest between each two places on the backbone, among the segments to look at `afresh`. Each order of ways back finds
// some the other does not, so places the first joins by none are tried by length
pub fn keep_routes(work: &Work, below: i64, afresh: &[bool], keep: &mut Keep) {
    let nodes = &work.nodes;
    let mut joined: HashSet<(Landing, Landing)> = HashSet::new();
    for first in [First::Turns, First::Length] {
        let through = ways_through(work, &keep.segments, afresh, first);
        // between each two landings, the largest route's size and middle
        let mut largest: HashMap<(Landing, Landing), (i64, usize)> = HashMap::new();
        for (i, node) in nodes.iter().enumerate() {
            let ends_of = [Side::Start, Side::End].map(|side| state_of(i, side));
            let ways = chosen(work, below, ends_of, &through);
            let [Some(a), Some(b)] = [0, 1].map(|n| ways[n][ends_of[n]]) else {
                continue;
            };
            let ends = (a.landing.min(b.landing), a.landing.max(b.landing));
            if !nodes[ends.0.0].backbone() || !nodes[ends.1.0].backbone() || joined.contains(&ends)
            {
                continue;
            }
            let size = route_size(work, node.length, ends_of, ways);
            let larger = largest.get(&ends).is_none_or(|&(held, middle)| {
                size > held || (size == held && node.name < nodes[middle].name)
            });
            if size >= below && larger && apart(ways, i, &a, &b) {
                largest.insert(ends, (size, i));
            }
        }
        for (ends, (size, middle)) in largest {
            joined.insert(ends);
            let ends_of = [Side::Start, Side::End].map(|side| state_of(middle, side));
            let ways = chosen(work, below, ends_of, &through);
            for n in 0..2 {
                keep.way_back(ends_of[n], &ways[n], size);
            }
        }
    }
}

// A graph with every variant under a size folded into the reference, as rGFA:
// the coarse tier a graph track draws once zoomed out past the fine index.
// Ports bandage-core's foldVariants (src/foldVariants.ts), which the plugin
// runs on each cut it draws, so a tier and a fine cut fold alike.
//
// An allele is a run of segments contiguous on one stable sequence at one rank.
// One is big when its length, or the reference between the backbone it
// hangs from, reaches `below`. The fold keeps the backbone, every big allele,
// and from each big allele, both ways along it, a way back to the backbone. A way
// back goes into each segment by one side and out by the other, as a haplotype
// does, and starts at the outermost of the allele's segments that has one. Of
// several the fold takes the one that changes sequence the fewest times, then the
// shortest. Alleles too small on their own can make a route through several of
// them that is large: of the routes that reach `below` between the same two
// places on the backbone, the fold keeps the largest (fold_routes.rs). A link
// that skips under `below` along one sequence goes where what is kept joins its
// two ends in under `below` without it. Kept segments keep their ids,
// and a run of one allele's segments that no kept link branches off merges
// into its first, so folding the result again at a larger size comes close to
// folding the original at that size. The two differ
// where the way back from a big allele to the backbone runs through part of a
// small allele in one fold and not the other.

use std::cmp::Reverse;
use std::collections::{BTreeSet, BinaryHeap, HashMap, HashSet};

use crate::fold_routes::{
    First, State, Step, Way, change_through, keep_routes, key, reached, route_size, side_of,
    state_of, ways_back,
};
use crate::fold_turns::{Turn, straighten};
use crate::gaps::n_within;
use crate::gfa::{self, Graph, strand};
use crate::place::Placed;

#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Debug)]
pub enum Side {
    Start,
    End,
}

impl Side {
    pub fn flip(self) -> Side {
        match self {
            Side::Start => Side::End,
            Side::End => Side::Start,
        }
    }
}

pub struct Node<'a> {
    pub name: &'a [u8],
    pub sequence: &'a [u8],
    pub start: i64,
    pub length: i64,
    pub rank: i64,
}

impl Node<'_> {
    pub fn backbone(&self) -> bool {
        self.rank == 0
    }
}

pub struct Edge {
    pub from: usize,
    pub from_side: Side,
    pub from_strand: u8,
    pub to: usize,
    pub to_side: Side,
    pub to_strand: u8,
}

// (the segment at the other end, the side the link leaves this one by, the side
// it lands on there)
pub type Link = (usize, Side, Side);

// both ends of a link, on each segment's own forward strand: `L a + b +` leaves
// a's end and enters b's start
pub fn edge(from: usize, from_strand: u8, to: usize, to_strand: u8) -> Edge {
    Edge {
        from,
        from_side: if from_strand == b'-' {
            Side::Start
        } else {
            Side::End
        },
        from_strand,
        to,
        to_side: if to_strand == b'-' {
            Side::End
        } else {
            Side::Start
        },
        to_strand,
    }
}

fn one_sequence(a: &Node, b: &Node) -> bool {
    a.sequence == b.sequence && a.rank == b.rank
}

pub fn at(n: &Node, side: Side) -> i64 {
    match side {
        Side::Start => n.start,
        Side::End => n.start + n.length,
    }
}

// whether a link reads one stable sequence straight on: the earlier segment's
// end joined to the later one's start, where the two abut
pub fn continues(a: &Node, a_side: Side, b: &Node, b_side: Side) -> bool {
    one_sequence(a, b)
        && ((a_side == Side::End && b_side == Side::Start && at(a, Side::End) == b.start)
            || (b_side == Side::End && a_side == Side::Start && at(b, Side::End) == a.start))
}

// reference bp a link jumps between two segments of one stable sequence at one
// rank, which is a deletion there; 0 for any other link
fn skipped(a: &Node, a_side: Side, b: &Node, b_side: Side) -> i64 {
    if !one_sequence(a, b) || continues(a, a_side, b, b_side) {
        return 0;
    }
    (at(b, b_side) - at(a, a_side)).abs()
}

pub fn find(parent: &mut [usize], mut i: usize) -> usize {
    while parent[i] != i {
        parent[i] = parent[parent[i]];
        i = parent[i];
    }
    i
}

fn alleles(nodes: &[Node], edges: &[Edge]) -> Vec<usize> {
    let mut parent: Vec<usize> = (0..nodes.len()).collect();
    for e in edges {
        if continues(&nodes[e.from], e.from_side, &nodes[e.to], e.to_side) {
            let (a, b) = (find(&mut parent, e.from), find(&mut parent, e.to));
            parent[a] = b;
        }
    }
    (0..nodes.len()).map(|i| find(&mut parent, i)).collect()
}

// An allele's own length, or the reference between the backbone it hangs from
// where that is longer: a 93 bp segment standing in for 7 kb of reference is a
// 7 kb deletion. The backbone is never folded. A link beside a gap says nothing of what
// it replaces.
//
// None where that says nothing and its ways back have to: over a gap, or from two ends or two
// starts, which are a turn's, or of two changes that share this allele and go on elsewhere
fn content(group: &[usize], work: &Work) -> Option<i64> {
    let Work {
        nodes,
        links,
        allele,
        ..
    } = work;
    if nodes[group[0]].backbone() {
        return Some(i64::MAX);
    }
    let mut length = 0;
    let mut sequence: Option<&[u8]> = None;
    // the first and last base it hangs from, each with the side of the backbone there
    let (mut lo, mut hi) = ((i64::MAX, Side::End), (i64::MIN, Side::Start));
    let mut one = true;
    for &i in group {
        length += nodes[i].length;
        for &(other, side, other_side) in &links[i] {
            let node = &nodes[other];
            let beside_gap = work.is_beside_gap(state_of(i, side), state_of(other, other_side));
            if allele[other] != allele[i] && node.backbone() && !beside_gap {
                let held = *sequence.get_or_insert(node.sequence);
                one &= node.sequence == held;
                let foot = (at(node, other_side), other_side);
                // of two at one base, the sides a skip has
                lo = if foot.0 == lo.0 {
                    lo.max(foot)
                } else {
                    lo.min(foot)
                };
                hi = if foot.0 == hi.0 {
                    hi.min(foot)
                } else {
                    hi.max(foot)
                };
            }
        }
    }
    match sequence {
        Some(_) if one && hi.0 > lo.0 && work.straight_turns && lo.1 == hi.1 => None,
        Some(sequence) if one && hi.0 > lo.0 => {
            let size = work.size(length, sequence, lo, hi, false);
            (size > 0).then_some(size)
        }
        _ => Some(length),
    }
}

// What the fold keeps: segments, the links its ways back and routes run through,
// the links under `below` that stay, and those that go for the gap they lead across.
// A link is the two states it leaves and enters by, the lower first
pub struct Keep {
    pub segments: Vec<bool>,
    ways: HashSet<(State, State)>,
    small: HashSet<(State, State)>,
    across_gaps: HashSet<(State, State)>,
}

impl Keep {
    // Keeps a way back from a state to where it lands, and every link on it
    pub fn way_back(&mut self, from: State, ways: &[Option<Way>]) {
        let mut next = Some(from);
        while let Some(state) = next {
            let way = ways[state].expect("a way back runs through states with one");
            let into = way
                .next
                .map_or(state_of(way.landing.0, way.landing.1), |s| s ^ 1);
            self.segments[state / 2] = true;
            self.ways.insert(key((state, into)));
            next = way.next;
        }
    }

    // Keeps the segments off the backbone that a way runs through, and its links
    pub fn way(&mut self, way: &[Step]) {
        for &(out, into) in way {
            self.segments[out / 2] = true;
            self.segments[into / 2] = true;
            self.ways.insert(key((out, into)));
        }
    }

    fn holds(&self, work: &Work, below: i64, a: State, b: State) -> bool {
        let skip = skip_between(work, a, b);
        let link = (a.min(b), a.max(b));
        self.segments[a / 2]
            && self.segments[b / 2]
            && (skip == 0 || skip >= below || self.small.contains(&link))
            && !self.across_gaps.contains(&link)
    }

    // Whether a walk of under `below` through what is kept joins two ends of
    // segments. One that runs `through` leaves the first and enters the second,
    // so it stands in for a link between them in any longer walk; any other may
    // set out or arrive inside the segments
    fn near(&self, work: &Work, below: i64, a: State, b: State, through: bool) -> bool {
        // an end of a segment, and whether the walk goes on into the segment
        let mut heap = BinaryHeap::from([Reverse((0, a, false))]);
        if !through {
            heap.push(Reverse((0, a, true)));
        }
        let mut seen = HashSet::new();
        while let Some(Reverse((bp, end, inward))) = heap.pop() {
            if end == b && (inward || !through) {
                return true;
            }
            if !seen.insert((end, inward)) {
                continue;
            }
            if inward {
                let bp = bp + work.nodes[end / 2].length;
                if bp < below {
                    heap.push(Reverse((bp, end ^ 1, false)));
                }
            } else {
                for &(j, side, there) in &work.links[end / 2] {
                    let into = state_of(j, there);
                    if side == side_of(end) && self.holds(work, below, end, into) {
                        heap.push(Reverse((bp, into, true)));
                    }
                }
            }
        }
        false
    }
}

fn skip_between(work: &Work, a: State, b: State) -> i64 {
    let (from, to) = (&work.nodes[a / 2], &work.nodes[b / 2]);
    match skipped(from, side_of(a), to, side_of(b)) {
        skip if skip > 0 && from.backbone() => {
            let mut feet = [a, b].map(|s| (at(&work.nodes[s / 2], side_of(s)), side_of(s)));
            feet.sort_unstable();
            work.size(0, from.sequence, feet[0], feet[1], false)
        }
        skip => skip,
    }
}

// A link that skips under `below` is a small change only where what is kept
// brings its two ends that near each other without it, and where a way back or a
// route runs through it, only where a walk stands in for it. On the backbone the
// reference does. Off it, each that is not stays, the shortest first, ties to the
// lower names
fn keep_far_skips(work: &Work, below: i64, keep: &mut Keep) {
    let name = |s: State| (work.nodes[s / 2].name, s % 2);
    let mut skips: Vec<(i64, State, State)> = work
        .edges
        .iter()
        .filter(|e| keep.segments[e.from] && keep.segments[e.to] && !work.nodes[e.from].backbone())
        .map(|e| {
            let (a, b) = (state_of(e.from, e.from_side), state_of(e.to, e.to_side));
            let (a, b) = if name(b) < name(a) { (b, a) } else { (a, b) };
            (skip_between(work, a, b), a, b)
        })
        .filter(|&(skip, _, _)| skip > 0 && skip < below)
        .collect();
    skips.sort_unstable_by_key(|&(skip, a, b)| (skip, name(a), name(b)));
    for (_, a, b) in skips {
        let link = (a.min(b), a.max(b));
        if !keep.near(work, below, a, b, keep.ways.contains(&link)) {
            keep.small.insert(link);
        }
    }
}

// Alleles that are kept each for itself can be joined by links that make a way on across a
// gap no allele or route of the fold is, which a track would draw as a deletion. So it would
// a way round a turn, whose haplotype still has what lies between (fold_turns.rs). Each such
// way loses a link that no change of `below` or more runs through, one that paths take only
// beside a gap before others. Where each has one it stays: what a haplotype has is never
// lost for what none has
fn cut_ways_across_gaps(work: &Work, below: i64, keep: &mut Keep) {
    // whether a change runs through a link, which a cut elsewhere doesn't alter
    let mut spare: HashMap<Step, bool> = HashMap::new();
    for (i, node) in work
        .nodes
        .iter()
        .enumerate()
        .filter(|(_, node)| node.backbone())
    {
        let gaps = !work.beside_gaps.is_empty() || work.gaps.contains_key(node.sequence);
        for side in [Side::Start, Side::End] {
            let hangs = |&(j, leaves, _): &Link| leaves == side && !work.nodes[j].backbone();
            let looks = work.straight_turns || gaps && side == Side::End;
            if !looks || !work.links[i].iter().any(hangs) {
                continue;
            }
            let start = state_of(i, side);
            let lo = (at(node, side), side);
            let mut stay = HashSet::new();
            loop {
                let holds = |a: State, b: State| {
                    let along = work.nodes[a / 2].backbone() && work.nodes[b / 2].backbone();
                    !along && keep.holds(work, below, a, b)
                };
                let from = reached(work, start, First::Length, &holds);
                let false_way = from.landings.iter().position(|landing| {
                    let end = &work.nodes[landing.at / 2];
                    let hi = (at(end, side_of(landing.at)), side_of(landing.at));
                    end.sequence == node.sequence
                        && hi.0 - lo.0 >= below
                        && !stay.contains(&landing.at)
                        && work.way_size(landing.own, node.sequence, lo, hi, landing.beside_gap)
                            == 0
                });
                let Some(landing) = false_way else {
                    break;
                };
                let mut way = from.way(landing);
                way.retain(|&link| !keep.ways.contains(&key(link)));
                way.sort_by_key(|&(a, b)| !work.is_beside_gap(a, b));
                let link = way.into_iter().find(|&link| {
                    *spare
                        .entry(key(link))
                        .or_insert_with(|| !is_on_a_change(work, below, link, &holds))
                });
                match link {
                    Some(link) => keep.across_gaps.insert(key(link)),
                    None => stay.insert(from.landings[landing].at),
                };
            }
        }
    }
}

// Lets go of what a cut leaves hanging by one end: a kept segment that the graph leads on from
// to the backbone and what is kept doesn't. One the graph leads nowhere from is where a
// contig ends
fn drop_loose(work: &Work, below: i64, keep: &mut Keep) {
    let leads = |holds: &dyn Fn(State, State) -> bool| {
        let backbone = |state: &State| work.nodes[state / 2].backbone();
        let mut leads = vec![false; 2 * work.nodes.len()];
        let mut ahead: Vec<State> = (0..leads.len()).filter(backbone).collect();
        while let Some(into) = ahead.pop() {
            for &(j, side, there) in &work.links[into / 2] {
                let out = state_of(j, there);
                if side == side_of(into) && !backbone(&out) && !leads[out] && holds(out, into) {
                    leads[out] = true;
                    ahead.push(out ^ 1);
                }
            }
        }
        leads
    };
    let graph = leads(&|_, _| true);
    let kept = leads(&|a, b| keep.holds(work, below, a, b));
    for (i, node) in work.nodes.iter().enumerate() {
        let loose = (2 * i..2 * i + 2).any(|state| graph[state] && !kept[state]);
        keep.segments[i] &= node.backbone() || !loose;
    }
}

// Whether a way of `below` or more, over no gap and with nothing claimed at a turn, runs
// through a link
fn is_on_a_change(
    work: &Work,
    below: i64,
    (out, into): Step,
    holds: &impl Fn(State, State) -> bool,
) -> bool {
    let nodes = &work.nodes;
    // through the one of its segments that is off the backbone, by this link on the one side
    let (i, through) = if nodes[out / 2].backbone() {
        (into / 2, (into, out))
    } else {
        (out / 2, (out, into))
    };
    let only = |a: State, b: State| holds(a, b) && (a != through.0 || b == through.1);
    // the shortest ways through it can claim what longer ones have
    let orders = [First::Length, First::Turns];
    orders
        .into_iter()
        .any(|first| change_through(work, below, i, first, &only).is_some())
}

// a segment, with the length of the run merged into it
type OutNode = (usize, Option<i64>);
type OutEdge<'a> = (&'a [u8], u8, &'a [u8], u8);

fn rgfa(nodes: &[Node], out_nodes: &[OutNode], out_edges: &[OutEdge]) -> Vec<u8> {
    let mut text = b"H\tVN:Z:1.0\n".to_vec();
    for &(i, merged) in out_nodes {
        let node = &nodes[i];
        let length = merged.unwrap_or(node.length);
        text.extend_from_slice(b"S\t");
        text.extend_from_slice(node.name);
        text.extend_from_slice(format!("\t*\tLN:i:{length}\tSN:Z:").as_bytes());
        text.extend_from_slice(node.sequence);
        text.extend_from_slice(format!("\tSO:i:{}\tSR:i:{}\n", node.start, node.rank).as_bytes());
    }
    for (from, from_strand, to, to_strand) in out_edges {
        text.extend_from_slice(b"L\t");
        text.extend_from_slice(from);
        text.push(b'\t');
        text.push(*from_strand);
        text.push(b'\t');
        text.extend_from_slice(to);
        text.push(b'\t');
        text.push(*to_strand);
        text.extend_from_slice(b"\t0M\n");
    }
    text
}

// What of a graph a tier is folded from: its own links or some of them, and every segment
// but those in `left_out`
#[derive(Clone, Copy)]
pub struct Kept<'a> {
    pub links: &'a [gfa::Link],
    pub left_out: &'a HashSet<u32>,
    pub gaps: &'a Gaps,
    // links that paths take only on a way with a gap on it, by their place in `links`
    pub beside_gaps: &'a HashSet<usize>,
    pub turns: Turns<'a>,
}

// How a tier has the graph's turns onto the reversed reference (fold_turns.rs)
#[derive(Clone, Copy)]
pub enum Turns<'a> {
    // as bandage-core has them, with an allele at one sized as if it replaced reference
    AsAlleles,
    // those of inversions as links, by the graph's walks or a list
    Whole(&'a BTreeSet<Turn>),
    // or by the order of their feet, where the graph has no walks
    InOrder,
}

// The runs of N by sequence, by its number among the placed ones, in order
pub type Gaps = HashMap<u32, Vec<(i64, i64)>>;

// What is kept of the graph, folded, as rGFA text, every segment `*` with its length and place in
// the tags, which `gfa-to-tabix` files it by.
pub fn fold(graph: &Graph, kept: Kept, placed: &Placed, below: i64) -> Vec<u8> {
    let mut work = prepare(graph, kept, placed);
    if below <= 0 || !work.nodes.iter().any(Node::backbone) {
        let out_nodes: Vec<OutNode> = (0..work.nodes.len()).map(|i| (i, None)).collect();
        let out_edges: Vec<OutEdge> = work
            .edges
            .iter()
            .map(|e| {
                (
                    work.nodes[e.from].name,
                    e.from_strand,
                    work.nodes[e.to].name,
                    e.to_strand,
                )
            })
            .collect();
        return rgfa(&work.nodes, &out_nodes, &out_edges);
    }
    straighten(&mut work, placed, kept.turns, kept.gaps, below);
    let work = work;
    let mut keep = keep(&work, below);
    // again after the cuts, which can part two ends that were near each other
    for _ in 0..2 {
        keep_far_skips(&work, below, &mut keep);
        cut_ways_across_gaps(&work, below, &mut keep);
        drop_loose(&work, below, &mut keep);
    }
    let held = |e: &Edge| {
        let (a, b) = (state_of(e.from, e.from_side), state_of(e.to, e.to_side));
        keep.holds(&work, below, a, b)
    };
    let edges: Vec<&Edge> = work.edges.iter().filter(|e| held(e)).collect();
    merge_runs(&work.nodes, &edges, &keep.segments, &work.allele)
}

pub struct Work<'a> {
    pub nodes: Vec<Node<'a>>,
    pub edges: Vec<Edge>,
    pub links: Vec<Vec<Link>>,
    pub allele: Vec<usize>,
    gaps: HashMap<&'a [u8], &'a [(i64, i64)]>,
    // a link is the two states it leaves and enters by, the lower first
    beside_gaps: HashSet<(State, State)>,
    pub straight_turns: bool,
}

impl Work<'_> {
    // The links by segment and the alleles they join, from the edges
    pub fn join(&mut self) {
        self.links = vec![Vec::new(); self.nodes.len()];
        for e in &self.edges {
            self.links[e.from].push((e.to, e.from_side, e.to_side));
            self.links[e.to].push((e.from, e.to_side, e.from_side));
        }
        self.allele = alleles(&self.nodes, &self.edges);
    }

    // `size`, of a way between two feet. The haplotype of a turn still has the reference
    // between its feet, so a way round one is as long as itself, and where that is less it
    // would claim what is not lost
    pub fn way_size(
        &self,
        own: i64,
        sequence: &[u8],
        lo: (i64, Side),
        hi: (i64, Side),
        beside_gap: bool,
    ) -> i64 {
        if !self.straight_turns || lo.1 != hi.1 {
            self.size(own, sequence, lo, hi, beside_gap)
        } else if own < hi.0 - lo.0 {
            0
        } else {
            own
        }
    }

    // The size of a change that has `own` bp in place of the reference from `lo` to `hi`,
    // each with the side of the backbone there: the longer of the two. How much of a gap in
    // the reference there is to lose is not known, so a skip is as long as the bases it
    // passes. A skip with less sequence of its own than that is no change where what it lacks
    // isn't known, though a track would draw it as a deletion: where at least half of what it
    // passes is gaps, or where paths take it only with a gap in their own sequence there,
    // `beside_gap`
    pub fn size(
        &self,
        own: i64,
        sequence: &[u8],
        lo: (i64, Side),
        hi: (i64, Side),
        beside_gap: bool,
    ) -> i64 {
        let reference = hi.0 - lo.0;
        let skips = lo.1 == Side::End && hi.1 == Side::Start;
        let gap = match self.gaps.get(sequence) {
            Some(runs) if skips => n_within(runs, lo.0, hi.0),
            _ => 0,
        };
        let unknown = beside_gap || gap > 0 && 2 * gap >= reference;
        if skips && own < reference && unknown {
            0
        } else {
            own.max(reference - gap)
        }
    }

    pub fn is_beside_gap(&self, a: State, b: State) -> bool {
        self.beside_gaps.contains(&(a.min(b), a.max(b)))
    }
}

fn prepare<'a>(graph: &'a Graph, kept: Kept<'a>, placed: &'a Placed) -> Work<'a> {
    let mut compact: Vec<Option<usize>> = vec![None; graph.node_ids.len()];
    let mut nodes: Vec<Node> = Vec::new();
    for (i, node) in placed.nodes.iter().enumerate() {
        if let Some(node) = node
            .as_ref()
            .filter(|_| !kept.left_out.contains(&(i as u32)))
        {
            compact[i] = Some(nodes.len());
            nodes.push(Node {
                name: &graph.node_ids[i],
                sequence: &placed.sequences[node.sequence as usize],
                start: node.start as i64,
                length: (node.end - node.start) as i64,
                rank: node.rank,
            });
        }
    }
    let mut beside_gaps = HashSet::new();
    let edges: Vec<Edge> = kept
        .links
        .iter()
        .enumerate()
        .filter_map(|(i, l)| {
            let (a, b) = (compact[l.source as usize]?, compact[l.target as usize]?);
            let edge = edge(a, strand(l.source_reversed), b, strand(l.target_reversed));
            if kept.beside_gaps.contains(&i) {
                let (a, b) = (state_of(a, edge.from_side), state_of(b, edge.to_side));
                beside_gaps.insert((a.min(b), a.max(b)));
            }
            Some(edge)
        })
        .collect();
    let gaps = kept.gaps.iter().map(|(&sequence, runs)| {
        let name: &[u8] = &placed.sequences[sequence as usize];
        (name, &runs[..])
    });
    let mut work = Work {
        nodes,
        edges,
        links: Vec::new(),
        allele: Vec::new(),
        gaps: gaps.collect(),
        beside_gaps,
        straight_turns: false,
    };
    work.join();
    work
}

// The backbone, every allele of `below` or more, the ways back, and the routes through what
// is left. Alleles that only their ways can size come after the routes, which end where they
// meet one that is kept
fn keep(work: &Work, below: i64) -> Keep {
    let Work {
        nodes,
        links,
        allele,
        ..
    } = work;
    let mut order: Vec<usize> = Vec::new();
    let mut members: HashMap<usize, Vec<usize>> = HashMap::new();
    for (i, &root) in allele.iter().enumerate() {
        members
            .entry(root)
            .or_insert_with(|| {
                order.push(root);
                Vec::new()
            })
            .push(i);
    }

    let backbone: Vec<bool> = nodes.iter().map(Node::backbone).collect();
    let ways = ways_back(work, &backbone, First::Turns);
    let mut keep = Keep {
        segments: backbone,
        ways: HashSet::new(),
        small: HashSet::new(),
        across_gaps: HashSet::new(),
    };
    let keep_if_large = |keep: &mut Keep, group: &[usize], content: Option<i64>| {
        // each way along it, from the outermost segment with a way back
        let [before, after] = [Side::Start, Side::End].map(|side| {
            let outward = |i: usize| match side {
                Side::Start => -nodes[i].start,
                Side::End => at(&nodes[i], side),
            };
            group
                .iter()
                .map(|&i| (outward(i), nodes[i].name, state_of(i, side)))
                .filter(|&(_, _, state)| ways[state].is_some())
                .max()
                .map(|(_, _, state)| state)
        });
        let own = group.iter().map(|&i| nodes[i].length).sum();
        let mut size = content.unwrap_or(own);
        let mut others = Vec::new();
        if let (Some(before), Some(after)) = (before, after) {
            // its ways back can come nearer each other than what it hangs from, so where that
            // sizes it only a gap or a turn tells
            let route = route_size(work, own, [before, after], &ways);
            if route == 0 || content.is_none() && route < below {
                // other haplotypes can come to it or leave it further along
                let changes = |i: usize| change_through(work, below, i, First::Turns, &|_, _| true);
                let longest = group
                    .iter()
                    .max_by_key(|&&i| (nodes[i].length, nodes[i].name));
                let mut through = vec![before / 2, after / 2, *longest.expect("a group has one")];
                through.sort_unstable();
                through.dedup();
                others.extend(through.iter().filter_map(|&i| changes(i)));
                if others.is_empty() {
                    let branches =
                        |&&i: &&usize| links[i].iter().any(|&(j, ..)| allele[j] != allele[i]);
                    others.extend(group.iter().filter(branches).find_map(|&i| changes(i)));
                }
                if others.is_empty() {
                    return;
                }
            }
            let larger = others.iter().map(|other| other.size).max();
            size = size.max(route).max(larger.unwrap_or(0));
        }
        if size < below {
            return;
        }
        for &i in group {
            keep.segments[i] = true;
            for &(j, side, there) in &links[i] {
                if continues(&nodes[i], side, &nodes[j], there) {
                    keep.ways
                        .insert(key((state_of(i, side), state_of(j, there))));
                }
            }
        }
        for other in &others {
            keep.way(&other.way);
        }
        if others.is_empty() {
            for state in [before, after].into_iter().flatten() {
                keep.way_back(state, &ways);
            }
        }
    };
    let alleles = order.iter().map(|root| &members[root][..]);
    let sized = alleles.map(|group| (group, content(group, work)));
    let (sized, by_ways): (Vec<_>, Vec<_>) = sized
        .filter(|(group, size)| !nodes[group[0]].backbone() && size.is_none_or(|bp| bp >= below))
        .partition(|(_, size)| size.is_some());
    for (group, size) in sized {
        keep_if_large(&mut keep, group, size);
    }
    keep_routes(work, below, &mut keep);
    for (group, size) in by_ways {
        keep_if_large(&mut keep, group, size);
    }
    keep
}

fn merge_runs(nodes: &[Node], edges: &[&Edge], kept: &[bool], allele: &[usize]) -> Vec<u8> {
    let key = |i: usize, side: Side| (i, side == Side::End);
    let mut degree: HashMap<(usize, bool), usize> = HashMap::new();
    for e in edges {
        *degree.entry(key(e.from, e.from_side)).or_default() += 1;
        *degree.entry(key(e.to, e.to_side)).or_default() += 1;
    }
    // the next segment along the sequence, and the side each joins it by
    struct Step {
        j: usize,
        out: Side,
        into: Side,
    }
    let mut next: HashMap<usize, Step> = HashMap::new();
    let mut has_prev: HashSet<usize> = HashSet::new();
    let mut internal: HashSet<usize> = HashSet::new();
    for (k, e) in edges.iter().enumerate() {
        let (a, b) = ((e.from, e.from_side), (e.to, e.to_side));
        if a.0 != b.0
            && allele[a.0] == allele[b.0]
            && continues(&nodes[a.0], a.1, &nodes[b.0], b.1)
            && degree[&key(a.0, a.1)] == 1
            && degree[&key(b.0, b.1)] == 1
        {
            // by side, as a segment of no length starts where the next one does
            let (left, right) = if a.1 == Side::End { (a, b) } else { (b, a) };
            next.insert(
                left.0,
                Step {
                    j: right.0,
                    out: left.1,
                    into: right.1,
                },
            );
            has_prev.insert(right.0);
            internal.insert(k);
        }
    }
    // a run member's outer side, as the merged segment's start or end
    let mut head_of: Vec<usize> = (0..nodes.len()).collect();
    let mut outer: HashMap<(usize, bool), Side> = HashMap::new();
    let mut merged: HashMap<usize, i64> = HashMap::new();
    for i in 0..nodes.len() {
        if !kept[i] || has_prev.contains(&i) || !next.contains_key(&i) {
            continue;
        }
        let mut run = vec![i];
        let mut into = next[&i].out.flip();
        outer.insert(key(i, into), Side::Start);
        let mut step = next.get(&i);
        while let Some(s) = step {
            run.push(s.j);
            into = s.into;
            step = next.get(&s.j);
        }
        outer.insert(
            key(*run.last().expect("run has a head"), into.flip()),
            Side::End,
        );
        for &j in &run {
            head_of[j] = i;
        }
        merged.insert(i, run.iter().map(|&j| nodes[j].length).sum());
    }
    let endpoint = |i: usize, side: Side| -> (usize, Option<Side>) {
        let side = if head_of[i] == i && !merged.contains_key(&i) {
            Some(side)
        } else {
            outer.get(&key(i, side)).copied()
        };
        (head_of[i], side)
    };

    let out_nodes: Vec<OutNode> = (0..nodes.len())
        .filter(|&i| kept[i] && head_of[i] == i)
        .map(|i| (i, merged.get(&i).copied()))
        .collect();
    let out_edges: Vec<OutEdge> = edges
        .iter()
        .enumerate()
        .filter(|(k, _)| !internal.contains(k))
        .map(|(_, e)| {
            if !merged.contains_key(&head_of[e.from]) && !merged.contains_key(&head_of[e.to]) {
                return (
                    nodes[e.from].name,
                    e.from_strand,
                    nodes[e.to].name,
                    e.to_strand,
                );
            }
            let (from, from_side) = endpoint(e.from, e.from_side);
            let (to, to_side) = endpoint(e.to, e.to_side);
            (
                nodes[from].name,
                if from_side == Some(Side::End) {
                    b'+'
                } else {
                    b'-'
                },
                nodes[to].name,
                if to_side == Some(Side::Start) {
                    b'+'
                } else {
                    b'-'
                },
            )
        })
        .collect();
    rgfa(nodes, &out_nodes, &out_edges)
}

#[cfg(test)]
mod tests {
    use super::*;

    // GFA lines with spaces for tabs
    fn gfa(lines: &[&str]) -> String {
        lines.iter().map(|l| l.replace(' ', "\t") + "\n").collect()
    }

    fn folded(text: &str, below: i64) -> String {
        folded_on(text, below, None)
    }

    fn folded_on(text: &str, below: i64, reference: Option<&str>) -> String {
        let graph = Graph::read(text.as_bytes()).unwrap();
        let (graph, placed) = crate::place_graph("test", graph, reference).unwrap();
        let all = Kept {
            links: &graph.links,
            left_out: &HashSet::new(),
            gaps: &Gaps::new(),
            beside_gaps: &HashSet::new(),
            turns: Turns::AsAlleles,
        };
        String::from_utf8(fold(&graph, all, &placed, below)).unwrap()
    }

    fn twice(text: &str, first: i64, below: i64) -> String {
        folded(&folded(text, first), below)
    }

    fn segment(name: &str, length: i64, sequence: &str, start: i64, rank: i64) -> String {
        format!("S {name} * LN:i:{length} SN:Z:{sequence} SO:i:{start} SR:i:{rank}")
    }

    fn rgfa(segments: &[(&str, i64, &str, i64, i64)], links: &[&str]) -> String {
        let mut lines: Vec<String> = segments
            .iter()
            .map(|&(name, length, sequence, start, rank)| {
                segment(name, length, sequence, start, rank)
            })
            .collect();
        lines.extend(links.iter().map(|l| format!("L {l} 0M")));
        gfa(&lines.iter().map(String::as_str).collect::<Vec<_>>())
    }

    fn written(segments: &[(&str, i64, &str, i64, i64)], links: &[&str]) -> String {
        format!("H\tVN:Z:1.0\n{}", rgfa(segments, links))
    }

    #[test]
    fn a_single_segment_inversion_folds_by_its_reference_span() {
        let g = rgfa(
            &[
                ("a", 100, "chr", 0, 0),
                ("b", 140, "chr", 100, 0),
                ("c", 100, "chr", 240, 0),
            ],
            &["a + b +", "b + c +", "a + b -", "b - c +"],
        );
        assert_eq!(
            folded(&g, 100),
            written(
                &[
                    ("a", 100, "chr", 0, 0),
                    ("b", 140, "chr", 100, 0),
                    ("c", 100, "chr", 240, 0),
                ],
                &["a + b +", "b + c +", "a + b -", "b - c +"],
            )
        );
        assert_eq!(
            folded(&g, 100_000),
            written(&[("a", 340, "chr", 0, 0)], &[])
        );
    }

    fn uneven_inversion() -> String {
        rgfa(
            &[
                ("p", 100, "chr", 0, 0),
                ("s1", 30, "chr", 100, 0),
                ("s2", 40, "chr", 130, 0),
                ("s3", 100, "chr", 170, 0),
                ("n", 100, "chr", 270, 0),
            ],
            &[
                "p + s1 +",
                "s1 + s2 +",
                "s2 + s3 +",
                "s3 + n +",
                "p + s3 -",
                "s1 - n +",
            ],
        )
    }

    #[test]
    fn both_breakpoints_of_an_uneven_inversion_fold_alike() {
        let g = uneven_inversion();
        assert_eq!(
            folded(&g, 100),
            written(
                &[
                    ("p", 100, "chr", 0, 0),
                    ("s1", 170, "chr", 100, 0),
                    ("n", 100, "chr", 270, 0),
                ],
                &["p + s1 +", "s1 + n +", "p + s1 -", "s1 - n +"],
            )
        );
        assert_eq!(folded(&g, 1000), written(&[("p", 370, "chr", 0, 0)], &[]));
    }

    #[test]
    fn an_inversion_folded_twice_folds_as_once() {
        let g = uneven_inversion();
        assert_eq!(twice(&g, 50, 1000), folded(&g, 1000));
    }

    #[test]
    fn a_tandem_self_link_folds_by_the_segment_it_repeats() {
        let segments = [
            ("a", 100, "chr", 0, 0),
            ("b", 140, "chr", 100, 0),
            ("c", 100, "chr", 240, 0),
        ];
        let g = rgfa(&segments, &["a + b +", "b + c +", "b + b +"]);
        assert_eq!(folded(&g, 100), format!("H\tVN:Z:1.0\n{g}"));
        assert_eq!(folded(&g, 1000), written(&[("a", 340, "chr", 0, 0)], &[]));
    }

    #[test]
    fn a_back_link_between_segments_that_abut_after_a_merge_is_no_continuation() {
        let g = rgfa(
            &[
                ("a", 100, "chr", 0, 0),
                ("b", 100, "chr", 100, 0),
                ("c", 100, "chr", 200, 0),
                ("d", 100, "chr", 300, 0),
                ("y", 2000, "alt", 0, 1),
            ],
            &[
                "a + b +", "b + c +", "c + d +", "b + y +", "y + c +", "c + a +",
            ],
        );
        let once = folded(&g, 1000);
        assert_eq!(
            once,
            written(
                &[
                    ("a", 200, "chr", 0, 0),
                    ("c", 200, "chr", 200, 0),
                    ("y", 2000, "alt", 0, 1),
                ],
                &["a + c +", "a + y +", "y + c +"],
            )
        );
        assert_eq!(twice(&g, 50, 1000), once);
    }

    #[test]
    fn an_allele_on_a_neighbours_far_side_keeps_its_size_through_a_merge() {
        let g = rgfa(
            &[
                ("pre", 100, "chr", 0, 0),
                ("prev", 100, "chr", 100, 0),
                ("m", 100, "chr", 200, 0),
                ("next", 100, "chr", 300, 0),
                ("after", 100, "chr", 400, 0),
                ("x", 50, "alt", 0, 1),
            ],
            &[
                "pre + prev +",
                "prev + m +",
                "m + next +",
                "next + after +",
                "prev + x +",
                "x + next -",
            ],
        );
        assert_eq!(
            folded(&g, 150),
            written(
                &[
                    ("pre", 200, "chr", 0, 0),
                    ("m", 200, "chr", 200, 0),
                    ("after", 100, "chr", 400, 0),
                    ("x", 50, "alt", 0, 1),
                ],
                &["pre + m +", "m + after +", "pre + x +", "x + m -"],
            )
        );
        assert_eq!(folded(&g, 250), written(&[("pre", 500, "chr", 0, 0)], &[]));
        assert_eq!(twice(&g, 10, 80), folded(&g, 80));
        assert_eq!(twice(&g, 10, 150), folded(&g, 150));
    }

    #[test]
    fn a_reversed_reference_step_reads_forward_and_stays_on_the_backbone() {
        let g = gfa(&[
            "S a * LN:i:100",
            "S b * LN:i:100",
            "S c * LN:i:100",
            "S x * LN:i:50",
            "L a + b - 0M",
            "L b - c + 0M",
            "L a + x + 0M",
            "L x + c + 0M",
            "P ref a+,b-,c+ *",
            "P alt a+,x+,c+ *",
        ]);
        assert_eq!(
            folded_on(&g, 1000, Some("ref")),
            written(&[("a", 300, "ref", 0, 0)], &[])
        );
        assert_eq!(
            folded_on(&g, 75, Some("ref")),
            written(
                &[
                    ("a", 100, "ref", 0, 0),
                    ("b", 100, "ref", 100, 0),
                    ("c", 100, "ref", 200, 0),
                    ("x", 50, "alt", 100, 1),
                ],
                &["a + b +", "b + c +", "a + x +", "x + c +"],
            )
        );
    }

    #[test]
    fn a_tagged_graph_with_walks_folds_as_the_same_graph_anchored_by_its_paths_does() {
        let tagged = gfa(&[
            "S 1 * LN:i:8000 SN:Z:ref#0#chr SO:i:0 SR:i:0",
            "S 4 * LN:i:8000 SN:Z:ref#0#chr SO:i:8000 SR:i:0",
            "S 3 * LN:i:11000 SN:Z:ref#0#chr SO:i:16000 SR:i:0",
            "S 2 * LN:i:7000 SN:Z:ref#0#chr SO:i:27000 SR:i:0",
            "S 5 * LN:i:10000 SN:Z:ref#0#chr SO:i:34000 SR:i:0",
            "S 6 * LN:i:9000 SN:Z:ref#0#chr SO:i:44000 SR:i:0",
            "S s * LN:i:40 SN:Z:hap1#1#chr SO:i:16000 SR:i:1",
            "L 1 + 4 - 0M",
            "L 4 - 3 - 0M",
            "L 3 - 2 - 0M",
            "L 2 - 5 + 0M",
            "L 5 + 6 + 0M",
            "L 4 - 2 - 0M",
            "L 4 - s + 0M",
            "L s + 3 - 0M",
            "W ref 0 chr 0 53000 >1<4<3<2>5>6",
            "W hap0 1 chr 0 42000 >1<4<2>5>6",
            "W hap1 1 chr 0 53040 >1<4>s<3<2>5>6",
        ]);
        let folded = written(
            &[
                ("1", 16000, "ref#0#chr", 0, 0),
                ("3", 11000, "ref#0#chr", 16000, 0),
                ("2", 26000, "ref#0#chr", 27000, 0),
            ],
            &["1 + 3 +", "3 + 2 +", "1 + 2 +"],
        );
        assert_eq!(folded_on(&tagged, 5000, None), folded);
        let untagged: String = tagged
            .lines()
            .map(|line| {
                line.split('\t')
                    .filter(|field| !field.starts_with("SN:Z:") && !field.starts_with("SO:i:"))
                    .filter(|field| !field.starts_with("SR:i:"))
                    .collect::<Vec<_>>()
                    .join("\t")
                    + "\n"
            })
            .collect();
        assert_eq!(folded_on(&untagged, 5000, Some("ref#0#chr")), folded);
    }

    // Hosted fold10000 at chr4:45.5-50.5 Mb folded under 27,027 bp: both ends
    // of a 32,562 bp allele led only into a 161 bp run whose way back ran
    // through the allele. Here x1 to x3 end into r1 and r2, which lead nowhere
    // else and fold, and y joins x3 to b
    #[test]
    fn an_allele_whose_ends_loop_back_into_it_stays_joined() {
        let g = rgfa(
            &[
                ("a", 1000, "chr", 0, 0),
                ("b", 1000, "chr", 1000, 0),
                ("c", 1000, "chr", 2000, 0),
                ("r1", 50, "hg1", 0, 1),
                ("r2", 50, "hg1", 50, 1),
                ("x1", 300, "hg2", 0, 2),
                ("x2", 300, "hg2", 300, 2),
                ("x3", 300, "hg2", 600, 2),
                ("y", 100, "hg3", 0, 1),
            ],
            &[
                "a + b +",
                "b + c +",
                "r1 + r2 +",
                "r1 + x1 +",
                "x1 + x2 +",
                "x2 + x3 +",
                "x3 + r2 +",
                "b + y +",
                "y + x3 +",
            ],
        );
        assert_eq!(
            folded(&g, 500),
            written(
                &[
                    ("a", 2000, "chr", 0, 0),
                    ("c", 1000, "chr", 2000, 0),
                    ("x1", 600, "hg2", 0, 2),
                    ("x3", 300, "hg2", 600, 2),
                    ("y", 100, "hg3", 0, 1),
                ],
                &["a + c +", "x1 + x3 +", "a + y +", "y + x3 +",],
            )
        );
    }

    #[test]
    fn a_reversed_step_off_the_reference_keeps_its_allele_whole() {
        let g = gfa(&[
            "S a * LN:i:100",
            "S c * LN:i:100",
            "S x * LN:i:600",
            "S y * LN:i:600",
            "L a + c + 0M",
            "L a + x + 0M",
            "L x + y - 0M",
            "L y - c + 0M",
            "P ref a+,c+ *",
            "P alt a+,x+,y-,c+ *",
        ]);
        assert_eq!(
            folded_on(&g, 1000, Some("ref")),
            written(
                &[
                    ("a", 100, "ref", 0, 0),
                    ("c", 100, "ref", 100, 0),
                    ("x", 1200, "alt", 100, 1),
                ],
                &["a + c +", "a + x +", "x + c +"],
            )
        );
    }

    // s1>x>y>s3 skips 500 kb of chr1, and each of x and y is 300 bp
    #[test]
    fn a_deletion_through_two_small_alleles_is_kept_whole() {
        let segments = [
            ("s1", 100_000, "chr1", 0, 0),
            ("s2", 500_000, "chr1", 100_000, 0),
            ("s3", 100_000, "chr1", 600_000, 0),
            ("x", 300, "HG1#1#c", 0, 1),
            ("y", 300, "HG2#1#c", 0, 2),
        ];
        let links = ["s1 + s2 +", "s2 + s3 +", "s1 + x +", "x + y +", "y + s3 +"];
        let text = rgfa(&segments, &links);
        assert_eq!(folded(&text, 10_000), written(&segments, &links));
        assert_eq!(twice(&text, 10_000, 200_000), folded(&text, 200_000));
        assert_eq!(folded(&text, 200_000), written(&segments, &links));
        assert_eq!(folded(&text, 500_001).lines().count(), 2);
    }

    #[test]
    fn an_insertion_of_twenty_small_alleles_is_kept_whole() {
        let names: Vec<(String, String)> = (0..20)
            .map(|i| (format!("a{i}"), format!("HG{i}#1#c")))
            .collect();
        let mut segments = vec![
            ("s1", 100_000, "chr1", 0, 0),
            ("s2", 100_000, "chr1", 100_000, 0),
        ];
        segments.extend(
            names
                .iter()
                .map(|(n, s)| (n.as_str(), 900, s.as_str(), 0, 1)),
        );
        let mut links = vec!["s1 + s2 +".to_string(), "s1 + a0 +".into()];
        links.extend((1..20).map(|i| format!("a{} + a{i} +", i - 1)));
        links.push("a19 + s2 +".into());
        let links: Vec<&str> = links.iter().map(String::as_str).collect();
        let text = rgfa(&segments, &links);
        assert_eq!(folded(&text, 10_000), written(&segments, &links));
        assert_eq!(folded(&text, 18_001).lines().count(), 2);
    }

    // two small alleles side by side are two small changes, not one large one
    #[test]
    fn small_alleles_that_no_one_route_joins_still_fold() {
        let segments = [
            ("s1", 100_000, "chr1", 0, 0),
            ("s2", 9000, "chr1", 100_000, 0),
            ("s3", 100, "chr1", 109_000, 0),
            ("s4", 9000, "chr1", 109_100, 0),
            ("s5", 100_000, "chr1", 118_100, 0),
            ("x", 300, "HG1#1#c", 0, 1),
            ("y", 300, "HG2#1#c", 0, 1),
        ];
        let links = [
            "s1 + s2 +",
            "s2 + s3 +",
            "s3 + s4 +",
            "s4 + s5 +",
            "s1 + x +",
            "x + s3 +",
            "s3 + y +",
            "y + s5 +",
        ];
        assert_eq!(folded(&rgfa(&segments, &links), 10_000).lines().count(), 2);
    }

    // s1>x>y>s3 skips 500 kb of chr1, and x and y lie 400 bp apart on one contig
    #[test]
    fn a_large_change_keeps_a_small_skip_along_its_own_contig() {
        let segments = [
            ("s1", 100_000, "chr1", 0, 0),
            ("s2", 500_000, "chr1", 100_000, 0),
            ("s3", 100_000, "chr1", 600_000, 0),
            ("x", 300, "HG1#1#c", 0, 1),
            ("y", 300, "HG1#1#c", 700, 1),
        ];
        let links = ["s1 + s2 +", "s2 + s3 +", "s1 + x +", "x + y +", "y + s3 +"];
        let text = rgfa(&segments, &links);
        assert_eq!(folded(&text, 10_000), written(&segments, &links));
        assert_eq!(twice(&text, 10_000, 200_000), folded(&text, 200_000));
        assert_eq!(folded(&text, 500_001).lines().count(), 2);
    }

    #[test]
    fn a_big_allele_keeps_the_small_skip_its_way_back_takes() {
        let g = rgfa(
            &[
                ("s1", 100_000, "chr1", 0, 0),
                ("s2", 100_000, "chr1", 100_000, 0),
                ("b", 20_000, "HG1#1#c", 0, 1),
                ("x", 300, "HG1#1#c", 20_400, 1),
            ],
            &["s1 + s2 +", "s1 + b +", "b + x +", "x + s2 +"],
        );
        assert_eq!(folded(&g, 10_000), format!("H\tVN:Z:1.0\n{g}"));
    }

    // x is the shorter way from b's end to the reference, but only by going into
    // it and out again by its start, which no haplotype does: y's end is the way
    #[test]
    fn a_way_back_leaves_a_segment_by_its_other_side() {
        let segments = [
            ("s1", 100_000, "chr1", 0, 0),
            ("s2", 100_000, "chr1", 100_000, 0),
            ("s3", 100_000, "chr1", 200_000, 0),
            ("b", 20_000, "HG1#1#c", 0, 1),
            ("x", 300, "HG2#1#c", 0, 1),
            ("y", 900, "HG3#1#c", 0, 1),
        ];
        let links = [
            "s1 + s2 +",
            "s2 + s3 +",
            "s1 + b +",
            "b + x +",
            "x - s2 +",
            "x + y +",
            "y + s3 +",
        ];
        let folded = folded(&rgfa(&segments, &links), 10_000);
        for link in ["b\t+\tx\t+", "x\t+\ty\t+", "y\t+\ts3\t+"] {
            assert!(folded.contains(link), "{link} in {folded}");
        }
    }

    // b1 and b2, 400 bp apart on one contig, stand on either side of s2, whose
    // 500 kb only the link between them skips
    #[test]
    fn a_small_skip_between_ends_that_are_far_apart_without_it_stays() {
        let segments = [
            ("s1", 100_000, "chr1", 0, 0),
            ("s2", 500_000, "chr1", 100_000, 0),
            ("s3", 100_000, "chr1", 600_000, 0),
            ("b1", 20_000, "HG1#1#c", 0, 1),
            ("b2", 20_000, "HG1#1#c", 20_400, 1),
        ];
        let links = [
            "s1 + s2 +",
            "s2 + s3 +",
            "s1 + b1 +",
            "b1 + s2 +",
            "s2 + b2 +",
            "b2 + s3 +",
            "b1 + b2 +",
        ];
        let text = rgfa(&segments, &links);
        assert_eq!(folded(&text, 10_000), written(&segments, &links));
        assert_eq!(folded(&text, 1_000), written(&segments, &links));
    }

    #[test]
    fn a_small_repeat_at_an_alleles_end_folds() {
        let g = rgfa(
            &[
                ("s1", 100_000, "chr1", 0, 0),
                ("b", 20_000, "HG1#1#c", 0, 1),
                ("t", 500, "HG1#1#c", 20_000, 1),
            ],
            &["s1 + b +", "b + t +", "t + t +"],
        );
        assert_eq!(
            folded(&g, 10_000),
            written(
                &[
                    ("s1", 100_000, "chr1", 0, 0),
                    ("b", 20_500, "HG1#1#c", 0, 1)
                ],
                &["s1 + b +"],
            )
        );
    }

    // b's own end is a dead end, t, and m, inside it, leads on to s2 through y
    #[test]
    fn a_big_allele_that_ends_nowhere_keeps_its_way_on_from_inside() {
        let g = rgfa(
            &[
                ("s1", 100_000, "chr1", 0, 0),
                ("s2", 100_000, "chr1", 100_000, 0),
                ("m", 20_000, "HG1#1#c", 0, 1),
                ("t", 500, "HG1#1#c", 20_000, 1),
                ("y", 300, "HG2#1#c", 0, 1),
            ],
            &["s1 + s2 +", "s1 + m +", "m + t +", "m + y +", "y + s2 +"],
        );
        assert_eq!(folded(&g, 10_000), format!("H\tVN:Z:1.0\n{g}"));
    }

    #[test]
    fn a_small_deletion_inside_a_big_allele_folds() {
        let g = rgfa(
            &[
                ("s1", 100_000, "chr1", 0, 0),
                ("s2", 100_000, "chr1", 100_000, 0),
                ("b1", 20_000, "HG1#1#c", 0, 1),
                ("b2", 400, "HG1#1#c", 20_000, 1),
                ("b3", 20_000, "HG1#1#c", 20_400, 1),
            ],
            &[
                "s1 + s2 +",
                "s1 + b1 +",
                "b1 + b2 +",
                "b2 + b3 +",
                "b1 + b3 +",
                "b3 + s2 +",
            ],
        );
        assert_eq!(
            folded(&g, 10_000),
            written(
                &[
                    ("s1", 100_000, "chr1", 0, 0),
                    ("s2", 100_000, "chr1", 100_000, 0),
                    ("b1", 40_400, "HG1#1#c", 0, 1),
                ],
                &["s1 + s2 +", "s1 + b1 +", "b1 + s2 +"],
            )
        );
    }

    // each step through a segment of no length costs nothing, and the way back
    // from it ran round its own link forever
    #[test]
    fn a_segment_of_no_length_that_links_to_itself_folds() {
        let segments = [
            ("s1", 1000, "chr1", 0, 0),
            ("s2", 1000, "chr1", 1000, 0),
            ("b", 200, "alt1", 0, 1),
            ("a", 0, "alt2", 0, 1),
            ("c", 30, "alt2", 0, 1),
        ];
        let links = [
            "s1 + s2 +",
            "s1 + b +",
            "b + a +",
            "a + a +",
            "a + c +",
            "c + s2 +",
        ];
        let out = folded(&rgfa(&segments, &links), 100);
        assert_eq!(out, written(&segments, &links));
    }

    #[test]
    fn a_reference_segment_of_no_length_merges_with_its_neighbours() {
        let g = rgfa(
            &[
                ("a", 100, "chr", 0, 0),
                ("z", 0, "chr", 100, 0),
                ("b", 100, "chr", 100, 0),
            ],
            &["a + z +", "z + b +"],
        );
        assert_eq!(folded(&g, 50), written(&[("a", 200, "chr", 0, 0)], &[]));
    }
}

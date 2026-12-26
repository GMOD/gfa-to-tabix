// Turns: where a haplotype that reads the reference one way goes on along it the
// other way. A turn joins two ends of backbone segments, or two starts, and an inversion
// has one of each.
//
// The haplotype of a turn still has the reference between the turn's two feet, where that
// of a skip has not. A fold that sizes both alike keeps a 20 bp segment at the breakpoint
// of an inversion of 1 Mb as if it replaced 1 Mb, and a track draws that. So with
// `Kept::turns` an allele between the feet of a turn counts for its own length alone, and
//
// - the turns of an inversion are links, whatever is on the way. Of turns with both feet
//   within `below` of each other's one stays, the graph's own link first
// - any other turn goes. It is half an inversion, whose other end the graph lacks, or the
//   way to an inverted copy of a stretch elsewhere, and a track that finds another beside it
//   draws an inversion or a deletion no haplotype has
// - a way through the alleles kept that leads round a turn with less sequence on it than lies
//   between its feet loses a link as a way across a gap does (fold.rs): one that no change runs
//   through
//
// Two turns are an inversion's where one walk takes both and reads what lies between them
// backwards: it leaves the backbone at x, lands at y, reads back to x', and lands at y', and
// `below` or more is in both x to y' and x' to y. A walk that reads an inverted copy goes on
// from where it left, so there x to y' is nothing. A turn pairs with the nearest before it,
// so an inversion inside another keeps its own.
//
// Where an assembly breaks off between them, two contigs of a haplotype have one each. Of
// those, and in a graph with no walks, the feet have to say it: two ends at p < q and two
// starts at r < s, with p <= r < q <= s, are read by no walk that takes both as anything else.

use std::collections::{BTreeSet, HashMap, HashSet};

use crate::fold::{Edge, Gaps, Node, Side, Turns, Work, at, edge};
use crate::fold_routes::{First, State, side_of, state_of, ways_back};
use crate::gaps::n_within;
use crate::gfa::{Graph, haplotype};
use crate::place::Placed;

// The feet of a turn: the sequence, by its number among the placed ones, the side of the
// backbone both are on, and where
#[derive(Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Debug)]
pub struct Turn {
    pub sequence: u32,
    pub side: Side,
    pub lo: i64,
    pub hi: i64,
}

// a turn as a walk takes it, with the bp of backbone it has read each way by then
struct Taken {
    turn: Turn,
    from: i64,
    to: i64,
    read: [i64; 2],
}

#[derive(PartialEq)]
enum Pair {
    Inversion,
    // the walk goes on from where it left, as after an inverted copy or a small variant
    Back,
}

// What two turns of a walk make, by what it reads between them
fn pair(a: &Taken, b: &Taken, below: i64) -> Option<Pair> {
    if a.turn.side == b.turn.side {
        return None;
    }
    // the way it reads there, and x, y, x' and y' as above, for a walk that comes to the two
    // reading forward
    let (way, x, y, back, on) = match a.turn.side {
        Side::End => (1, a.from, a.to, b.from, b.to),
        Side::Start => (0, b.to, b.from, a.to, a.from),
    };
    let [read, other] = [way, 1 - way].map(|way| b.read[way] - a.read[way]);
    if y.min(on) - x.max(back) >= below && read > other {
        Some(Pair::Inversion)
    } else if (on - x).abs() < below {
        Some(Pair::Back)
    } else {
        None
    }
}

// The turns of the inversions of `below` or more that a graph's walks have, and None where it
// has no walk. A turn through a segment in `gaps` has no known sequence there, so it is none
pub fn of_walks(
    graph: &Graph,
    placed: &Placed,
    gaps: &HashSet<u32>,
    reference_gaps: &Gaps,
    below: i64,
) -> Option<BTreeSet<Turn>> {
    let mut whole = BTreeSet::new();
    // by haplotype, those of its walks that have no partner in the walk
    let mut alone: HashMap<&[u8], BTreeSet<Turn>> = HashMap::new();
    for path in &graph.paths {
        let alone = alone.entry(haplotype(&path.name)).or_default();
        let mut open: Vec<Taken> = Vec::new();
        let (mut read, mut gap) = ([0, 0], false);
        // the last segment on the backbone, and whether it was read backwards
        let mut last = None;
        for step in &path.steps {
            let node = placed.nodes[step.node() as usize].as_ref();
            let Some(node) = node.filter(|node| node.rank == 0) else {
                gap |= gaps.contains(&step.node());
                continue;
            };
            let backwards = step.reversed();
            if let Some((left, was)) = last.replace((node, backwards)) {
                let turns = was != backwards;
                if left.sequence != node.sequence || turns && gap {
                    alone.extend(open.drain(..).map(|taken| taken.turn));
                } else if turns {
                    let (side, from, to) = match was {
                        true => (Side::Start, left.start as i64, node.start as i64),
                        false => (Side::End, left.end as i64, node.end as i64),
                    };
                    let turn = Turn {
                        sequence: node.sequence,
                        side,
                        lo: from.min(to),
                        hi: from.max(to),
                    };
                    let taken = Taken {
                        turn,
                        from,
                        to,
                        read,
                    };
                    let makes = |before: &Taken| pair(before, &taken, below);
                    if let Some(i) = open.iter().rposition(|t| makes(t) == Some(Pair::Inversion)) {
                        // what an inversion inside another reads is its own
                        read = open[i].read;
                        if !leaves_out_a_gap(&open[i].turn, &turn, reference_gaps, below) {
                            whole.extend([open[i].turn, turn]);
                        }
                        open.truncate(i);
                    } else if open.last().and_then(makes) == Some(Pair::Back) {
                        open.pop();
                    } else if turn.hi - turn.lo >= below {
                        open.push(taken);
                    }
                }
            }
            read[usize::from(backwards)] += (node.end - node.start) as i64;
            gap = false;
        }
        alone.extend(open.into_iter().map(|taken| taken.turn));
    }
    whole.extend(
        alone
            .values()
            .flat_map(|turns| in_order(turns, reference_gaps, below)),
    );
    (!graph.paths.is_empty()).then_some(whole)
}

// Whether two turns of one inversion leave out `below` or more of the reference between a foot
// of one and that of the other, at least half of it gaps: a track draws that as deleted
fn leaves_out_a_gap(one: &Turn, other: &Turn, gaps: &Gaps, below: i64) -> bool {
    let Some(runs) = gaps.get(&one.sequence) else {
        return false;
    };
    let beside = [(one.lo, other.lo), (one.hi, other.hi)];
    beside.iter().any(|&(a, b)| {
        let (lo, hi) = (a.min(b), a.max(b));
        hi - lo >= below && 2 * n_within(runs, lo, hi) >= hi - lo
    })
}

// The turns that make an inversion of `below` or more by the order of their feet
fn in_order(turns: &BTreeSet<Turn>, gaps: &Gaps, below: i64) -> BTreeSet<Turn> {
    let mut whole = BTreeSet::new();
    for ends in turns.iter().filter(|turn| turn.side == Side::End) {
        let start = |lo, hi| Turn {
            side: Side::Start,
            lo,
            hi,
            ..*ends
        };
        let inside = turns.range(start(ends.lo, ends.hi)..=start(ends.hi - below, i64::MAX));
        let pairs = inside.filter(|starts| starts.hi >= ends.hi);
        for starts in pairs.filter(|starts| !leaves_out_a_gap(ends, starts, gaps, below)) {
            whole.extend([*ends, *starts]);
        }
    }
    whole
}

// Gives a graph the turns of inversions, each as a link, and takes out any other of `below`
// or more
pub fn straighten(work: &mut Work, placed: &Placed, turns: Turns, gaps: &Gaps, below: i64) {
    let names = placed.sequences.iter().map(|name| &name[..]);
    let number: HashMap<&[u8], u32> = names.zip(0..).collect();
    let turn_of = |nodes: &[Node], a: State, b: State| {
        let [lo, hi] = turns_round(nodes, a, b, below)?;
        Some(Turn {
            sequence: number[nodes[a / 2].sequence],
            side: side_of(a),
            lo,
            hi,
        })
    };
    let of_link = |nodes: &[Node], e: &Edge| {
        let (a, b) = (state_of(e.from, e.from_side), state_of(e.to, e.to_side));
        turn_of(nodes, a, b)
    };
    let whole = match turns {
        Turns::AsAlleles => return,
        Turns::Whole(whole) => whole.clone(),
        Turns::InOrder => {
            let nodes = &work.nodes;
            let links = work.edges.iter();
            let mut found: BTreeSet<Turn> = links.filter_map(|e| of_link(nodes, e)).collect();
            // and those through alleles, by the way back from each that hangs from the backbone
            let backbone: Vec<bool> = nodes.iter().map(Node::backbone).collect();
            for ways in [First::Turns, First::Length].map(|by| ways_back(work, &backbone, by)) {
                for (foot, links) in work.links.iter().enumerate().filter(|&(i, _)| backbone[i]) {
                    found.extend(links.iter().filter_map(|&(i, side, there)| {
                        let (to, lands) = ways[state_of(i, there.flip())].as_ref()?.landing;
                        turn_of(nodes, state_of(foot, side), state_of(to, lands))
                    }));
                }
            }
            in_order(&found, gaps, below)
        }
    };
    let Work { nodes, edges, .. } = work;
    edges.retain(|e| of_link(nodes, e).is_none_or(|turn| whole.contains(&turn)));
    let feet = |turn: &Turn| [turn.lo, turn.hi].map(|at| (turn.sequence, turn.side, at));
    let ends: HashSet<(u32, Side, i64)> = whole.iter().flat_map(feet).collect();
    let mut state: HashMap<(u32, Side, i64), State> = HashMap::new();
    for (i, node) in nodes.iter().enumerate().filter(|(_, node)| node.backbone()) {
        for side in [Side::Start, Side::End] {
            let end = (number[node.sequence], side, at(node, side));
            if ends.contains(&end) {
                state.entry(end).or_insert(state_of(i, side));
            }
        }
    }
    let mut held: BTreeSet<Turn> = edges.iter().filter_map(|e| of_link(nodes, e)).collect();
    for turn in &whole {
        let from = |lo| Turn { lo, hi: 0, ..*turn };
        let one_is_near = held
            .range(from(turn.lo - below + 1)..from(turn.lo + below))
            .any(|other| (other.hi - turn.hi).abs() < below);
        if let [Some(lo), Some(hi)] = feet(turn).map(|end| state.get(&end))
            && !one_is_near
        {
            held.insert(*turn);
            let (leaves, lands) = match turn.side {
                Side::End => (b'+', b'-'),
                Side::Start => (b'-', b'+'),
            };
            edges.push(edge(lo / 2, leaves, hi / 2, lands));
        }
    }
    work.join();
    work.straight_turns = true;
}

// The two feet, the lower first, where a haplotype that leaves the backbone by one of two ends
// of segments and lands on the other goes on the other way, `below` or more from there
pub fn turns_round(nodes: &[Node], a: State, b: State, below: i64) -> Option<[i64; 2]> {
    let (m, n) = (&nodes[a / 2], &nodes[b / 2]);
    let one = m.backbone() && n.backbone() && m.sequence == n.sequence;
    let (p, q) = (at(m, side_of(a)), at(n, side_of(b)));
    let turns = one && side_of(a) == side_of(b) && (p - q).abs() >= below;
    turns.then(|| [p.min(q), p.max(q)])
}

#[cfg(test)]
mod tests {
    use std::collections::HashSet;

    use super::{Turn, in_order, of_walks};
    use crate::fold::{Gaps, Kept, Side, Turns, fold};
    use crate::gfa::Graph;

    // The segments off the reference and the links of a tier under 100 bp, but for the
    // reference's own. r1 to r5 are the reference, 100, 1000, 100, 1000 and 100 bp
    fn tier(
        alleles: &[(&str, i64)],
        links: &[&str],
        walks: &[&str],
        straight: bool,
    ) -> Vec<String> {
        let mut lines = Vec::new();
        let mut start = 0;
        for (i, bp) in [100, 1000, 100, 1000, 100].iter().enumerate() {
            lines.push(format!(
                "S r{} * LN:i:{bp} SN:Z:chr SO:i:{start} SR:i:0",
                i + 1
            ));
            start += bp;
        }
        for (name, bp) in alleles {
            lines.push(format!("S {name} * LN:i:{bp} SN:Z:{name} SO:i:0 SR:i:1"));
        }
        let own: Vec<String> = (1..5).map(|i| format!("r{i} + r{} +", i + 1)).collect();
        lines.extend(
            own.iter()
                .map(String::as_str)
                .chain(links.iter().copied())
                .map(|l| format!("L {l} 0M")),
        );
        lines.extend(
            walks
                .iter()
                .enumerate()
                .map(|(i, w)| format!("W h{i} 1 c 0 1 {w}")),
        );
        let text: String = lines.iter().map(|l| l.replace(' ', "\t") + "\n").collect();
        let graph = Graph::read(text.as_bytes()).unwrap();
        let (graph, placed) = crate::place_graph("test", graph, None).unwrap();
        let whole = of_walks(&graph, &placed, &HashSet::new(), &Gaps::new(), 100);
        let kept = Kept {
            links: &graph.links,
            left_out: &HashSet::new(),
            gaps: &Gaps::new(),
            beside_gaps: &HashSet::new(),
            turns: match &whole {
                _ if !straight => Turns::AsAlleles,
                Some(whole) => Turns::Whole(whole),
                None => Turns::InOrder,
            },
        };
        let text = String::from_utf8(fold(&graph, kept, &placed, 100)).unwrap();
        // reference that merged goes by the segment it starts with
        let mut rows: Vec<String> = text
            .lines()
            .filter_map(|line| {
                let c: Vec<&str> = line.split('\t').collect();
                match c[0] {
                    "S" if !c[1].starts_with('r') => Some(c[1].to_string()),
                    "L" if !(c[1].starts_with('r') && c[3].starts_with('r') && c[2] == c[4]) => {
                        Some(c[1..5].join(" "))
                    }
                    _ => None,
                }
            })
            .collect();
        rows.sort();
        rows
    }

    // an inversion of r2, by links alone and by a walk
    const IN_R2: [&str; 2] = ["r1 + r2 -", "r2 - r3 +"];

    #[test]
    fn small_sequence_at_the_turns_of_an_inversion_folds() {
        let alleles = [("x", 20), ("y", 30), ("z", 40)];
        let links = ["r1 + x +", "x + z +", "z + r2 -", "r2 - y +", "y + r3 +"];
        let walk = [">r1>x>z<r2>y>r3>r4>r5"];
        assert_eq!(tier(&alleles, &links, &[], true), IN_R2);
        assert_eq!(tier(&alleles, &links, &walk, true), IN_R2);
        // sized by the reference between their feet, they would stand in for r2
        let without = tier(&alleles, &links, &walk, false);
        assert_eq!(without.iter().filter(|row| !row.contains(' ')).count(), 3);
    }

    #[test]
    fn a_turn_the_graph_has_as_a_link_is_not_written_twice() {
        let links = ["r1 + x +", "x + r2 -", "r2 + r1 -", "r2 - r3 +"];
        let rows = ["r2 + r1 -", "r2 - r3 +"];
        assert_eq!(tier(&[("x", 20)], &links, &[], true), rows);
        assert_eq!(
            tier(&[("x", 20)], &links, &[">r1>x<r2>r3", ">r1<r2>r3"], true),
            rows
        );
    }

    #[test]
    fn an_allele_at_a_turn_stays_where_it_claims_no_reference() {
        let links = ["r1 + x +", "x + r2 -", "r2 - r3 +"];
        let walk = [">r1>x<r2>r3"];
        // with less than the 1000 bp between the turn's feet it reads as what replaced them
        assert_eq!(tier(&[("x", 999)], &links, &[], true), IN_R2);
        assert_eq!(tier(&[("x", 999)], &links, &walk, true), IN_R2);
        let rows = ["r1 + r2 -", "r1 + x +", "r2 - r3 +", "x", "x + r2 -"];
        assert_eq!(tier(&[("x", 1000)], &links, &[], true), rows);
        assert_eq!(tier(&[("x", 1000)], &links, &walk, true), rows);
        // one that leads elsewhere too, as an insertion or in place of r2, keeps those links
        for on in ["r2 +", "r3 +"] {
            let on = format!("x + {on}");
            let links = ["r1 + x +", "x + r2 -", "r2 - r3 +", &on];
            let rows = ["r1 + r2 -", "r1 + x +", "r2 - r3 +", "x", &on];
            assert_eq!(tier(&[("x", 500)], &links, &[], true), rows);
        }
    }

    #[test]
    fn two_deletions_that_end_in_one_small_allele_both_stay() {
        // x hangs from two starts alone, as at a turn, and m leads to it from r1. m is kept for
        // big, so no route to the reference by x runs through what the fold drops
        let links = [
            "r1 + m +",
            "m + big +",
            "big + r2 +",
            "m + x +",
            "x + r3 +",
            "x + r5 +",
        ];
        let mut rows = [&links[..], &["big", "m", "x"]].concat();
        rows.sort();
        let alleles = [("m", 20), ("big", 500), ("x", 30)];
        assert_eq!(tier(&alleles, &links, &[], false), rows);
        assert_eq!(tier(&alleles, &links, &[], true), rows);
    }

    #[test]
    fn a_deletion_through_an_allele_whose_nearest_ways_back_are_small_stays() {
        // x hangs from two starts, those of r2 and r5. By the nearest it is a small insertion,
        // and one haplotype goes on from it to r5
        let links = [
            "r1 + m +",
            "m + big +",
            "big + r2 +",
            "m + x +",
            "x + r2 +",
            "x + r5 +",
        ];
        let mut rows = [&links[..], &["big", "m", "x"]].concat();
        rows.sort();
        let alleles = [("m", 20), ("big", 500), ("x", 30)];
        assert_eq!(tier(&alleles, &links, &[], true), rows);
    }

    #[test]
    fn an_insertion_stays_beside_an_allele_that_only_leads_round_a_turn() {
        // z is inserted after r1 the other way round, by m, from which y leads to r5: two
        // starts are the feet of y's way by m and z
        let links = ["m - r1 -", "z + m -", "z - r2 +", "m - y +", "y + r5 +"];
        let rows = ["m", "m - r1 -", "z", "z + m -", "z - r2 +"];
        let alleles = [("m", 20), ("z", 150), ("y", 150)];
        assert_eq!(tier(&alleles, &links, &[], true), rows);
    }

    #[test]
    fn a_small_allele_in_place_of_much_reference_stays() {
        let rows = ["r1 + x +", "x", "x + r3 +"];
        let links = ["r1 + x +", "x + r3 +"];
        assert_eq!(tier(&[("x", 20)], &links, &[], true), rows);
        assert_eq!(tier(&[("x", 20)], &links, &[">r1>x>r3"], true), rows);
    }

    #[test]
    fn a_small_allele_kept_for_another_loses_its_link_to_the_turn() {
        // x leads from r1 to big, an insertion there, and in another haplotype to r2 turned
        let alleles = [("x", 20), ("big", 500)];
        let links = [
            "r1 + x +",
            "x + big +",
            "big + r2 +",
            "x + r2 -",
            "r2 - r3 +",
        ];
        let walks = [">r1>x>big>r2>r3", ">r1>x<r2>r3"];
        let rows = [
            "big",
            "big + r2 +",
            "r1 + r2 -",
            "r1 + x +",
            "r2 - r3 +",
            "x",
            "x + big +",
        ];
        assert_eq!(tier(&alleles, &links, &walks, true), rows);
        assert_eq!(tier(&alleles, &links, &[], true), rows);
    }

    #[test]
    fn a_turn_with_no_partner_goes() {
        // a contig that ends inside an inversion, straight and through x
        for (links, walk) in [
            (vec!["r1 + r2 -"], ">r1<r2"),
            (vec!["r1 + x +", "x + r2 -"], ">r1>x<r2"),
        ] {
            assert_eq!(tier(&[("x", 20)], &links, &[], true), [""; 0]);
            assert_eq!(tier(&[("x", 20)], &links, &[walk], true), [""; 0]);
        }
    }

    #[test]
    fn an_inverted_copy_of_a_stretch_elsewhere_is_no_inversion() {
        // of r2 after r3 and of r4 after r1, and of r2 in place of r4
        for (links, walk) in [
            (["r3 + r2 -", "r2 - r4 +"], ">r1>r2>r3<r2>r4>r5"),
            (["r1 + r4 -", "r4 - r2 +"], ">r1<r4>r2>r3>r4>r5"),
            (["r3 + r2 -", "r2 - r5 +"], ">r1>r2>r3<r2>r5"),
        ] {
            assert_eq!(tier(&[], &links, &[], true), [""; 0], "{walk}");
            assert_eq!(tier(&[], &links, &[walk], true), [""; 0], "{walk}");
        }
    }

    #[test]
    fn halves_of_two_haplotypes_make_no_inversion() {
        // one turns after r1 and ends in r2, the other starts in r2 and turns before r3
        let walks = [">r1<r2", "<r2>r3>r4>r5"];
        assert_eq!(tier(&[], &IN_R2, &walks, true), [""; 0]);
        assert_eq!(tier(&[], &IN_R2, &[">r1<r2>r3"], true), IN_R2);
        // read from its other end, a walk says the same
        assert_eq!(tier(&[], &IN_R2, &["<r3>r2<r1"], true), IN_R2);
        // which a graph with no walks can't tell
        assert_eq!(tier(&[], &IN_R2, &[], true), IN_R2);
    }

    #[test]
    fn an_inversion_inside_another_keeps_its_own_turns() {
        // r2 to r4 turned, and in that r3 turned back
        let links = ["r1 + r4 -", "r4 - r3 +", "r3 + r2 -", "r2 - r5 +"];
        let rows = ["r1 + r4 -", "r2 - r5 +", "r3 + r2 -", "r4 - r3 +"];
        assert_eq!(tier(&[], &links, &[">r1<r4>r3<r2>r5"], true), rows);
        assert_eq!(tier(&[], &links, &[], true), rows);
        // with the outer one half there, the inner stays alone. r1 has merged with r2
        let half = [">r1<r4>r3<r2"];
        assert_eq!(tier(&[], &links, &half, true), ["r3 + r1 -", "r4 - r3 +"]);
    }

    #[test]
    fn an_inversion_whose_ends_a_walk_reads_both_ways_needs_the_walk() {
        // r2 to r4 turned, with r1 and r5 read again each way, as a repeat at its ends is
        let links = ["r1 + r5 -", "r1 - r5 +"];
        let walk = ">r1<r5<r4<r3<r2<r1>r5";
        assert_eq!(tier(&[], &links, &[walk], true), ["r1 + r5 -", "r1 - r5 +"]);
        assert_eq!(tier(&[], &links, &[], true), [""; 0]);
    }

    #[test]
    fn of_turns_with_both_feet_near_each_other_one_stays() {
        // two haplotypes with other bases at the same turn
        let own = ["r1 + x +", "x + r2 -", "r1 + y +", "y + r2 -", "r2 - r3 +"];
        let alleles = [("x", 20), ("y", 30)];
        assert_eq!(tier(&alleles, &own, &[], true), IN_R2);
        let walks = [">r1>x<r2>r3", ">r1>y<r2>r3"];
        assert_eq!(tier(&alleles, &own, &walks, true), IN_R2);
    }

    // The turns of inversions of 100 bp or more that a haplotype has, by its walks, on
    // reference segments of these lengths. A segment past those is an allele, all of it a gap
    fn turns(lengths: &[u64], walks: &str) -> Vec<(Side, i64, i64)> {
        let mut start = 0;
        let mut text = String::new();
        for (i, bp) in lengths.iter().enumerate() {
            text += &format!(
                "S\t{}\t*\tLN:i:{bp}\tSN:Z:chr\tSO:i:{start}\tSR:i:0\n",
                i + 1
            );
            start += bp;
        }
        let gap = lengths.len() + 1;
        text += &format!("S\t{gap}\t*\tLN:i:50\tSN:Z:gap\tSO:i:0\tSR:i:1\n");
        for (i, walk) in walks.split(' ').enumerate() {
            text += &format!("W\th\t1\tc{i}\t0\t1\t{walk}\n");
        }
        let graph = Graph::read(text.as_bytes()).unwrap();
        let (graph, placed) = crate::place_graph("test", graph, None).unwrap();
        let gaps = HashSet::from([gap as u32 - 1]);
        let whole = of_walks(&graph, &placed, &gaps, &Gaps::new(), 100).unwrap();
        whole.into_iter().map(|t| (t.side, t.lo, t.hi)).collect()
    }

    #[test]
    fn what_lies_inside_an_inversion_leaves_it_its_turns() {
        let six = [100, 1000, 1000, 1000, 1000, 100];
        let whole = [(Side::Start, 100, 4100), (Side::End, 100, 4100)];
        for walk in [
            // 5 twice more beside it, once each way
            ">1<5>5<5<4<3<2>6",
            // 3 also read forward after 5
            ">1<5>3<4<3<2>6",
            // a gap
            ">1<5<4<7<3<2>6",
            // an assembly that breaks off, with the end of 4 read twice
            ">1<5<4 <4<3<2>6",
        ] {
            assert_eq!(turns(&six, walk), whole, "{walk}");
        }
        // 50 bp of 4 read forward, and 500 bp lost either side of it
        let whole = [(Side::Start, 100, 3150), (Side::End, 100, 3150)];
        assert_eq!(
            turns(&[100, 1000, 500, 50, 500, 1000, 100], ">1<6>4<2>7"),
            whole
        );
        // an inversion of 50 bp near its end
        let whole = [(Side::Start, 100, 1170), (Side::End, 100, 1170)];
        assert_eq!(turns(&[100, 1000, 50, 20, 100], ">1<4>3<2>5"), whole);
    }

    #[test]
    fn an_inversion_beside_a_gap_it_leaves_out_is_none() {
        // 1200 to 2200 turned, and 100 to 1200 left out before it, which is a gap or is known
        let turn = |side, lo| Turn {
            sequence: 0,
            side,
            lo,
            hi: 2200,
        };
        let turns = [turn(Side::End, 100), turn(Side::Start, 1200)].into();
        let with = |run| in_order(&turns, &Gaps::from([(0, vec![run])]), 100);
        assert!(with((100, 1100)).is_empty());
        assert_eq!(with((100, 500)), turns);
        assert_eq!(with((1300, 2200)), turns);
    }

    #[test]
    fn a_walk_that_turns_makes_no_inversion_by_its_places_alone() {
        // two inverted copies 50 bp long, 1000 bp apart, that change places
        assert_eq!(turns(&[100, 50, 1000, 50, 100], ">1<4>3<2>5"), []);
        // a gap where it turns
        assert_eq!(turns(&[100, 1000, 100], ">1>4<2>3"), []);
        // inverted copies of 5 after 1 and of 1 after 5, and what lies between read forward
        assert_eq!(turns(&[500, 1000, 1000, 1000, 500], ">1<5>2>3>4<1>5"), []);
    }
}

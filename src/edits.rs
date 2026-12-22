// Two edits of a graph before `fold`, each behind an option of its own, so a
// tier is fold(edited graph) and the fold itself stays bandage-core's:
//
// - `--add`: large changes haplotypes carry that the graph has no link for. The
//   reference segment holding each end is cut there and the links are added: a
//   skip is one, `a + b +`; an inversion is two, `a + c -` and `b - d +`, with
//   a ending at its start, b starting there, c ending at its end and d
//   starting there. A piece past a cut is named `<segment>.<its start>`
// - `--drop-n-skips`: links that jump reference at least half N, an assembly gap
//   and no deletion

use std::collections::{BTreeSet, HashMap, HashSet};

use crate::gfa::{Graph, Link, parse_u64, text};
use crate::place::{Node, Placed};

pub struct Change {
    line: usize,
    sequence: Vec<u8>,
    start: u64,
    end: u64,
    inversion: bool,
}

// `sequence start end skip|inversion`, tab-separated, then anything: who carries
// it and what says so. `#` starts a comment line
pub fn parse(list: &str) -> Result<Vec<Change>, String> {
    let mut changes = Vec::new();
    for (at, row) in list.lines().enumerate() {
        let line = at + 1;
        if row.is_empty() || row.starts_with('#') {
            continue;
        }
        let refuse = |why: String| format!("line {line}: {why}");
        let columns: Vec<&str> = row.split('\t').collect();
        let [sequence, start, end, kind, ..] = columns[..] else {
            return Err(refuse("fewer than four columns".into()));
        };
        let start = parse_u64(start.as_bytes(), "start").map_err(refuse)?;
        let end = parse_u64(end.as_bytes(), "end").map_err(refuse)?;
        if start >= end {
            return Err(refuse(format!("starts at {start}, not before {end}")));
        }
        let inversion = match kind {
            "inversion" => true,
            "skip" => false,
            _ => return Err(refuse(format!("{kind} is not skip or inversion"))),
        };
        changes.push(Change {
            line,
            sequence: sequence.into(),
            start,
            end,
            inversion,
        });
    }
    Ok(changes)
}

// The reference's segments by where they start on each sequence
fn reference(placed: &Placed) -> HashMap<u32, Vec<(u64, u64, u32)>> {
    let mut by_sequence: HashMap<u32, Vec<(u64, u64, u32)>> = HashMap::new();
    for (i, node) in placed.nodes.iter().enumerate() {
        if let Some(node) = node.as_ref().filter(|node| node.rank == 0) {
            by_sequence
                .entry(node.sequence)
                .or_default()
                .push((node.start, node.end, i as u32));
        }
    }
    for segments in by_sequence.values_mut() {
        segments.sort_unstable();
    }
    by_sequence
}

pub fn add(
    graph: &mut Graph,
    placed: &mut Placed,
    changes: &[Change],
    below: u64,
) -> Result<(), String> {
    let by_sequence = reference(placed);
    let mut cuts: HashMap<u32, BTreeSet<u64>> = HashMap::new();
    for change in changes {
        let refuse = |why: String| format!("line {}: {why}", change.line);
        let name = text(&change.sequence);
        if change.end - change.start < below {
            return Err(refuse(format!(
                "{} bp folds under {below}, so it would not be in the tier",
                change.end - change.start
            )));
        }
        let segments = placed
            .sequences
            .iter()
            .position(|sequence| *sequence == change.sequence)
            .and_then(|sequence| by_sequence.get(&(sequence as u32)))
            .ok_or_else(|| refuse(format!("the reference has no sequence {name}")))?;
        for at in [change.start, change.end] {
            let after = segments.partition_point(|&(start, _, _)| start < at);
            let holds = after.checked_sub(1).map(|i| segments[i]);
            match holds {
                Some((_, end, node)) if at < end => {
                    cuts.entry(node).or_default().insert(at);
                }
                Some((_, end, _))
                    if at == end && segments.get(after).is_some_and(|s| s.0 == at) => {}
                _ => {
                    return Err(refuse(format!(
                        "no two reference segments meet at {name}:{at} and none holds it"
                    )));
                }
            }
        }
    }
    cut(graph, placed, &cuts)?;
    let by_sequence = reference(placed);
    let mut held: HashSet<_> = graph.links.iter().map(Link::key).collect();
    for change in changes {
        let sequence = placed
            .sequences
            .iter()
            .position(|sequence| *sequence == change.sequence)
            .expect("the sequence was found above");
        let segments = &by_sequence[&(sequence as u32)];
        // the segment that ends at a position and the one that starts there
        let beside = |at: u64| {
            let after = segments.partition_point(|&(start, _, _)| start < at);
            (segments[after - 1].2, segments[after].2)
        };
        let ((a, b), (c, d)) = (beside(change.start), beside(change.end));
        let links = if change.inversion {
            vec![(a, false, c, true), (b, true, d, false)]
        } else {
            vec![(a, false, d, false)]
        };
        for (source, source_reversed, target, target_reversed) in links {
            let link = Link {
                source,
                source_reversed,
                target,
                target_reversed,
            };
            if !held.insert(link.key()) {
                return Err(format!("line {}: the graph holds it already", change.line));
            }
            graph.links.push(link);
        }
    }
    Ok(())
}

// Each segment in pieces at its cuts: the first keeps its id and what links to
// its start, the last takes what links to its end
fn cut(
    graph: &mut Graph,
    placed: &mut Placed,
    cuts: &HashMap<u32, BTreeSet<u64>>,
) -> Result<(), String> {
    let mut last_piece: HashMap<u32, u32> = HashMap::new();
    let mut joins = Vec::new();
    let mut nodes: Vec<_> = cuts.keys().copied().collect();
    nodes.sort_unstable();
    for node in nodes {
        let whole = placed.nodes[node as usize]
            .as_ref()
            .expect("a placed segment");
        let (sequence, start, end, rank) = (whole.sequence, whole.start, whole.end, whole.rank);
        let name = graph.node_ids[node as usize].clone();
        let mut bounds: Vec<u64> = cuts[&node].iter().copied().collect();
        bounds.push(end);
        placed.nodes[node as usize]
            .as_mut()
            .expect("a placed segment")
            .end = bounds[0];
        graph.lengths[node as usize] = Some(bounds[0] - start);
        let mut before = node;
        for piece in bounds.windows(2) {
            let id = [&name[..], b".", piece[0].to_string().as_bytes()].concat();
            if graph.node_ids.get(&id).is_some() {
                return Err(format!(
                    "segment {} exists, the name a cut of {} needs",
                    text(&id),
                    text(&name)
                ));
            }
            let index = graph.add_segment(&id, piece[1] - piece[0]);
            placed.nodes.push(Some(Node {
                sequence,
                start: piece[0],
                end: piece[1],
                rank,
                carriers: None,
            }));
            placed.flipped.push(false);
            joins.push((before, index));
            before = index;
        }
        last_piece.insert(node, before);
    }
    // `a +` leaves a's end, and `a -` as a target enters by it
    for link in &mut graph.links {
        if !link.source_reversed
            && let Some(&last) = last_piece.get(&link.source)
        {
            link.source = last;
        }
        if link.target_reversed
            && let Some(&last) = last_piece.get(&link.target)
        {
            link.target = last;
        }
    }
    graph
        .links
        .extend(joins.into_iter().map(|(source, target)| Link {
            source,
            source_reversed: false,
            target,
            target_reversed: false,
        }));
    Ok(())
}

// A tier's reference segment shorter than a px at the handover with a listed
// change at one end: the change ends that near another, so it is most likely
// the same one, drawn twice. A listed end on one the graph's own changes
// share is no such case, however short its segments are
pub fn crowded(
    tier: &Graph,
    placed: &Placed,
    changes: &[Change],
    below: u64,
) -> Result<(), String> {
    let least = below / 10;
    let sequence = |node: &Node| &placed.sequences[node.sequence as usize];
    let on_reference = |i: u32, reversed: bool, leaving: bool| {
        let node = placed.nodes[i as usize].as_ref()?;
        let at = if reversed == leaving {
            node.start
        } else {
            node.end
        };
        (node.rank == 0).then(|| (sequence(node), at))
    };
    let listed: HashSet<(&Vec<u8>, u64, u64)> = changes
        .iter()
        .map(|change| (&change.sequence, change.start, change.end))
        .collect();
    let mut shared = HashSet::new();
    for link in &tier.links {
        let from = on_reference(link.source, link.source_reversed, true);
        let to = on_reference(link.target, link.target_reversed, false);
        let ours = match (from, to) {
            (Some((a, x)), Some((b, y))) => {
                a == b && (x == y || listed.contains(&(a, x.min(y), x.max(y))))
            }
            _ => false,
        };
        if !ours {
            shared.extend(from.into_iter().chain(to));
        }
    }
    for (i, node) in placed.nodes.iter().enumerate() {
        let Some(node) = node
            .as_ref()
            .filter(|n| n.rank == 0 && n.end - n.start < least)
        else {
            continue;
        };
        let name = sequence(node);
        for change in changes.iter().filter(|c| c.sequence == *name) {
            for (at, other) in [(node.start, node.end), (node.end, node.start)] {
                if (at == change.start || at == change.end) && !shared.contains(&(name, at)) {
                    return Err(format!(
                        "line {}: {}:{at} is {} bp from {other}, where another change of the tier \
                         ends (segment {}); list it there, or leave it out",
                        change.line,
                        text(name),
                        node.end - node.start,
                        text(&tier.node_ids[i]),
                    ));
                }
            }
        }
    }
    Ok(())
}

// Takes out the links between two reference segments, read one way, that jump
// at least half N. Returns how many
pub fn drop_n_skips(graph: &mut Graph, placed: &Placed) -> Result<usize, String> {
    let bases = graph.n_bases.take().expect("read with its N bases counted");
    let mut skips: Vec<bool> = Vec::with_capacity(graph.links.len());
    let by_sequence = reference(placed);
    // the N before each reference segment, along its sequence
    let mut n_before: HashMap<u32, Vec<u64>> = HashMap::new();
    for (&sequence, segments) in &by_sequence {
        let mut sums = vec![0];
        for &(_, _, node) in segments {
            let n = bases.get(node as usize).copied().flatten().ok_or_else(|| {
                format!(
                    "--drop-n-skips counts N in the segments' sequence, and segment {} states none",
                    text(&graph.node_ids[node as usize])
                )
            })?;
            sums.push(sums[sums.len() - 1] + n);
        }
        n_before.insert(sequence, sums);
    }
    for link in &graph.links {
        let ends = (
            placed.nodes[link.source as usize].as_ref(),
            placed.nodes[link.target as usize].as_ref(),
        );
        let gap = match ends {
            (Some(a), Some(b))
                if a.rank == 0
                    && b.rank == 0
                    && a.sequence == b.sequence
                    && link.source_reversed == link.target_reversed =>
            {
                let (left, right) = if link.source_reversed { (b, a) } else { (a, b) };
                let segments = &by_sequence[&a.sequence];
                let sums = &n_before[&a.sequence];
                let index = |at: u64| segments.partition_point(|&(start, _, _)| start < at);
                right.start > left.end && {
                    let n = sums[index(right.start)] - sums[index(left.end)];
                    2 * n >= right.start - left.end
                }
            }
            _ => false,
        };
        skips.push(gap);
    }
    let dropped = skips.iter().filter(|&&gap| gap).count();
    let mut gaps = skips.into_iter();
    graph.links.retain(|_| !gaps.next().expect("one per link"));
    Ok(dropped)
}

#[cfg(test)]
mod tests {
    use super::*;

    const N: &str = "NNNNNNNNNN";
    const A: &str = "ACGTACGTAC";

    fn gfa(lines: &[&str]) -> String {
        lines.iter().map(|l| l.replace(' ', "\t") + "\n").collect()
    }

    // chr is r1 [0,100) r2 [100,300) r3 [300,400), joined end to end
    fn chr() -> String {
        gfa(&[
            "S r1 * LN:i:100 SN:Z:chr SO:i:0 SR:i:0",
            "S r2 * LN:i:200 SN:Z:chr SO:i:100 SR:i:0",
            "S r3 * LN:i:100 SN:Z:chr SO:i:300 SR:i:0",
            "L r1 + r2 + 0M",
            "L r2 + r3 + 0M",
        ])
    }

    // the links and segments of fold(text + list), one a line, in byte order,
    // or why it was refused
    fn tier(text: &str, list: &str, below: u64) -> Result<Vec<String>, String> {
        let graph = Graph::read(text.as_bytes()).unwrap();
        let (mut graph, mut placed) = crate::place_graph("test", graph, None).unwrap();
        let changes = parse(&list.replace(' ', "\t"))?;
        add(&mut graph, &mut placed, &changes, below)?;
        let (tier, placed) = crate::folded_tier(&graph, &placed, below as i64)?;
        crowded(&tier, &placed, &changes, below)?;
        Ok(rows(&tier, &placed))
    }

    fn rows(graph: &Graph, placed: &Placed) -> Vec<String> {
        let name = |i: u32| text(&graph.node_ids[i as usize]);
        let strand = |reversed| if reversed { '-' } else { '+' };
        let segments = placed.nodes.iter().enumerate().map(|(i, node)| {
            let node = node.as_ref().unwrap();
            format!("{} {}-{}", name(i as u32), node.start, node.end)
        });
        let links = graph.links.iter().map(|l| {
            let (from, to) = (strand(l.source_reversed), strand(l.target_reversed));
            format!("{}{from} {}{to}", name(l.source), name(l.target))
        });
        let mut rows: Vec<String> = segments.chain(links).collect();
        rows.sort();
        rows
    }

    #[test]
    fn a_skip_cuts_the_segments_holding_its_ends_and_links_them() {
        assert_eq!(
            tier(&chr(), "chr 150 350 skip who says", 50).unwrap(),
            [
                "r1 0-150",
                "r1+ r2.150+",
                "r1+ r3.350+",
                "r2.150 150-350",
                "r2.150+ r3.350+",
                "r3.350 350-400"
            ]
        );
    }

    #[test]
    fn an_inversion_is_a_link_into_its_far_end_and_one_out_of_its_near_end() {
        assert_eq!(
            tier(&chr(), "chr 150 350 inversion", 50).unwrap(),
            [
                "r1 0-150",
                "r1+ r2.150+",
                "r1+ r2.150-",
                "r2.150 150-350",
                "r2.150+ r3.350+",
                "r2.150- r3.350+",
                "r3.350 350-400"
            ]
        );
    }

    #[test]
    fn an_end_where_two_segments_meet_cuts_neither() {
        assert_eq!(
            tier(&chr(), "chr 100 300 skip", 50).unwrap(),
            [
                "r1 0-100",
                "r1+ r2+",
                "r1+ r3+",
                "r2 100-300",
                "r2+ r3+",
                "r3 300-400"
            ]
        );
    }

    #[test]
    fn two_cuts_of_one_segment_and_nested_changes_keep_every_link() {
        let rows = tier(
            &chr(),
            "# a comment\n\nchr 120 280 skip\nchr 160 240 inversion",
            50,
        )
        .unwrap();
        for link in [
            "r1+ r2.120+",
            "r1+ r2.280+",
            "r2.120+ r2.160+",
            "r2.120+ r2.160-",
            "r2.160- r2.240+",
            "r2.160+ r2.240+",
            "r2.240+ r2.280+",
        ] {
            assert!(rows.contains(&link.to_string()), "{link} in {rows:?}");
        }
        assert!(rows.contains(&"r2.280 280-400".to_string()), "{rows:?}");
    }

    #[test]
    fn links_at_a_cut_segments_ends_stay_there() {
        let mut text = chr();
        text += &gfa(&[
            "S a * LN:i:90 SN:Z:alt SO:i:0 SR:i:1",
            "L r2 + a + 0M",
            "L a + r2 - 0M",
        ]);
        let rows = tier(&text, "chr 40 200 skip", 50).unwrap();
        assert!(rows.contains(&"r2.200+ a+".to_string()), "{rows:?}");
        assert!(rows.contains(&"a+ r2.200-".to_string()), "{rows:?}");
    }

    #[test]
    fn a_line_the_graph_cannot_take_is_refused_by_number() {
        for (list, why) in [
            (
                "chr 150 350 skip\nchr 0 200 skip",
                "line 2: no two reference segments meet at chr:0 and none holds it",
            ),
            (
                "chr 150 400 skip",
                "line 1: no two reference segments meet at chr:400 and none holds it",
            ),
            (
                "chr 150 900 skip",
                "line 1: no two reference segments meet at chr:900 and none holds it",
            ),
            (
                "chr2 150 350 skip",
                "line 1: the reference has no sequence chr2",
            ),
            ("chr 350 150 skip", "line 1: starts at 350, not before 150"),
            (
                "chr 150 190 skip",
                "line 1: 40 bp folds under 50, so it would not be in the tier",
            ),
            (
                "chr 150 350 deletion",
                "line 1: deletion is not skip or inversion",
            ),
            ("chr 150 350", "line 1: fewer than four columns"),
            (
                "chr 1e2 350 skip",
                "line 1: start: 1e2 is not a non-negative integer",
            ),
            (
                "chr 150 350 skip\nchr 150 350 skip",
                "line 2: the graph holds it already",
            ),
        ] {
            assert_eq!(tier(&chr(), list, 50).unwrap_err(), why, "{list}");
        }
        let held = chr() + &gfa(&["L r1 + r3 + 0M"]);
        assert_eq!(
            tier(&held, "chr 100 300 skip", 50).unwrap_err(),
            "line 1: the graph holds it already"
        );
        let named = chr() + &gfa(&["S r2.150 * LN:i:9 SN:Z:alt SO:i:0 SR:i:1"]);
        assert_eq!(
            tier(&named, "chr 150 350 skip", 50).unwrap_err(),
            "segment r2.150 exists, the name a cut of r2 needs"
        );
    }

    #[test]
    fn a_change_ending_beside_one_the_graph_holds_is_refused() {
        let held = chr() + &gfa(&["L r1 + r3 + 0M"]);
        assert_eq!(
            tier(&held, "chr 103 380 skip", 50).unwrap_err(),
            "line 1: chr:103 is 3 bp from 100, where another change of the tier ends (segment r2); \
             list it there, or leave it out"
        );
        assert!(tier(&held, "chr 106 380 skip", 50).is_ok());
        // the graph's own changes meet at 100 and at 103, so one listed there adds no third
        let close = held.replace(
            "S\tr2\t*\tLN:i:200\tSN:Z:chr\tSO:i:100\tSR:i:0\n",
            &gfa(&[
                "S r2 * LN:i:3 SN:Z:chr SO:i:100 SR:i:0",
                "S r2b * LN:i:197 SN:Z:chr SO:i:103 SR:i:0",
                "S a * LN:i:90 SN:Z:alt SO:i:0 SR:i:1",
                "L r2 + r2b + 0M",
                "L r2 + a + 0M",
                "L a + r2b - 0M",
            ]),
        );
        let close = close.replace("L\tr2\t+\tr3\t+", "L\tr2b\t+\tr3\t+");
        let rows = tier(&close, "chr 103 380 skip", 50).unwrap();
        assert!(rows.contains(&"r2+ r3.380+".to_string()), "{rows:?}");
    }

    // r1 to r5, 10 bp each, r2 and r3 as given, with a link from r1 to r4
    fn jumping(second: &str, third: &str, link: &str) -> Result<usize, String> {
        let text = gfa(&[
            &format!("S r1 {A} SN:Z:chr SO:i:0 SR:i:0"),
            &format!("S r2 {second} LN:i:10 SN:Z:chr SO:i:10 SR:i:0"),
            &format!("S r3 {third} SN:Z:chr SO:i:20 SR:i:0"),
            &format!("S r4 {A} SN:Z:chr SO:i:30 SR:i:0"),
            "L r1 + r2 + 0M",
            "L r2 + r3 + 0M",
            "L r3 + r4 + 0M",
            link,
        ]);
        let graph = Graph::read_counting_n(text.as_bytes()).unwrap();
        let (mut graph, placed) = crate::place_graph("test", graph, None).unwrap();
        let before = graph.links.len();
        let dropped = drop_n_skips(&mut graph, &placed)?;
        assert_eq!(graph.links.len(), before - dropped);
        Ok(dropped)
    }

    #[test]
    fn a_link_over_reference_at_least_half_n_goes_and_no_other_does() {
        assert_eq!(jumping(N, A, "L r1 + r4 + 0M"), Ok(1));
        assert_eq!(jumping(A, N, "L r4 - r1 - 0M"), Ok(1));
        assert_eq!(jumping("nnnnnnnnnA", A, "L r1 + r4 + 0M"), Ok(0));
        // an inversion's link turns, and a repeat's goes back
        assert_eq!(jumping(N, N, "L r1 + r3 - 0M"), Ok(0));
        assert_eq!(jumping(N, N, "L r3 + r2 + 0M"), Ok(0));
        assert_eq!(
            jumping("*", N, "L r1 + r4 + 0M").unwrap_err(),
            "--drop-n-skips counts N in the segments' sequence, and segment r2 states none"
        );
    }
}

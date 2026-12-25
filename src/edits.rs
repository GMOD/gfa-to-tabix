// Two edits of a graph before `fold`, each behind an option of its own, so a
// tier is fold(edited graph) and the fold itself stays bandage-core's:
//
// - `--add`: large changes haplotypes carry that the graph has no link for. The
//   reference segment holding each end is cut there and the links are added: a
//   skip is one, `a + b +`; an inversion is two, `a + c -` and `b - d +`, with
//   a ending at its start, b starting there, c ending at its end and d
//   starting there. A piece past a cut is named `<segment>.<its start>`
// - `--drop-n-skips`: what is a gap in an assembly and no change: links that jump
//   reference at least half N, those at a run of N, and segments that hold one

use std::collections::{BTreeSet, HashMap, HashSet};

use crate::gaps::{LEAST_N, join_overlaps, n_within};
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

// The links and segments a tier has of its graph where no assembly has a gap: the links
// it keeps, and the segments it leaves out. A gap is a run of LEAST_N N or more along one
// sequence, in however many segments. What is left out:
//
// - a segment off the reference that holds some of one, with its links. Its haplotype has
//   no known sequence there, so what it replaces is not known either
// - a link between two reference segments, read one way, that jumps reference at least half
//   of it gaps. The reference has no sequence there, so it is no deletion
// - a link at a reference base in a gap, but for the reference's own. A path that has the N
//   too says nothing of the reference past it
//
// An error names a reference segment that states no bases
pub fn without_gaps(graph: &Graph, placed: &Placed) -> Result<(Vec<Link>, HashSet<u32>), String> {
    let runs = graph.n_runs.as_ref().expect("read with its runs of N");
    let place = |node: u32| placed.nodes[node as usize].as_ref();
    let on_reference = |node: u32| place(node).filter(|place| place.rank == 0);
    if let Some(&node) = runs
        .unstated
        .iter()
        .filter(|&&n| on_reference(n).is_some())
        .min()
    {
        return Err(format!(
            "segment {} states no sequence to find N in",
            text(&graph.node_ids[node as usize])
        ));
    }
    let mut gaps: HashMap<u32, Vec<(i64, i64)>> = HashMap::new();
    for (&node, runs) in &runs.of {
        if let Some(at) = place(node) {
            let turned = placed.flipped[node as usize];
            let along = runs.iter().map(|&(from, to)| match turned {
                false => (at.start as i64 + from, at.start as i64 + to),
                true => (at.end as i64 - to, at.end as i64 - from),
            });
            gaps.entry(at.sequence).or_default().extend(along);
        }
    }
    for runs in gaps.values_mut() {
        runs.sort_unstable();
        join_overlaps(runs);
        runs.retain(|run| run.1 - run.0 >= LEAST_N);
    }
    let in_gaps = |sequence: u32, from: u64, to: u64| {
        gaps.get(&sequence)
            .map_or(0, |runs| n_within(runs, from as i64, to as i64))
    };
    let holds_gap = |at: &&Node| at.rank != 0 && in_gaps(at.sequence, at.start, at.end) > 0;
    let left_out: HashSet<u32> = runs
        .of
        .keys()
        .copied()
        .filter(|&node| place(node).filter(holds_gap).is_some())
        .collect();
    // the reference base at the end a link leaves or comes to
    let ends_in_gap = |node: u32, at_end: bool| {
        on_reference(node).is_some_and(|at| {
            let base = if at_end { at.end.max(1) - 1 } else { at.start };
            in_gaps(at.sequence, base, base + 1) > 0
        })
    };
    let kept = |link: &&Link| {
        if left_out.contains(&link.source) || left_out.contains(&link.target) {
            return false;
        }
        let along = match (on_reference(link.source), on_reference(link.target)) {
            (Some(a), Some(b))
                if a.sequence == b.sequence && link.source_reversed == link.target_reversed =>
            {
                let (left, right) = if link.source_reversed { (b, a) } else { (a, b) };
                Some((a.sequence, left.end, right.start))
            }
            _ => None,
        };
        match along {
            Some((_, from, to)) if from == to => true,
            Some((sequence, from, to))
                if from < to && 2 * in_gaps(sequence, from, to) >= (to - from) as i64 =>
            {
                false
            }
            _ => {
                !ends_in_gap(link.source, !link.source_reversed)
                    && !ends_in_gap(link.target, link.target_reversed)
            }
        }
    };
    let links = graph.links.iter().filter(kept).copied().collect();
    Ok((links, left_out))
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
        let kept = crate::fold::Kept {
            links: &graph.links,
            left_out: &HashSet::new(),
        };
        let (tier, placed) = crate::folded_tier(&graph, kept, &placed, below as i64)?;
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

    // the links and segments left out of a graph
    fn left_out(text: &str) -> Result<Vec<String>, String> {
        let graph = Graph::read_with_n(text.as_bytes()).unwrap();
        let (graph, placed) = crate::place_graph("test", graph, None).unwrap();
        let (kept, segments) = without_gaps(&graph, &placed)?;
        let kept: HashSet<_> = kept.iter().map(Link::key).collect();
        let name = |node: u32| String::from_utf8_lossy(&graph.node_ids[node as usize]).into_owned();
        let links = graph
            .links
            .iter()
            .filter(|link| !kept.contains(&link.key()));
        let links = links.map(|link| format!("{} {}", name(link.source), name(link.target)));
        let mut out: Vec<String> = links.chain(segments.into_iter().map(name)).collect();
        out.sort();
        Ok(out)
    }

    // r1 to r4, 10 bp each, r2 and r3 as given, with one link more: whether it goes, and
    // nothing else does
    fn jumping(second: &str, third: &str, link: &str) -> Result<bool, String> {
        let out = left_out(&gfa(&[
            &format!("S r1 {A} SN:Z:chr SO:i:0 SR:i:0"),
            &format!("S r2 {second} LN:i:10 SN:Z:chr SO:i:10 SR:i:0"),
            &format!("S r3 {third} SN:Z:chr SO:i:20 SR:i:0"),
            &format!("S r4 {A} SN:Z:chr SO:i:30 SR:i:0"),
            "L r1 + r2 + 0M",
            "L r2 + r3 + 0M",
            "L r3 + r4 + 0M",
            link,
        ]))?;
        assert!(out.len() < 2, "{out:?}");
        Ok(!out.is_empty())
    }

    #[test]
    fn a_link_over_reference_at_least_half_n_goes_and_no_other_does() {
        assert_eq!(jumping(N, A, "L r1 + r4 + 0M"), Ok(true));
        assert_eq!(jumping(A, N, "L r4 - r1 - 0M"), Ok(true));
        assert_eq!(jumping("nnnnnnnnnA", A, "L r1 + r4 + 0M"), Ok(false));
        // an inversion's link turns, and a repeat's goes back
        assert_eq!(jumping(N, "NNNNNNNNNA", "L r1 + r3 - 0M"), Ok(false));
        assert_eq!(
            jumping("ANNNNNNNNN", "NNNNNNNNNA", "L r3 + r2 + 0M"),
            Ok(false)
        );
        assert_eq!(
            jumping("*", N, "L r1 + r4 + 0M").unwrap_err(),
            "segment r2 states no sequence to find N in"
        );
    }

    #[test]
    fn a_link_at_a_reference_base_in_a_gap_goes_but_for_the_references_own() {
        // a path that has the N of r2 jumps on from it to r4, or comes to it from r4 read
        // backwards
        assert_eq!(jumping(N, A, "L r2 + r4 + 0M"), Ok(true));
        assert_eq!(jumping(N, A, "L r4 - r2 - 0M"), Ok(true));
        assert_eq!(jumping(N, A, "L r2 + r4 - 0M"), Ok(true));
        // the run's end alone is in r2, and its start in r3
        assert_eq!(
            jumping("ACGTNNNNNN", "NNNNACGTAC", "L r2 + r4 + 0M"),
            Ok(true)
        );
        // the side with bases, and a run under 10
        assert_eq!(jumping(N, "NNNNNNNNNA", "L r3 + r1 + 0M"), Ok(false));
        assert_eq!(jumping("ANNNNNNNNN", A, "L r2 + r4 + 0M"), Ok(false));
        // the reference's own, stated the other way round
        assert_eq!(jumping(N, N, "L r3 - r2 - 0M"), Ok(false));
    }

    // r1 to r3, 10 bp each, with x and what follows it, off the reference, in place of r2
    fn hanging(lines: &[&str]) -> Vec<String> {
        let reference = [
            &format!("S r1 {A} SN:Z:chr SO:i:0 SR:i:0"),
            &format!("S r2 {A} SN:Z:chr SO:i:10 SR:i:0"),
            "S r3 NNNNNNNNNA SN:Z:chr SO:i:20 SR:i:0",
            "L r1 + r2 + 0M",
            "L r2 + r3 + 0M",
            "L r1 + x + 0M",
        ];
        left_out(&gfa(&[&reference[..], lines].concat())).unwrap()
    }

    #[test]
    fn a_segment_off_the_reference_that_holds_a_gap_goes_with_its_links() {
        let alone = |bases: &str| {
            let x = format!("S x {bases} LN:i:90 SN:Z:h SO:i:0 SR:i:1");
            hanging(&[&x, "L x + r3 + 0M"])
        };
        assert_eq!(alone(&format!("{A}{N}{A}")), ["r1 x", "x", "x r3"]);
        assert_eq!(alone("nnnnnnnnnn"), ["r1 x", "x", "x r3"]);
        // ten N in two runs, and a segment that states no bases
        assert_eq!(alone("NNNNNANNNNN"), [""; 0]);
        assert_eq!(alone("*"), [""; 0]);
        // a run of 12 in two segments, and two runs of 6 in two that do not abut
        let two = |start: u64| {
            let y = format!("S y NNNNNNACGT SN:Z:h SO:i:{start} SR:i:1");
            let x = "S x ACGTNNNNNN SN:Z:h SO:i:0 SR:i:1";
            hanging(&[x, &y, "L x + y + 0M", "L y + r3 + 0M"])
        };
        assert_eq!(two(10), ["r1 x", "x", "x y", "y", "y r3"]);
        assert_eq!(two(11), [""; 0]);
    }

    #[test]
    fn a_segment_its_path_reads_reversed_has_its_run_where_the_path_has_it() {
        // h reads x backwards, so the run it ends on goes on in y
        let text = gfa(&[
            &format!("S r1 {A} SN:Z:r#0#chr SO:i:0 SR:i:0"),
            &format!("S r2 {A} SN:Z:r#0#chr SO:i:10 SR:i:0"),
            "S x NNNNNNACGT SN:Z:s#1#h SO:i:10 SR:i:1",
            "S y NNNNACGTAC SN:Z:s#1#h SO:i:20 SR:i:1",
            "L r1 + r2 + 0M",
            "L r1 + x - 0M",
            "L x - y + 0M",
            "L y + r2 + 0M",
            "W s 1 h 0 40 >r1<x>y>r2",
        ]);
        assert_eq!(left_out(&text).unwrap(), ["r1 x", "x", "x y", "y", "y r2"]);
    }
}

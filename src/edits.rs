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

use crate::fold::{Gaps, Side};
use crate::fold_turns::Turn;
use crate::gaps::{LEAST_N, join_overlaps, n_within};
use crate::gfa::{Graph, Link, LinkKey, Path, Step, parse_u64, text};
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

// The turns of the inversions a list adds, each a link of its own
pub fn turns(changes: &[Change], placed: &Placed) -> Vec<Turn> {
    let inversions = changes.iter().filter(|change| change.inversion);
    let turns = inversions.flat_map(|change| {
        let mut sequences = placed.sequences.iter();
        let sequence = sequences.position(|name| *name == change.sequence);
        [Side::End, Side::Start].map(|side| Turn {
            sequence: sequence.expect("add found it") as u32,
            side,
            lo: change.start as i64,
            hi: change.end as i64,
        })
    });
    turns.collect()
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

pub struct WithoutGaps {
    pub links: Vec<Link>,
    pub left_out: HashSet<u32>,
    pub gaps: Gaps,
    // by their place among the links kept
    pub beside_gaps: HashSet<usize>,
}

// What a tier is folded from where no assembly has a gap: the links it keeps, the segments
// it leaves out, the gaps, which the fold counts as no reference, and the links beside one
// (beside_gaps). A gap is a run of LEAST_N N or more along one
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
pub fn without_gaps(graph: &Graph, placed: &Placed) -> Result<WithoutGaps, String> {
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
    let mut gaps = Gaps::new();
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
    let beside_gaps = beside_gaps(graph, placed, &left_out)?;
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
    let links: Vec<Link> = graph.links.iter().filter(kept).copied().collect();
    let is_beside = |&(_, link): &(usize, &Link)| beside_gaps.contains(&link.key());
    let beside_gaps = links.iter().enumerate().filter(is_beside).map(|(i, _)| i);
    Ok(WithoutGaps {
        beside_gaps: beside_gaps.collect(),
        links,
        left_out,
        gaps,
    })
}

// The links that paths take only on a detour with a gap on it, where a detour is what a path
// has between two steps on the reference. Leaving the gap out parts the detour in two. Where
// another path goes round the gap's place, as through a repeat both have, the two are joined
// again into a way that no path takes without the gap.
//
// An error names a path that steps from one segment to another with no link between: paths
// cut down to some of their steps don't say which links they take
fn beside_gaps(
    graph: &Graph,
    placed: &Placed,
    gaps: &HashSet<u32>,
) -> Result<HashSet<LinkKey>, String> {
    let mut beside: HashMap<LinkKey, (usize, [Step; 2])> = HashMap::new();
    if gaps.is_empty() {
        return Ok(HashSet::new());
    }
    let on_reference = |step: &Step| {
        let place = placed.nodes[step.node() as usize].as_ref();
        place.is_some_and(|place| place.rank == 0)
    };
    // each detour, the steps on the reference it lies between with it, and whether it has a gap
    let detours = |path: &Path, each: &mut dyn FnMut(&[Step], bool)| {
        let mut from = 0;
        let mut gap = false;
        let last = path.steps.len().saturating_sub(1);
        for (i, step) in path.steps.iter().enumerate() {
            gap |= gaps.contains(&step.node());
            if on_reference(step) || i == last {
                each(&path.steps[from..=i], gap);
                (from, gap) = (i, false);
            }
        }
    };
    let link = |pair: &[Step]| {
        let link = Link {
            source: pair[0].node(),
            source_reversed: pair[0].reversed(),
            target: pair[1].node(),
            target_reversed: pair[1].reversed(),
        };
        link.key()
    };
    for (i, path) in graph.paths.iter().enumerate() {
        detours(path, &mut |steps, gap| {
            if gap {
                let pairs = steps.windows(2).map(|p| (link(p), (i, [p[0], p[1]])));
                beside.extend(pairs);
            }
        });
    }
    let mut unlinked: HashSet<LinkKey> = beside.keys().copied().collect();
    for link in &graph.links {
        unlinked.remove(&link.key());
    }
    if let Some((path, [a, b])) = unlinked.iter().map(|key| beside[key]).min_by_key(|u| u.0) {
        let name = |step: Step| text(&graph.node_ids[step.node() as usize]);
        return Err(format!(
            "path {} steps from segment {} to {}, and no link joins them. Paths that lack \
             some of their steps don't say what they have beside a gap",
            text(&graph.paths[path].name),
            name(a),
            name(b),
        ));
    }
    for path in &graph.paths {
        detours(path, &mut |steps, gap| {
            if !gap {
                for pair in steps.windows(2) {
                    beside.remove(&link(pair));
                }
            }
        });
    }
    Ok(beside.into_keys().collect())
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
            gaps: &Gaps::new(),
            beside_gaps: &HashSet::new(),
            turns: crate::fold::Turns::AsAlleles,
        };
        let (tier, placed) = crate::folded_tier(&graph, kept, &placed, below as i64)?;
        crowded(&tier, &placed, &changes, below)?;
        Ok(rows(&tier, &placed))
    }

    // the segments off the reference in a tier under `below` folded without its gaps, where
    // x and y are off it, r1 and r5 are 100 bp of reference and r2 to r4 lie between
    fn off_the_reference(middle: [&str; 3], lines: &[&str], below: u64) -> Vec<String> {
        tier_without_gaps(middle, lines, below)
            .into_iter()
            .filter(|row| row.starts_with(['x', 'y']) && !row.contains('+'))
            .collect()
    }

    fn tier_without_gaps(middle: [&str; 3], lines: &[&str], below: u64) -> Vec<String> {
        let mut text = Vec::new();
        let flank = A.repeat(10);
        let mut start = 0;
        for (i, bases) in [&flank, middle[0], middle[1], middle[2], &flank]
            .iter()
            .enumerate()
        {
            text.push(format!("S r{} {bases} SN:Z:chr SO:i:{start} SR:i:0", i + 1));
            start += bases.len();
        }
        text.extend((1..5).map(|i| format!("L r{i} + r{} + 0M", i + 1)));
        text.extend(lines.iter().map(|line| line.to_string()));
        let text = gfa(&text.iter().map(String::as_str).collect::<Vec<_>>());
        let graph = Graph::read_with_n(text.as_bytes()).unwrap();
        let (graph, placed) = crate::place_graph("test", graph, None).unwrap();
        let kept = without_gaps(&graph, &placed).unwrap();
        let kept = crate::fold::Kept {
            links: &kept.links,
            left_out: &kept.left_out,
            gaps: &kept.gaps,
            beside_gaps: &kept.beside_gaps,
            turns: crate::fold::Turns::AsAlleles,
        };
        let (tier, placed) = crate::folded_tier(&graph, kept, &placed, below as i64).unwrap();
        rows(&tier, &placed)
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
        left_out_on(text, None)
    }

    fn left_out_on(text: &str, reference: Option<&str>) -> Result<Vec<String>, String> {
        let graph = Graph::read_with_n(text.as_bytes()).unwrap();
        let (graph, placed) = crate::place_graph("test", graph, reference).unwrap();
        let WithoutGaps {
            links, left_out, ..
        } = without_gaps(&graph, &placed)?;
        let kept: HashSet<_> = links.iter().map(Link::key).collect();
        let name = |node: u32| String::from_utf8_lossy(&graph.node_ids[node as usize]).into_owned();
        let links = graph
            .links
            .iter()
            .filter(|link| !kept.contains(&link.key()));
        let links = links.map(|link| format!("{} {}", name(link.source), name(link.target)));
        let mut out: Vec<String> = links.chain(left_out.into_iter().map(name)).collect();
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

    #[test]
    fn a_small_allele_across_a_gap_in_the_reference_is_no_deletion() {
        let (gap, known) = (N.repeat(30), A.repeat(10));
        let x = "S x ACGTACGT SN:Z:h SO:i:0 SR:i:1";
        let across = ["L r1 + x + 0M", "L x + r5 + 0M"];
        let tier = |middle: [&str; 3], below| {
            off_the_reference(middle, &[&[x][..], &across].concat(), below)
        };
        // 300 bp of N and 200 known, where 300 known would be kept
        assert_eq!(tier([&known, &gap, &known], 100), [""; 0]);
        assert_eq!(tier([&known, &A.repeat(30), &known], 100), ["x 0-8"]);
        // a gap under half of it: the 200 known bases count
        let short = N.repeat(19);
        assert_eq!(tier([&known, &short, &known], 200), ["x 0-8"]);
        assert_eq!(tier([&known, &short, &known], 201), [""; 0]);
    }

    #[test]
    fn a_route_of_small_alleles_across_a_gap_in_the_reference_is_no_deletion() {
        let route = [
            "S x ACGTACGT SN:Z:h SO:i:0 SR:i:1",
            "S y ACGTACGT SN:Z:g SO:i:0 SR:i:1",
            "L r1 + x + 0M",
            "L x + y + 0M",
            "L y + r5 + 0M",
        ];
        let known = A.repeat(10);
        assert_eq!(
            off_the_reference([&known, &A.repeat(30), &known], &route, 100),
            ["x 0-8", "y 0-8"]
        );
        assert_eq!(
            off_the_reference([&known, &N.repeat(30), &known], &route, 100),
            [""; 0]
        );
    }

    #[test]
    fn an_allele_as_long_as_the_gap_it_fills_stays_and_a_shorter_one_goes() {
        let tier = |bp: usize, lines: &[&str]| {
            let x = format!("S x {} SN:Z:h SO:i:0 SR:i:1", A.repeat(bp / 10));
            let y = "S y ACGTACGT SN:Z:g SO:i:0 SR:i:1";
            let lines = [&[&x[..], y, "L r1 + x + 0M"][..], lines].concat();
            off_the_reference([&A.repeat(10), &N.repeat(30), &A.repeat(10)], &lines, 100)
        };
        let straight = ["L x + r5 + 0M"];
        assert_eq!(tier(500, &straight), ["x 0-500"]);
        assert_eq!(tier(490, &straight), [""; 0]);
        // through a small allele on its way back
        let through = ["L x + y + 0M", "L y + r5 + 0M"];
        assert_eq!(tier(500, &through), ["x 0-500", "y 0-8"]);
        assert_eq!(tier(490, &through), [""; 0]);
        // one that hangs by its other end from the far side of the gap turns, and skips nothing
        assert_eq!(tier(490, &["L x + r4 - 0M"]), ["x 0-490"]);
    }

    #[test]
    fn two_alleles_that_stay_are_not_joined_into_a_way_across_the_gap() {
        // x and z are as long as the 500 bp they replace, and h3 goes from the first 10 bp of
        // x to the last 10 of z
        let long = A.repeat(49);
        let lines = |cross: &str| {
            let segments = [
                format!("S x1 {A} SN:Z:h SO:i:0 SR:i:1"),
                format!("S x2 {long} SN:Z:h SO:i:10 SR:i:1"),
                format!("S z1 {long} SN:Z:g SO:i:0 SR:i:1"),
                format!("S z2 {A} SN:Z:g SO:i:490 SR:i:1"),
            ];
            let links = [
                "L r1 + x1 + 0M",
                "L x1 + x2 + 0M",
                "L x2 + r5 + 0M",
                "L r1 + z1 + 0M",
                "L z1 + z2 + 0M",
                "L z2 + r5 + 0M",
                cross,
            ];
            segments
                .into_iter()
                .chain(links.map(String::from))
                .collect::<Vec<_>>()
        };
        let links = |middle: &str| {
            let lines = lines("L x1 + z2 + 0M");
            let lines: Vec<&str> = lines.iter().map(String::as_str).collect();
            tier_without_gaps([&A.repeat(10), middle, &A.repeat(10)], &lines, 100)
        };
        assert!(links(&A.repeat(30)).contains(&"x1+ z2+".to_string()));
        let left = links(&N.repeat(30));
        assert!(!left.contains(&"x1+ z2+".to_string()), "{left:?}");
        assert!(left.contains(&"x1 0-500".to_string()), "{left:?}");
        assert!(left.contains(&"z1 0-500".to_string()), "{left:?}");
    }

    #[test]
    fn what_haplotypes_have_does_not_go_for_a_way_across_a_gap_that_shares_its_links() {
        // x1 and x2 lead r1 to r5 across the gap, which reads as a deletion. ya and yc, as long as
        // what they replace, go by x1 and x2 too, and yb, the start of a contig, by x2 to r5
        let long = A.repeat(50);
        let tier = |alleles: &[&str], begins: bool| {
            let mut lines = vec![
                format!("S x1 {A} SN:Z:h SO:i:0 SR:i:1"),
                format!("S x2 {A} SN:Z:h SO:i:50 SR:i:1"),
                "L r1 + x1 + 0M".into(),
                "L x1 + x2 + 0M".into(),
                "L x2 + r5 + 0M".into(),
            ];
            if begins {
                lines.push(format!("S yb {long} SN:Z:yb SO:i:0 SR:i:1"));
                lines.push("L yb + x2 + 0M".into());
            }
            for name in alleles {
                lines.push(format!("S {name} {long} SN:Z:{name} SO:i:0 SR:i:1"));
                lines.push(format!("L x2 + {name} + 0M"));
                lines.push(format!("L {name} + r5 + 0M"));
            }
            let lines: Vec<&str> = lines.iter().map(String::as_str).collect();
            let known = A.repeat(10);
            tier_without_gaps([&known, &N.repeat(30), &known], &lines, 100)
        };
        let has = |rows: &[String], row: &str| rows.iter().any(|r| r == row);
        for row in [
            "r1+ x1+", "x1+ x2+", "x2+ ya+", "ya+ r5+", "x2+ yc+", "yc+ r5+", "yb+ x2+", "x2+ r5+",
        ] {
            let rows = tier(&["ya", "yc"], true);
            assert!(has(&rows, row), "{row} in {rows:?}");
        }
        // no contig but one with the gap goes from x2 to r5
        let rows = tier(&["ya", "yc"], false);
        assert!(has(&rows, "x2+ ya+") && !has(&rows, "x2+ r5+"), "{rows:?}");
        let rows = tier(&[], false);
        assert!(!has(&rows, "r1+ x1+") && !has(&rows, "x1 0-50"), "{rows:?}");
    }

    #[test]
    fn a_way_across_a_gap_through_a_long_chain_of_small_bubbles_takes_the_fold_no_time() {
        // y leaves r1 through 5,000 one-base bubbles, whose other sides are x's, and then has
        // 40 kb of its own on to r5. xz leads from the last bubble to r5, across the gap, and yv
        // and yw, contigs of 40 kb, come to it from r1 and from it to r5. A link cut inside the
        // chain is passed by the bubble's other side, once for each bubble
        const BUBBLES: usize = 5000;
        let start = |i: usize| 2 * i;
        let mut lines = vec!["L r1 + ys0 + 0M".to_string()];
        for i in 0..BUBBLES {
            lines.push(format!("S ys{i} A SN:Z:y SO:i:{} SR:i:1", start(i)));
            lines.push(format!("S yb{i} C SN:Z:y SO:i:{} SR:i:1", start(i) + 1));
            lines.push(format!("S xb{i} G SN:Z:x{i} SO:i:0 SR:i:2"));
            let next = if i + 1 < BUBBLES {
                format!("ys{}", i + 1)
            } else {
                "yl".into()
            };
            for side in ["yb", "xb"] {
                lines.push(format!("L ys{i} + {side}{i} + 0M"));
                lines.push(format!("L {side}{i} + {next} + 0M"));
            }
            if i + 1 == BUBBLES {
                lines.push(format!("L yb{i} + xz + 0M"));
            }
        }
        let long = A.repeat(4000);
        lines.push(format!("S yl {long} SN:Z:y SO:i:{} SR:i:1", start(BUBBLES)));
        lines.push(format!("S xz {A} SN:Z:z SO:i:0 SR:i:3"));
        lines.push(format!("S yw {long} SN:Z:w SO:i:0 SR:i:3"));
        lines.push(format!("S yv {long} SN:Z:v SO:i:0 SR:i:3"));
        lines.extend(["L yl + r5 + 0M", "L xz + r5 + 0M", "L yw + xz + 0M"].map(String::from));
        lines.extend(["L xz + yv + 0M", "L yv + r5 + 0M"].map(String::from));

        let (done, folded) = std::sync::mpsc::channel();
        std::thread::spawn(move || {
            let lines: Vec<&str> = lines.iter().map(String::as_str).collect();
            let known = A.repeat(10);
            done.send(tier_without_gaps(
                [&known, &N.repeat(2000), &known],
                &lines,
                100,
            ))
        });
        let rows = folded
            .recv_timeout(std::time::Duration::from_secs(30))
            .expect("the fold ends");
        let has = |row: &str| rows.iter().any(|r| r == row);
        for row in [
            "r1+ ys0+",
            "ys0+ yl+",
            "yl+ r5+",
            "xz+ yv+",
            "yv+ r5+",
            "yw+ xz+",
            "xz+ r5+",
            "yv 0-40000",
        ] {
            assert!(
                has(row),
                "{row} in {:?}",
                rows.iter().take(40).collect::<Vec<_>>()
            );
        }
    }

    // the reference is r1 to r5, 100 bp each but for r3's 300. h leaves it after r1 for x, has
    // a gap, then y, and comes back at r5. g steps from x to y with no gap and goes on to r2
    const PARTED: [&str; 15] = [
        "L r1 + r2 + 0M",
        "L r2 + r3 + 0M",
        "L r3 + r4 + 0M",
        "L r4 + r5 + 0M",
        "L r1 + x + 0M",
        "L x + n + 0M",
        "L n + y + 0M",
        "L x + y + 0M",
        "L y + z + 0M",
        "L z + r2 + 0M",
        "L y + r5 + 0M",
        "W r 0 chr 0 700 >r1>r2>r3>r4>r5",
        "W s 1 h 0 230 >r1>x>n>y>r5",
        "W s 2 g 0 230 >r1>x>y>z>r2",
        "",
    ];

    // the segments off the reference in PARTED's tier under 100 bp, its last line as given
    // and its first links left out
    fn parted(last: &str, lacks: &str) -> Result<Vec<String>, String> {
        let mut lines: Vec<String> = [("r1", 10), ("r2", 10), ("r3", 30), ("r4", 10), ("r5", 10)]
            .iter()
            .map(|(name, tens)| format!("S {name} {}", A.repeat(*tens)))
            .collect();
        lines.extend(["x", "y", "z"].map(|name| format!("S {name} {A}")));
        lines.push(format!("S n {N}"));
        lines.extend(
            PARTED
                .iter()
                .filter(|l| **l != lacks)
                .map(|l| l.to_string()),
        );
        lines.push(last.into());
        lines.retain(|line| !line.is_empty());
        let text = gfa(&lines.iter().map(String::as_str).collect::<Vec<_>>());
        let graph = Graph::read_with_n(text.as_bytes()).unwrap();
        let (graph, placed) = crate::place_graph("test", graph, Some("r")).unwrap();
        let kept = without_gaps(&graph, &placed)?;
        let kept = crate::fold::Kept {
            links: &kept.links,
            left_out: &kept.left_out,
            gaps: &kept.gaps,
            beside_gaps: &kept.beside_gaps,
            turns: crate::fold::Turns::AsAlleles,
        };
        let (tier, placed) = crate::folded_tier(&graph, kept, &placed, 100)?;
        let mut rows = rows(&tier, &placed);
        rows.retain(|row| !row.starts_with('r') && !row.contains('+'));
        Ok(rows)
    }

    #[test]
    fn the_two_sides_of_a_gap_make_no_deletion_through_another_path() {
        assert_eq!(parted("", "").unwrap(), [""; 0]);
        // one path that goes that way with no gap makes it a deletion
        let gapless = "W s 3 i 0 220 >r1>x>y>r5";
        assert_eq!(parted(gapless, "").unwrap(), ["x 100-110", "y 120-130"]);
    }

    #[test]
    fn paths_that_lack_some_of_their_steps_are_refused() {
        assert_eq!(
            parted("", "L x + n + 0M").unwrap_err(),
            "path s#1#h steps from segment x to n, and no link joins them. Paths that lack some \
             of their steps don't say what they have beside a gap"
        );
    }
}

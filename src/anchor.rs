use std::collections::HashMap;

use crate::gfa::{Graph, Link};
use crate::place::Placed;

// (sequence, start, end): an interval a row is filed under
pub type Span = (u32, u64, u64);

pub struct Spans {
    pub sequences: Vec<Vec<u8>>,
    // where each node's own row is filed
    pub nodes: Vec<Vec<Span>>,
    // where each of the graph's links is filed, one row per interval, in the
    // order of `Graph::links`
    pub links: Vec<Vec<Span>>,
    // the components past the limit, which keep their own coordinates: each
    // one's node count and the first interval it would have filed under,
    // largest first
    pub moved: Vec<(u64, Span)>,
}

fn own_spans(placed: &Placed) -> Vec<Option<Span>> {
    placed
        .nodes
        .iter()
        .map(|node| node.as_ref().map(|n| (n.sequence, n.start, n.end)))
        .collect()
}

// Every node under its coordinate, and every link under each of its nodes'.
pub fn by_contig(graph: &Graph, placed: &Placed) -> Spans {
    let nodes: Vec<Vec<Span>> = own_spans(placed)
        .into_iter()
        .map(|span| span.into_iter().collect())
        .collect();
    let links = graph
        .links
        .iter()
        .map(|link| {
            [link.source, link.target]
                .iter()
                .flat_map(|&n| nodes[n as usize].iter().copied())
                .collect()
        })
        .collect();
    Spans {
        sequences: placed.sequences.clone(),
        nodes,
        links,
        moved: Vec::new(),
    }
}

fn find(parent: &mut [u32], mut node: u32) -> u32 {
    while parent[node as usize] != node {
        parent[node as usize] = parent[parent[node as usize] as usize];
        node = parent[node as usize];
    }
    node
}

fn widen(spans: &mut Vec<Span>, span: Span) {
    match spans.iter_mut().find(|s| s.0 == span.0) {
        Some(held) => {
            held.1 = held.1.min(span.1);
            held.2 = held.2.max(span.2);
        }
        None => spans.push(span),
    }
}

// The point where a link meets a node: the end it leaves a source from, or the
// end it enters a target at, as the link's strand on that node says.
fn point(placed: &Placed, link: &Link, at_source: bool) -> (u32, u64) {
    let (n, reversed) = if at_source {
        (link.source, link.source_reversed)
    } else {
        (link.target, link.target_reversed)
    };
    let node = placed.nodes[n as usize]
        .as_ref()
        .expect("a linked reference node is placed");
    let leaves_from_end = at_source != reversed;
    (
        node.sequence,
        if leaves_from_end {
            node.end
        } else {
            node.start
        },
    )
}

// The closed hull lo..hi of a component's points, as a half-open interval one
// base wider each side: [lo - 1, hi + 1) overlaps a window [a, b) exactly when
// lo <= b and a <= hi, so a window that ends or starts at a point returns the
// row.
fn padded((sequence, lo, hi): Span) -> Span {
    (sequence, lo.saturating_sub(1), hi + 1)
}

// A reference node (rank 0) under its coordinate. Every other node under the
// points where its component meets the reference: the nodes joined to it
// without passing through the reference form one component, and each link
// from the component to a reference node meets the reference at one point, the
// end of that node the link leaves or enters. The component is filed under the
// hull of its points on each reference sequence, padded a base each side. A
// component that meets no reference node keeps its own coordinates.
//
// A link with a node off the reference is filed where that node's component
// is. A link between two reference nodes is filed under the hull of its two
// points, so a deletion is filed from where it leaves the reference to where it
// rejoins it. The points a row's component meets a reference sequence at, and
// nothing else, set the interval it is filed under.
//
// A component of more than `max_nodes` nodes keeps its own coordinates too, so
// a window inside it, such as a reference gap that assemblies fill with
// millions of nodes, reads only the links that enter it, each filed under its
// own point on the reference and the coordinate of its node off it.
pub fn anchored(graph: &Graph, placed: &Placed, max_nodes: Option<u64>) -> Spans {
    let nodes = &placed.nodes;
    // A window that starts at an empty interval skips its row, so a
    // zero-length node is filed under one base.
    let own: Vec<Option<Span>> = own_spans(placed)
        .into_iter()
        .map(|span| span.map(|(sequence, start, end)| (sequence, start, end.max(start + 1))))
        .collect();
    let reference = |n: u32| {
        nodes[n as usize]
            .as_ref()
            .is_some_and(|node| node.rank == 0)
    };
    let allele = |n: u32| {
        nodes[n as usize]
            .as_ref()
            .is_some_and(|node| node.rank != 0)
    };

    let mut parent: Vec<u32> = (0..nodes.len() as u32).collect();
    for link in &graph.links {
        if allele(link.source) && allele(link.target) {
            let (a, b) = (
                find(&mut parent, link.source),
                find(&mut parent, link.target),
            );
            if a != b {
                parent[a as usize] = b;
            }
        }
    }
    // each component's hull of points on each reference sequence, unpadded
    let mut anchors: HashMap<u32, Vec<Span>> = HashMap::new();
    for link in &graph.links {
        for (allele_end, at_source) in [(link.source, false), (link.target, true)] {
            let reference_end = if at_source { link.source } else { link.target };
            if allele(allele_end) && reference(reference_end) {
                let (sequence, at) = point(placed, link, at_source);
                let component = find(&mut parent, allele_end);
                widen(anchors.entry(component).or_default(), (sequence, at, at));
            }
        }
    }
    for spans in anchors.values_mut() {
        spans.sort_unstable();
        for span in spans.iter_mut() {
            *span = padded(*span);
        }
    }
    let mut moved = Vec::new();
    if let Some(max) = max_nodes {
        let mut size: HashMap<u32, u64> = HashMap::new();
        for n in (0..nodes.len() as u32).filter(|&n| allele(n)) {
            *size.entry(find(&mut parent, n)).or_default() += 1;
        }
        anchors.retain(|component, spans| {
            let keep = size[component] <= max;
            if !keep {
                moved.push((size[component], spans[0]));
            }
            keep
        });
        moved.sort_unstable_by(|a, b| b.cmp(a));
    }
    let filed: Vec<Vec<Span>> = (0..nodes.len() as u32)
        .map(|n| match own[n as usize] {
            None => Vec::new(),
            Some(span) if reference(n) => vec![span],
            Some(span) => anchors
                .get(&find(&mut parent, n))
                .cloned()
                .unwrap_or_else(|| vec![span]),
        })
        .collect();
    let links = graph
        .links
        .iter()
        .map(|link| {
            let (source, target) = (link.source, link.target);
            if own[source as usize].is_none() || own[target as usize].is_none() {
                return Vec::new();
            }
            let off = [source, target].into_iter().find(|&n| allele(n));
            if let Some(spans) = off.and_then(|n| anchors.get(&find(&mut parent, n))) {
                return spans.clone();
            }
            // two reference nodes, or a component filed under its own
            // coordinates: the reference ends at the hull of their points, each
            // other end at its coordinate
            let (mut points, mut covering): (Vec<Span>, Vec<Span>) = (Vec::new(), Vec::new());
            for (n, at_source) in [(source, true), (target, false)] {
                if reference(n) {
                    let (sequence, at) = point(placed, link, at_source);
                    widen(&mut points, (sequence, at, at));
                } else {
                    widen(&mut covering, own[n as usize].expect("checked above"));
                }
            }
            for span in points {
                widen(&mut covering, padded(span));
            }
            covering.sort_unstable();
            covering
        })
        .collect();
    Spans {
        sequences: placed.sequences.clone(),
        nodes: filed,
        links,
        moved,
    }
}

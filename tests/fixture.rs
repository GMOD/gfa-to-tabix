// Every row worked out by hand over graphs small enough to check on paper.
//
// rgfa.gfa: s1 (8 bp) and s2 (5 bp, length from LN) lie on chr1 at rank 0, and
// s3 (3 bp) on b#1#c at 100, rank 1.
// rgfa_reordered.gfa lists the same segments in reverse.
// island.gfa adds s4 and s5 on d#1#x, linked to each other and to nothing else.
// paths.gfa: ref#1#chr walks 1 2 4 and alt#1#ctg walks 1 3 4; node lengths are
// 4, 2, 1, 3. diploid.gfa adds ref#2#chr walking 1 3 4. walks.gfa says the
// same as paths.gfa in W lines, alt first, starting at 10.
// order.gfa: ref#1#chr walks 1 2 4, then b#1#ctg walks 4 3 1 reversed from 100
// and a#1#ctg walks 1 3 4 from 10.
// genome.gfa: one genome's chr1 walks 1 2 and chr2 walks 3, with no PanSN
// names; haplotype.gfa names them HG002#1#chr1 and HG002#1#chr2.

use std::fs;
use std::io::Read;
use std::process::{Command, Output};
use std::sync::atomic::{AtomicUsize, Ordering};

use flate2::read::MultiGzDecoder;

fn run(fixture: &str, args: &[&str]) -> (Output, String, String) {
    let (output, graph) = run_graph(fixture, args);
    let (nodes, links) = split_rows(&graph);
    (output, nodes, links)
}

// The index's node rows and its link rows, each without its kind column and
// with the assemblies its SB:H: bits stand for named, as `SB:alt.1,ref.1`.
fn split_rows(graph: &str) -> (String, String) {
    let samples: Vec<&str> = graph
        .lines()
        .find_map(|line| line.strip_prefix("#samples\t"))
        .map_or(vec![], |names| names.split(',').collect());
    let named = |column: &str| {
        let Some(bits) = column.strip_prefix("SB:H:") else {
            return column.to_string();
        };
        assert!(!bits.is_empty() && !bits.ends_with('0'), "{column}");
        let carried = |i: usize| {
            let digit = bits
                .chars()
                .nth(i / 4)
                .map_or(0, |c| c.to_digit(16).unwrap());
            digit >> (i % 4) & 1 == 1
        };
        assert!(
            !(samples.len()..4 * bits.len()).any(carried),
            "{column} sets a bit past #samples"
        );
        let names: Vec<&str> = (0..samples.len())
            .filter(|&i| carried(i))
            .map(|i| samples[i])
            .collect();
        format!("SB:{}", names.join(","))
    };
    let (mut nodes, mut links) = (String::new(), String::new());
    for line in graph.lines().filter(|line| !line.starts_with('#')) {
        let mut columns: Vec<String> = line.split('\t').map(named).collect();
        let rows = match columns.remove(3).as_str() {
            "N" => &mut nodes,
            "L" => &mut links,
            kind => panic!("row kind {kind} in {line}"),
        };
        rows.push_str(&(columns.join("\t") + "\n"));
    }
    (nodes, links)
}

// Runs the tool and reads back out.graph.bed.gz, empty where it wrote none.
fn run_graph(fixture: &str, args: &[&str]) -> (Output, String) {
    static RUNS: AtomicUsize = AtomicUsize::new(0);
    let dir = std::env::temp_dir().join(format!(
        "gfa-to-tabix-{}-{}",
        std::process::id(),
        RUNS.fetch_add(1, Ordering::Relaxed)
    ));
    fs::create_dir_all(&dir).unwrap();
    let prefix = dir.join("out");
    let output = Command::new(env!("CARGO_BIN_EXE_gfa-to-tabix"))
        .arg(format!(
            "{}/tests/data/{fixture}",
            env!("CARGO_MANIFEST_DIR")
        ))
        .arg("-o")
        .arg(&prefix)
        .args(args)
        .args(if args.contains(&"--layout") {
            vec![]
        } else {
            vec!["--layout", "contig"]
        })
        .output()
        .unwrap();
    let mut text = String::new();
    if let Ok(file) = fs::File::open(dir.join("out.graph.bed.gz")) {
        MultiGzDecoder::new(file).read_to_string(&mut text).unwrap();
        assert!(dir.join("out.graph.bed.gz.tbi").exists());
    }
    fs::remove_dir_all(&dir).unwrap();
    (output, text)
}

fn tsv(rows: &[&str]) -> String {
    rows.iter().map(|r| r.replace(' ', "\t") + "\n").collect()
}

#[test]
fn rgfa_nodes_come_from_the_tags() {
    let (output, nodes, _) = run("rgfa.gfa", &[]);
    assert!(output.status.success());
    assert_eq!(
        nodes,
        tsv(&["b#1#c 100 103 s3 1", "chr1 0 8 s1 0", "chr1 8 13 s2 0"])
    );
}

#[test]
fn each_link_has_a_row_under_both_of_its_nodes() {
    let (_, _, links) = run("rgfa.gfa", &[]);
    let to_s2 = "s1+ s2+ chr1 0 8 0 chr1 8 13 0";
    let to_s3 = "s1+ s3- chr1 0 8 0 b#1#c 100 103 1";
    let s3_to_s2 = "s3- s2+ b#1#c 100 103 1 chr1 8 13 0";
    assert_eq!(
        links,
        tsv(&[
            &format!("b#1#c 100 103 {to_s3}"),
            &format!("b#1#c 100 103 {s3_to_s2}"),
            &format!("chr1 0 8 {to_s2}"),
            &format!("chr1 0 8 {to_s3}"),
            &format!("chr1 8 13 {to_s2}"),
            &format!("chr1 8 13 {s3_to_s2}"),
        ])
    );
}

#[test]
fn paths_place_nodes_with_the_reference_walking_first() {
    let (output, nodes, links) = run("paths.gfa", &["--reference", "ref"]);
    assert!(output.status.success());
    assert_eq!(
        nodes,
        tsv(&[
            "alt#1#ctg 4 5 3 1 SB:alt.1",
            "ref#1#chr 0 4 1 0 SB:alt.1,ref.1",
            "ref#1#chr 4 6 2 0 SB:ref.1",
            "ref#1#chr 6 9 4 0 SB:alt.1,ref.1",
        ])
    );
    assert!(links.contains(&tsv(&[
        "alt#1#ctg 4 5 1+ 3+ ref#1#chr 0 4 0 alt#1#ctg 4 5 1 SB:alt.1,ref.1 SB:alt.1"
    ])));
    assert_eq!(links.lines().count(), 8);
}

#[test]
fn paths_of_several_assemblies_need_a_reference() {
    let (output, nodes, _) = run("paths.gfa", &[]);
    assert_eq!(output.status.code(), Some(1));
    assert!(nodes.is_empty());
    assert_eq!(
        String::from_utf8_lossy(&output.stderr),
        "gfa-to-tabix: error: the paths name 2 assemblies; pick the reference \
         with --reference, comma-separated for one genome's paths: alt#1, ref#1\n"
    );
}

#[test]
fn a_reference_list_names_one_assembly() {
    for (list, named) in [
        ("ref,alt", "names 2 assemblies, alt#1, ref#1"),
        ("ref#1,ref#2", "names 2 assemblies, ref#1, ref#2"),
    ] {
        let (output, nodes, _) = run("diploid.gfa", &["--reference", list]);
        assert_eq!(output.status.code(), Some(1));
        assert!(nodes.is_empty());
        assert!(
            String::from_utf8_lossy(&output.stderr).contains(named),
            "{output:?}"
        );
    }
}

#[test]
fn one_assemblys_paths_name_the_reference() {
    let (output, nodes, _) = run("haplotype.gfa", &[]);
    assert!(output.status.success(), "{output:?}");
    assert_eq!(
        nodes,
        tsv(&[
            "HG002#1#chr1 0 4 1 0 SB:HG002.1",
            "HG002#1#chr1 4 6 2 0 SB:HG002.1",
            "HG002#1#chr2 0 3 3 0 SB:HG002.1",
        ])
    );
}

#[test]
fn a_reference_list_puts_every_named_path_at_rank_0() {
    let (output, _, _) = run("genome.gfa", &[]);
    assert_eq!(output.status.code(), Some(1));
    let (output, nodes, _) = run("genome.gfa", &["--reference", "chr1,chr2"]);
    assert!(output.status.success(), "{output:?}");
    assert_eq!(
        nodes,
        tsv(&[
            "chr1 0 4 1 0 SB:chr1",
            "chr1 4 6 2 0 SB:chr1",
            "chr2 0 3 3 0 SB:chr2",
        ])
    );
    let (_, nodes, _) = run("genome.gfa", &["--reference", "chr1"]);
    assert!(nodes.contains(&tsv(&["chr2 0 3 3 1 SB:chr2"])), "{nodes}");
}

#[test]
fn a_named_reference_walks_first() {
    let (_, nodes, _) = run("paths.gfa", &["--reference", "alt"]);
    assert_eq!(
        nodes,
        tsv(&[
            "alt#1#ctg 0 4 1 0 SB:alt.1,ref.1",
            "alt#1#ctg 4 5 3 0 SB:alt.1",
            "alt#1#ctg 5 8 4 0 SB:alt.1,ref.1",
            "ref#1#chr 4 6 2 1 SB:ref.1",
        ])
    );
}

#[test]
fn w_lines_carry_their_own_start() {
    let (_, nodes, _) = run("walks.gfa", &["--reference", "ref#1"]);
    assert_eq!(
        nodes,
        tsv(&[
            "alt#1#ctg 14 15 3 1 SB:alt.1",
            "ref#1#chr 0 4 1 0 SB:alt.1,ref.1",
            "ref#1#chr 4 6 2 0 SB:ref.1",
            "ref#1#chr 6 9 4 0 SB:alt.1,ref.1",
        ])
    );
}

#[test]
fn the_path_whose_name_sorts_first_places_a_node_whatever_the_line_order() {
    let (output, nodes, links) = run("order.gfa", &["--reference", "ref"]);
    assert!(output.status.success());
    assert_eq!(
        nodes,
        tsv(&[
            "a#1#ctg 14 15 3 1 SB:a.1,b.1",
            "ref#1#chr 0 4 1 0 SB:a.1,b.1,ref.1",
            "ref#1#chr 4 6 2 0 SB:ref.1",
            "ref#1#chr 6 9 4 0 SB:a.1,b.1,ref.1",
        ])
    );
    assert!(links.contains("\t1+\t3+\t"), "{links}");
}

#[test]
fn an_unknown_reference_lists_the_paths() {
    let (output, nodes, _) = run("paths.gfa", &["--reference", "nope"]);
    assert_eq!(output.status.code(), Some(1));
    assert!(nodes.is_empty());
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(
        stderr.contains("matches no path; have: ref#1#chr, alt#1#ctg"),
        "{stderr}"
    );
}

#[test]
fn a_reference_names_a_path_as_it_reads_or_as_its_p_line_writes_it() {
    let fixture = "ecoli_pggb_subgraph.gfa";
    let (read, nodes, _) = run(fixture, &["--reference", "K12#1#chr"]);
    let (written, written_nodes, _) = run(fixture, &["--reference", "K12#1#chr:1004500-1004961"]);
    assert!(read.status.success() && written.status.success());
    assert!(nodes.contains("K12#1#chr\t1004500\t"), "{nodes}");
    assert_eq!(written_nodes, nodes);
}

#[test]
fn a_range_no_p_line_writes_names_no_reference() {
    let (output, nodes, _) = run("paths.gfa", &["--reference", "alt#1#ctg:0-8"]);
    assert_eq!(output.status.code(), Some(1));
    assert!(nodes.is_empty());
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(
        stderr.contains("--reference alt#1#ctg:0-8 matches no path"),
        "{stderr}"
    );
}

#[test]
fn a_reference_on_an_rgfa_without_paths_says_the_tags_suffice() {
    let (output, _, _) = run("rgfa.gfa", &["--reference", "chr1"]);
    assert_eq!(output.status.code(), Some(1));
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(
        stderr.contains("--reference needs P or W lines"),
        "{stderr}"
    );
}

// s3 leaves the reference at s1's end and rejoins it at s2's start, both
// chr1 8, so it and every link are filed under that point, a base each side.
#[test]
fn anchored_files_an_allele_under_the_points_where_it_meets_the_reference() {
    let (output, nodes, links) = run("rgfa.gfa", &["--layout", "anchored"]);
    assert!(output.status.success());
    assert_eq!(
        nodes,
        tsv(&[
            "chr1 0 8 s1 0 chr1 0 8",
            "chr1 7 9 s3 1 b#1#c 100 103",
            "chr1 8 13 s2 0 chr1 8 13",
        ])
    );
    assert_eq!(
        links,
        tsv(&[
            "chr1 7 9 s1+ s2+ chr1 0 8 0 chr1 8 13 0",
            "chr1 7 9 s1+ s3- chr1 0 8 0 b#1#c 100 103 1",
            "chr1 7 9 s3- s2+ b#1#c 100 103 1 chr1 8 13 0",
        ])
    );
}

// With --max-component 0, s3's one-node component keeps its coordinates, and
// each link to it gets a row there beside the one under its point on the
// reference.
#[test]
fn anchored_leaves_a_component_over_max_component_on_its_own_coordinates() {
    let (output, nodes, links) = run(
        "rgfa.gfa",
        &["--layout", "anchored", "--max-component", "0"],
    );
    assert!(output.status.success());
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(
        stderr.contains("1 of the graph's components is over --max-component 0")
            && stderr.contains("  1 nodes under chr1:7-9\n"),
        "{stderr}"
    );
    assert_eq!(
        nodes,
        tsv(&[
            "b#1#c 100 103 s3 1 b#1#c 100 103",
            "chr1 0 8 s1 0 chr1 0 8",
            "chr1 8 13 s2 0 chr1 8 13",
        ])
    );
    assert_eq!(
        links,
        tsv(&[
            "b#1#c 100 103 s1+ s3- chr1 0 8 0 b#1#c 100 103 1",
            "b#1#c 100 103 s3- s2+ b#1#c 100 103 1 chr1 8 13 0",
            "chr1 7 9 s1+ s2+ chr1 0 8 0 chr1 8 13 0",
            "chr1 7 9 s1+ s3- chr1 0 8 0 b#1#c 100 103 1",
            "chr1 7 9 s3- s2+ b#1#c 100 103 1 chr1 8 13 0",
        ])
    );
}

#[test]
fn max_component_none_files_every_component_under_the_reference() {
    let (_, default_nodes, default_links) = run("rgfa.gfa", &[]);
    let (output, nodes, links) = run("rgfa.gfa", &["--max-component", "none"]);
    assert!(output.status.success());
    assert_eq!((nodes, links), (default_nodes, default_links));
    let (output, _, _) = run("rgfa.gfa", &["--max-component", "all"]);
    assert_eq!(output.status.code(), Some(2));
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(stderr.contains("a node count or `none`"), "{stderr}");
}

#[test]
fn anchored_leaves_a_component_off_the_reference_on_its_own_coordinates() {
    let (_, nodes, links) = run("island.gfa", &["--layout", "anchored"]);
    assert!(nodes.contains(&tsv(&[
        "d#1#x 5 7 s4 2 d#1#x 5 7",
        "d#1#x 7 8 s5 2 d#1#x 7 8"
    ])));
    assert!(links.contains(&tsv(&["d#1#x 5 8 s4+ s5+ d#1#x 5 7 2 d#1#x 7 8 2"])));
    assert_eq!(links.lines().count(), 4);
}

#[test]
fn anchored_keeps_the_carriers_column_last() {
    let (_, nodes, _) = run("paths.gfa", &["--layout", "anchored", "--reference", "ref"]);
    assert_eq!(
        nodes,
        tsv(&[
            "ref#1#chr 0 4 1 0 ref#1#chr 0 4 SB:alt.1,ref.1",
            "ref#1#chr 3 7 3 1 alt#1#ctg 4 5 SB:alt.1",
            "ref#1#chr 4 6 2 0 ref#1#chr 4 6 SB:ref.1",
            "ref#1#chr 6 9 4 0 ref#1#chr 6 9 SB:alt.1,ref.1",
        ])
    );
}

#[test]
fn a_failed_run_leaves_no_partial_file() {
    let (output, nodes, _) = run("paths.gfa", &["--reference", "nope"]);
    assert_eq!(output.status.code(), Some(1));
    assert!(nodes.is_empty());
}

#[test]
fn anchored_files_a_zero_length_node_under_one_base() {
    let (_, nodes, links) = run("zero.gfa", &["--layout", "anchored"]);
    assert_eq!(
        nodes,
        tsv(&["chr1 9 11 y 1 alt 0 4", "chr1 10 11 z 0 chr1 10 10"])
    );
    assert_eq!(links, tsv(&["chr1 9 11 z+ y+ chr1 10 10 0 alt 0 4 1"]));
}

// The file as written: a header, each row's kind after its interval, and
// carriers as bits over #samples, where alt.1 is bit 0 and ref.1 bit 1.
#[test]
fn nodes_and_links_share_one_file_with_carrier_bits() {
    let (output, graph) = run_graph("paths.gfa", &["--reference", "ref"]);
    assert!(output.status.success());
    let header_end = graph.match_indices('\n').nth(1).unwrap().0 + 1;
    let (header, rows) = graph.split_at(header_end);
    assert!(
        header.starts_with("#gfa-to-tabix\tformat:i:2\tlayout:Z:contig\tgraph:Z:"),
        "{header}"
    );
    assert!(header.ends_with("\n#samples\talt.1,ref.1\n"), "{header}");
    assert!(rows.contains(&tsv(&["alt#1#ctg 4 5 N 3 1 SB:H:1"])));
    assert!(rows.contains(&tsv(&["ref#1#chr 0 4 N 1 0 SB:H:3"])));
    assert!(rows.contains(&tsv(&["ref#1#chr 4 6 N 2 0 SB:H:2"])));
    assert!(rows.contains(&tsv(&[
        "ref#1#chr 0 4 L 1+ 3+ ref#1#chr 0 4 0 alt#1#ctg 4 5 1 SB:H:3 SB:H:1"
    ])));
    assert_eq!(rows.lines().count(), 4 + 8);
}

// The hash covers each segment's id and length, not the order of the S lines.
#[test]
fn the_header_names_the_graph_whatever_order_its_segments_come_in() {
    let header = |fixture: &str| {
        let (_, graph) = run_graph(fixture, &[]);
        graph.lines().next().unwrap().to_string()
    };
    assert_eq!(header("rgfa.gfa"), header("rgfa_reordered.gfa"));
    assert_ne!(header("rgfa.gfa"), header("island.gfa"));
}

// The invariant of the anchored layout, worked out from each file's own rows:
// the points where a row's component meets a reference sequence determine the
// interval it is filed under, and nothing else. A link meets a reference node
// at the end it leaves a source from or enters a target at; a component's rows
// are filed under the hull of its points on each sequence, a base wider each
// side, and a link between two reference nodes under the hull of its two.
#[test]
fn anchored_files_every_row_by_the_points_where_it_meets_the_reference() {
    use std::collections::{BTreeMap, BTreeSet, HashMap};
    type Interval = (String, u64, u64);
    // id -> (sequence, start, end, rank)
    type Coordinates = HashMap<String, (String, u64, u64, u64)>;
    fn find(parent: &mut HashMap<String, String>, node: &str) -> String {
        let mut root = node.to_string();
        while let Some(up) = parent.get(&root).filter(|up| **up != root) {
            root = up.clone();
        }
        root
    }
    fn widen(hull: &mut BTreeMap<String, (u64, u64)>, sequence: &str, at: u64) {
        let held = hull.entry(sequence.to_string()).or_insert((at, at));
        *held = (held.0.min(at), held.1.max(at));
    }
    fn padded(hull: &BTreeMap<String, (u64, u64)>) -> BTreeSet<Interval> {
        hull.iter()
            .map(|(sequence, &(lo, hi))| (sequence.clone(), lo.saturating_sub(1), hi + 1))
            .collect()
    }
    let fixtures: &[(&str, &[&str])] = &[
        ("rgfa.gfa", &[]),
        ("island.gfa", &[]),
        ("zero.gfa", &[]),
        ("fold.gfa", &[]),
        ("ecoli_rgfa_slice.gfa", &[]),
        ("paths.gfa", &["--reference", "ref"]),
        ("reversed.gfa", &["--reference", "ref"]),
        ("order.gfa", &["--reference", "ref"]),
        ("cactus.gfa", &["--reference", "GI262359905"]),
        ("ecoli_pggb_subgraph.gfa", &["--reference", "K12"]),
        ("walks-repeat.gfa", &["--reference", "R"]),
    ];
    for &(fixture, args) in fixtures {
        let args = [args, &["--layout", "anchored"]].concat();
        let (output, graph) = run_graph(fixture, &args);
        assert!(output.status.success(), "{fixture}: {output:?}");
        let (node_rows, link_rows) = split_rows(&graph);
        let mut coordinates = Coordinates::new();
        let mut filed: BTreeMap<String, BTreeSet<Interval>> = BTreeMap::new();
        for row in node_rows.lines() {
            let c: Vec<&str> = row.split('\t').collect();
            let number = |i: usize| c[i].parse::<u64>().unwrap();
            coordinates.insert(c[3].into(), (c[5].into(), number(6), number(7), number(4)));
            let interval = (c[0].to_string(), number(1), number(2));
            filed
                .entry(format!("N {}", c[3]))
                .or_default()
                .insert(interval);
        }
        let mut links = Vec::new();
        for row in link_rows.lines() {
            let c: Vec<&str> = row.split('\t').collect();
            let number = |i: usize| c[i].parse::<u64>().unwrap();
            let key = format!("L {} {}", c[3], c[4]);
            if !filed.contains_key(&key) {
                links.push((c[3].to_string(), c[4].to_string()));
            }
            let interval = (c[0].to_string(), number(1), number(2));
            filed.entry(key).or_default().insert(interval);
            for (end, at) in [(c[3], 5), (c[4], 9)] {
                let id = &end[..end.len() - 1];
                coordinates.entry(id.into()).or_insert_with(|| {
                    (c[at].into(), number(at + 1), number(at + 2), number(at + 3))
                });
            }
        }
        let split = |end: &str| {
            let (id, strand) = end.split_at(end.len() - 1);
            (id.to_string(), strand == "-")
        };
        let on_reference = |id: &str| coordinates[id].3 == 0;
        // where a link meets node `id`: leaving a source, entering a target
        let point = |id: &str, reversed: bool, source: bool| {
            let (sequence, start, end, _) = &coordinates[id];
            (
                sequence.clone(),
                if source != reversed { *end } else { *start },
            )
        };
        let mut parent: HashMap<String, String> = HashMap::new();
        for (source, target) in &links {
            let ((a, _), (b, _)) = (split(source), split(target));
            if !on_reference(&a) && !on_reference(&b) {
                let (a, b) = (find(&mut parent, &a), find(&mut parent, &b));
                parent.insert(a, b);
            }
        }
        let mut hulls: HashMap<String, BTreeMap<String, (u64, u64)>> = HashMap::new();
        for (source, target) in &links {
            let ((a, ar), (b, br)) = (split(source), split(target));
            for (allele, reference, reversed, source) in [(&a, &b, br, false), (&b, &a, ar, true)] {
                if !on_reference(allele) && on_reference(reference) {
                    let (sequence, at) = point(reference, reversed, source);
                    let component = find(&mut parent, allele);
                    widen(hulls.entry(component).or_default(), &sequence, at);
                }
            }
        }
        let own = |id: &str| {
            let (sequence, start, end, _) = &coordinates[id];
            (sequence.clone(), *start, *end)
        };
        for (key, intervals) in &filed {
            let expected: BTreeSet<Interval> = if let Some(id) = key.strip_prefix("N ") {
                let hull = hulls.get(&find(&mut parent, id));
                match hull {
                    Some(hull) if !on_reference(id) => padded(hull),
                    _ => {
                        let (sequence, start, end) = own(id);
                        [(sequence, start, end.max(start + 1))].into()
                    }
                }
            } else {
                let (source, target) = key[2..].split_once(' ').unwrap();
                let ((a, ar), (b, br)) = (split(source), split(target));
                let off = [&a, &b].into_iter().find(|id| !on_reference(id));
                match off.and_then(|id| hulls.get(&find(&mut parent, id))) {
                    Some(hull) => padded(hull),
                    None => {
                        // the reference ends at their points, the others at
                        // their own coordinates, each sequence's hull
                        let mut points = BTreeMap::new();
                        let mut rest = BTreeMap::new();
                        for (id, reversed, source) in [(&a, ar, true), (&b, br, false)] {
                            if on_reference(id) {
                                let (sequence, at) = point(id, reversed, source);
                                widen(&mut points, &sequence, at);
                            } else {
                                let (sequence, start, end) = own(id);
                                widen(&mut rest, &sequence, start);
                                widen(&mut rest, &sequence, end);
                            }
                        }
                        let mut all = padded(&points);
                        all.extend(rest.into_iter().map(|(s, (lo, hi))| (s, lo, hi)));
                        all
                    }
                }
            };
            assert_eq!(intervals, &expected, "{fixture}: {key}");
        }
    }
}

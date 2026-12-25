// from-gaf.rgfa: ref#1#chr is s1 s2 s3 s4 s5 s6, 10 bp each; s7 is a 10 bp
// alternative to s3.
//
// from-gaf-a.gaf, contig a#1#ctg:
// - forward over >s1>s2>s7>s4>s5>s6 from path offset 5, query 20 to 76, with 3
//   bp inserted in s2 and 2 bp deleted from s7: s1 is cut at 5, and the walk is
//   1 bp shorter than its contig
// - a secondary alignment, which adds nothing
// - forward over >s1>s2 at query 70: its first 6 bp are the first walk's and a
//   base is left between, so it starts at 77, and s1 is cut at 7 too
//
// from-gaf-b.gaf:
// - b#1#ctg reverse over >s2>s3>s4>s5>s6 from query 60 to 1121, with 1011 bp
//   inserted inside s4: s4 is cut there
// - c#1#ctg forward over >s1>s2 with 1500 bp inserted between them
//
// s1 is written as 1 8 9, s4 as 4 10, and the insertions are 11 and 12

use std::fs;
use std::io::Read;
use std::process::{Command, Output};
use std::sync::atomic::{AtomicUsize, Ordering};

use flate2::read::MultiGzDecoder;

const BINARY: &str = env!("CARGO_BIN_EXE_gfa-to-tabix");

fn fixture(name: &str) -> String {
    format!("{}/tests/data/{name}", env!("CARGO_MANIFEST_DIR"))
}

fn scratch() -> std::path::PathBuf {
    static RUNS: AtomicUsize = AtomicUsize::new(0);
    let dir = std::env::temp_dir().join(format!(
        "gfa-to-tabix-from-gaf-{}-{}",
        std::process::id(),
        RUNS.fetch_add(1, Ordering::Relaxed)
    ));
    fs::create_dir_all(&dir).unwrap();
    dir
}

fn from_gaf(rgfa: &str, gafs: &[&str]) -> (Output, String) {
    let dir = scratch();
    let out = dir.join("out.gfa.gz");
    let output = Command::new(BINARY)
        .arg("from-gaf")
        .arg(rgfa)
        .args(gafs)
        .arg("-o")
        .arg(&out)
        .output()
        .unwrap();
    let mut text = String::new();
    if output.status.success() {
        MultiGzDecoder::new(fs::File::open(&out).unwrap())
            .read_to_string(&mut text)
            .unwrap();
    }
    fs::remove_dir_all(&dir).unwrap();
    (output, text)
}

#[test]
fn walks_from_the_alignments() {
    let (output, text) = from_gaf(
        &fixture("from-gaf.rgfa"),
        &[&fixture("from-gaf-a.gaf"), &fixture("from-gaf-b.gaf")],
    );
    assert!(output.status.success());
    let lines: Vec<&str> = text.lines().collect();
    assert_eq!(lines[0], "H\tVN:Z:1.1");
    assert_eq!(
        &lines[1..],
        [
            "S\t1\tAAAAA",
            "S\t8\tCC",
            "S\t9\tCCC",
            "L\t1\t+\t8\t+\t0M",
            "L\t8\t+\t9\t+\t0M",
            "S\t2\tCCCCCGGGGG",
            "S\t3\tGGGGGTTTTT",
            "S\t7\tGGGGGATTTT",
            "S\t4\tTTTTT",
            "S\t10\tAAAAA",
            "L\t4\t+\t10\t+\t0M",
            "S\t5\tACACACACAC",
            "S\t6\tGTGTGTGTGT",
            "L\t9\t+\t2\t+\t0M",
            "L\t2\t+\t3\t+\t0M",
            "L\t3\t+\t4\t+\t0M",
            "L\t2\t+\t7\t+\t0M",
            "L\t7\t+\t4\t+\t0M",
            "L\t10\t+\t5\t+\t0M",
            "L\t5\t+\t6\t+\t0M",
            "S\t11\t*\tLN:i:1011",
            "S\t12\t*\tLN:i:1500",
            "L\t10\t-\t11\t-\t0M",
            "L\t11\t-\t4\t-\t0M",
            "L\t9\t+\t12\t+\t0M",
            "L\t12\t+\t2\t+\t0M",
            "W\tref\t1\tchr\t0\t60\t>1>8>9>2>3>4>10>5>6",
            "W\ta\t1\tctg\t20\t75\t>8>9>2>7>4>10>5>6",
            "W\ta\t1\tctg\t77\t90\t>9>2",
            "W\tb\t1\tctg\t60\t1121\t<6<5<10<11<4<3<2",
            "W\tc\t1\tctg\t0\t1520\t>1>8>9>12>2",
        ]
    );
    assert_eq!(
        String::from_utf8_lossy(&output.stderr),
        "W lines: 4\n\
         segments added for insertions: 2\n\
         segments cut: 2\n\
         bp left out, in a longer alignment already: 6\n"
    );
}

#[test]
fn the_output_indexes_with_walks() {
    let dir = scratch();
    let gfa = dir.join("out.gfa.gz");
    let from_gaf = Command::new(BINARY)
        .arg("from-gaf")
        .arg(fixture("from-gaf.rgfa"))
        .arg(fixture("from-gaf-a.gaf"))
        .arg(fixture("from-gaf-b.gaf"))
        .arg("-o")
        .arg(&gfa)
        .output()
        .unwrap();
    assert!(from_gaf.status.success());
    let walks = Command::new(BINARY)
        .arg(&gfa)
        .args(["--walks", "--refs", "ref", "-o"])
        .arg(dir.join("out"))
        .output()
        .unwrap();
    assert!(
        walks.status.success(),
        "{}",
        String::from_utf8_lossy(&walks.stderr)
    );
    assert!(dir.join("out.ref.walks.gz.idx").exists());
    fs::remove_dir_all(&dir).unwrap();
}

#[test]
fn a_gap_in_the_reference_is_refused() {
    let dir = scratch();
    let rgfa = dir.join("gap.rgfa");
    let text = fs::read_to_string(fixture("from-gaf.rgfa")).unwrap();
    fs::write(&rgfa, text.replace("SO:i:20", "SO:i:21")).unwrap();
    let (output, _) = from_gaf(rgfa.to_str().unwrap(), &[&fixture("from-gaf-a.gaf")]);
    fs::remove_dir_all(&dir).unwrap();
    assert_eq!(output.status.code(), Some(1));
    assert!(
        String::from_utf8_lossy(&output.stderr)
            .contains("ref#1#chr: a gap at 20, next segment at 21")
    );
}

#[test]
fn a_contig_name_that_is_not_pansn_is_refused() {
    let dir = scratch();
    let gaf = dir.join("bare.gaf");
    let text = fs::read_to_string(fixture("from-gaf-b.gaf")).unwrap();
    fs::write(&gaf, text.replace("c#1#ctg", "ctg")).unwrap();
    let (output, _) = from_gaf(&fixture("from-gaf.rgfa"), &[gaf.to_str().unwrap()]);
    fs::remove_dir_all(&dir).unwrap();
    assert_eq!(output.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&output.stderr).contains("ctg: not a PanSN name"));
}

// ref#1#chr as one segment per length, and the W lines of alignments to it,
// with the L lines that skip
fn on_segments(lengths: &[usize], gaf: &str) -> (Vec<String>, Vec<String>) {
    let dir = scratch();
    let (rgfa, path) = (dir.join("graph.rgfa"), dir.join("one.gaf"));
    let mut text = String::new();
    let mut offset = 0;
    for (i, &length) in lengths.iter().enumerate() {
        text += &format!(
            "S\ts{}\t{}\tSN:Z:ref#1#chr\tSO:i:{offset}\tSR:i:0\n",
            i + 1,
            "A".repeat(length)
        );
        offset += length;
    }
    for i in 1..lengths.len() {
        text += &format!("L\ts{i}\t+\ts{}\t+\t0M\n", i + 1);
    }
    fs::write(&rgfa, text).unwrap();
    fs::write(&path, gaf).unwrap();
    let (output, text) = from_gaf(rgfa.to_str().unwrap(), &[path.to_str().unwrap()]);
    fs::remove_dir_all(&dir).unwrap();
    assert!(
        output.status.success(),
        "{}",
        String::from_utf8_lossy(&output.stderr)
    );
    let of = |kind: &str| {
        text.lines()
            .filter(|l| l.starts_with(kind))
            .map(str::to_string)
            .collect()
    };
    (of("W"), of("L"))
}

fn gaf_line(contig: &str, strand: char, path: &str, span: (usize, usize), cigar: &str) -> String {
    let (query, on_path) = span;
    format!(
        "{contig}\t{query}\t0\t{query}\t{strand}\t{path}\t{on_path}\t0\t{on_path}\t1\t1\t60\ttp:A:P\tcg:Z:{cigar}\n"
    )
}

#[test]
fn a_deletion_is_one_link_whichever_strand_meets_it() {
    // 300 bp of s2 s3 s4, the whole of s3 with 100 bp either side
    let gaf = gaf_line("a#1#c", '+', ">s1>s2>s3>s4", (900, 1200), "500M300D400M")
        + &gaf_line("b#1#c", '+', "<s4<s3<s2<s1", (900, 1200), "400M300D500M")
        + &gaf_line("c#1#c", '-', ">s1>s2>s3>s4", (900, 1200), "500M300D400M");
    let (walks, links) = on_segments(&[300, 300, 100, 500], &gaf);
    assert_eq!(
        walks,
        [
            "W\tref\t1\tchr\t0\t1200\t>1>2>5>3>4>6",
            "W\ta\t1\tc\t0\t900\t>1>2>6",
            "W\tb\t1\tc\t0\t900\t<6<2<1",
            "W\tc\t1\tc\t0\t900\t<6<2<1",
        ]
    );
    let skips: Vec<&String> = links.iter().filter(|l| l.contains("2\t+\t6")).collect();
    assert_eq!(skips, ["L\t2\t+\t6\t+\t0M"]);
}

#[test]
fn walks_that_insert_as_much_at_one_place_share_the_segment() {
    let gaf = gaf_line("a#1#c", '+', ">s1>s2", (700, 600), "300M100I300M")
        + &gaf_line("b#1#c", '+', "<s2<s1", (700, 600), "300M100I300M")
        + &gaf_line("c#1#c", '+', ">s1>s2", (701, 600), "300M101I300M");
    let (walks, _) = on_segments(&[300, 300], &gaf);
    assert_eq!(
        &walks[1..],
        [
            "W\ta\t1\tc\t0\t700\t>1>3>2",
            "W\tb\t1\tc\t0\t700\t<2<3<1",
            "W\tc\t1\tc\t0\t701\t>1>4>2",
        ]
    );
}

#[test]
fn small_indels_are_left_out_until_they_move_the_walk() {
    let few = "200M40D300M45I460M";
    let (walks, _) = on_segments(&[1000], &gaf_line("a#1#c", '+', ">s1", (1005, 1000), few));
    assert_eq!(&walks[1..], ["W\ta\t1\tc\t0\t1000\t>1"]);
}

#[test]
fn a_walk_is_never_longer_than_its_contig() {
    let gaf = gaf_line("a#1#c", '+', ">s1", (960, 1000), "200M40D760M");
    let (walks, _) = on_segments(&[1000], &gaf);
    assert_eq!(&walks[1..], ["W\ta\t1\tc\t0\t960\t>1>3"]);
}

#[test]
fn an_alignment_just_after_another_keeps_its_walk() {
    // s1 is 3000 bp, the first alignment 2960 bp of contig with 40 deleted, and
    // the second starts 2 bp on
    let gaf = "a#1#c\t5962\t0\t2960\t+\t>s1\t3000\t0\t3000\t1\t1\t60\ttp:A:P\tcg:Z:1500M40D1460M\n\
               a#1#c\t5962\t2962\t5962\t+\t>s2\t3000\t0\t3000\t1\t1\t60\ttp:A:P\tcg:Z:3000M\n";
    let (walks, _) = on_segments(&[3000, 3000], gaf);
    assert_eq!(
        &walks[1..],
        ["W\ta\t1\tc\t0\t2960\t>1>4", "W\ta\t1\tc\t2962\t5962\t>2",]
    );
}

#[test]
fn alignments_that_touch_or_overlap_are_left_a_base_apart() {
    // 600 bp on s1 and 400 on s3, either first, that touch or share 50
    let line = |from: usize, to: usize, node: &str, cigar: &str, bp: usize| {
        format!(
            "a#1#c\t1000\t{from}\t{to}\t+\t>{node}\t1000\t0\t{bp}\t1\t1\t60\ttp:A:P\tcg:Z:{cigar}\n"
        )
    };
    let whole = |from: usize, to: usize, node: &str| {
        line(from, to, node, &format!("{}M", to - from), to - from)
    };
    let spans = |gaf: String| {
        let (walks, _) = on_segments(&[1000, 1000, 1000], &gaf);
        walks[1..]
            .iter()
            .map(|w| w.split('\t').skip(4).take(2).collect::<Vec<_>>().join("-"))
            .collect::<Vec<_>>()
    };
    for shared in [0, 50] {
        assert_eq!(
            spans(whole(0, 600, "s1") + &whole(600 - shared, 1000, "s3")),
            ["0-600", "601-1000"]
        );
        assert_eq!(
            spans(whole(0, 400 + shared, "s1") + &whole(400, 1000, "s3")),
            ["0-400", "401-1000"]
        );
    }
    // the second starts on a base before an insertion of 100, which it keeps
    assert_eq!(
        spans(whole(0, 600, "s1") + &line(600, 1000, "s3", "1M100I299M", 300)),
        ["0-599", "600-1000"]
    );
    // a base apart already
    assert_eq!(
        spans(whole(0, 600, "s1") + &whole(601, 1000, "s3")),
        ["0-600", "601-1000"]
    );
}

#[test]
fn an_alignment_over_a_longer_one_keeps_both_sides_of_it() {
    // the second, reversed over s1, has the first in its middle, and its own
    // insertion lies across the first's start
    let gaf = "a#1#c\t1000\t300\t900\t+\t>s2\t600\t0\t600\t1\t1\t60\ttp:A:P\tcg:Z:600M\n\
               a#1#c\t1000\t250\t820\t-\t>s1\t500\t0\t500\t1\t1\t60\ttp:A:P\tcg:Z:470M70I30M\n\
               a#1#c\t1000\t880\t1000\t+\t>s1\t500\t0\t120\t1\t1\t60\ttp:A:P\tcg:Z:120M\n";
    let (walks, _) = on_segments(&[500, 600], gaf);
    assert_eq!(
        &walks[1..],
        [
            "W\ta\t1\tc\t250\t280\t<5",
            "W\ta\t1\tc\t300\t900\t>2",
            "W\ta\t1\tc\t901\t1000\t>3",
        ]
    );
}

#[test]
fn indels_at_an_alignments_ends_are_left_out() {
    for (cigar, span, walk) in [
        ("3I600M", (603, 600), "3\t603\t>1>2"),
        ("600M60I", (660, 600), "0\t600\t>1>2"),
        ("60D540M", (540, 600), "0\t540\t>3>2"),
        ("540M60D", (540, 600), "0\t540\t>1>2"),
    ] {
        let (walks, _) = on_segments(&[300, 300], &gaf_line("a#1#c", '+', ">s1>s2", span, cigar));
        assert_eq!(&walks[1..], [format!("W\ta\t1\tc\t{walk}")], "{cigar}");
    }
    for (path, cigar) in [(">s1", "0M"), (">s1", "80I")] {
        let query = if cigar == "0M" { 0 } else { 80 };
        let gaf = format!(
            "a#1#c\t{query}\t0\t{query}\t+\t{path}\t300\t0\t0\t1\t1\t60\ttp:A:P\tcg:Z:{cigar}\n"
        );
        let (walks, _) = on_segments(&[300], &gaf);
        assert_eq!(walks.len(), 1, "{cigar}");
    }
}

#[test]
fn the_order_of_the_gafs_leaves_the_graph_alone() {
    // each drifts over 1 kb, by indels the other has some of
    let dir = scratch();
    let rgfa = dir.join("graph.rgfa");
    fs::write(
        &rgfa,
        format!(
            "S\ts1\t{}\tSN:Z:ref#1#chr\tSO:i:0\tSR:i:0\n",
            "A".repeat(9000)
        ),
    )
    .unwrap();
    let a = "200M40D".repeat(30) + "1800M";
    let b = "200M40D200M30D10M".repeat(15) + "1800M";
    let mut paths = Vec::new();
    for (name, cigar, query) in [("a", a, 7800), ("b", b, 7950)] {
        let path = dir.join(format!("{name}.gaf"));
        let gaf = gaf_line(&format!("{name}#1#c"), '+', ">s1", (query, 9000), &cigar);
        fs::write(&path, gaf).unwrap();
        paths.push(path.to_str().unwrap().to_string());
    }
    let segments = |gafs: [&str; 2]| -> Vec<String> {
        let (output, text) = from_gaf(rgfa.to_str().unwrap(), &gafs);
        assert!(
            output.status.success(),
            "{}",
            String::from_utf8_lossy(&output.stderr)
        );
        text.lines()
            .filter(|l| l.starts_with('S'))
            .map(str::to_string)
            .collect()
    };
    let forward = segments([&paths[0], &paths[1]]);
    assert!(forward.len() > 1);
    assert_eq!(forward, segments([&paths[1], &paths[0]]));
    fs::remove_dir_all(&dir).unwrap();
}

#[test]
fn ids_past_2_31_are_refused() {
    let dir = scratch();
    let (rgfa, gaf) = (dir.join("graph.rgfa"), dir.join("one.gaf"));
    let bases = "A".repeat(300);
    fs::write(
        &rgfa,
        format!("S\ts2147483647\t{bases}\tSN:Z:ref#1#chr\tSO:i:0\tSR:i:0\n"),
    )
    .unwrap();
    let write = |cigar: &str, span| {
        fs::write(&gaf, gaf_line("a#1#c", '+', ">s2147483647", span, cigar)).unwrap();
        from_gaf(rgfa.to_str().unwrap(), &[gaf.to_str().unwrap()]).0
    };
    assert!(write("300M", (300, 300)).status.success());
    let output = write("100M60I200M", (360, 300));
    fs::remove_dir_all(&dir).unwrap();
    assert_eq!(output.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&output.stderr).contains("no room below 2^31 for the 2"));
}

#[test]
fn drift_is_taken_up_by_real_indels_in_every_walk_that_has_them() {
    // a drifts 1200 bp over 30 deletions of 40 bp, and b has the first alone
    let gaf = gaf_line("a#1#c", '+', ">s1", (6000, 7200), &"200M40D".repeat(30))
        + &gaf_line("b#1#c", '+', ">s1", (7160, 7200), "200M40D6960M");
    let (walks, _) = on_segments(&[7200], &gaf);
    assert_eq!(walks.len(), 3);
    let ends = |walk: &str| -> Vec<i64> {
        walk.split('\t')
            .skip(4)
            .take(2)
            .map(|n| n.parse().unwrap())
            .collect()
    };
    assert_eq!(ends(&walks[1]), [0, 6000]);
    assert_eq!(ends(&walks[2]), [0, 7160]);
}

fn from_one_gaf(text: &str) -> (Output, Vec<String>) {
    let dir = scratch();
    let gaf = dir.join("one.gaf");
    fs::write(&gaf, text).unwrap();
    let output = Command::new(BINARY)
        .arg("from-gaf")
        .arg(fixture("from-gaf.rgfa"))
        .arg(&gaf)
        .arg("-o")
        .arg(dir.join("out.gfa.gz"))
        .output()
        .unwrap();
    let mut files: Vec<String> = fs::read_dir(&dir)
        .unwrap()
        .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
        .collect();
    files.sort();
    fs::remove_dir_all(&dir).unwrap();
    (output, files)
}

#[test]
fn a_gaf_without_segment_ids_is_refused() {
    for path in [
        ">ref#1#chr:100-300",
        ">Bos1#1#chr:100-300",
        ">s1>ref#1#chr:0-10",
    ] {
        let (output, files) = from_one_gaf(&format!(
            "a#1#ctg\t200\t0\t200\t+\t{path}\t200\t0\t200\t200\t200\t60\ttp:A:P\tcg:Z:200M\n"
        ));
        assert_eq!(output.status.code(), Some(1), "{path}");
        assert!(
            String::from_utf8_lossy(&output.stderr).ends_with(&format!(
                "one.gaf: a#1#ctg: path {path} is not segment ids like >s1<s2; \
                 map with `minigraph -cxasm --vc`\n"
            )),
            "{path}"
        );
        assert_eq!(files, ["one.gaf"]);
    }
}

#[test]
fn no_primary_alignment_writes_no_w_line_and_says_so() {
    let (output, files) =
        from_one_gaf("a#1#ctg\t200\t150\t160\t+\t>s1\t10\t0\t10\t10\t10\t0\ttp:A:S\tcg:Z:10M\n");
    assert!(output.status.success());
    assert_eq!(String::from_utf8_lossy(&output.stderr), "W lines: 0\n");
    assert_eq!(files, ["one.gaf", "out.gfa.gz"]);
}

#[test]
fn walks_on_an_rgfa_points_to_from_gaf() {
    let dir = scratch();
    let output = Command::new(BINARY)
        .arg(fixture("from-gaf.rgfa"))
        .args(["--walks", "--refs", "ref", "-o"])
        .arg(dir.join("out"))
        .output()
        .unwrap();
    fs::remove_dir_all(&dir).unwrap();
    assert_eq!(output.status.code(), Some(1));
    assert!(
        String::from_utf8_lossy(&output.stderr)
            .contains("s1 is not one. For an rGFA, did you mean `gfa-to-tabix from-gaf`?")
    );
}

#[test]
fn corrections_do_not_spread_from_walk_to_walk() {
    // 12 walks share 400 small insertions at random, each with ones of its own,
    // so that a correction one walk makes moves most of the others
    let mut state = 7u64;
    let mut chance = |percent: u64| {
        state = state
            .wrapping_mul(6364136223846793005)
            .wrapping_add(1442695040888963407);
        (state >> 33) % 100 < percent
    };
    let mut gaf = String::new();
    for walk in 0..12 {
        let (mut cigar, mut query) = (String::new(), 0);
        for site in 0..400 {
            cigar += "50M";
            query += 50;
            if chance(60) {
                let bp = 5 + site % 40;
                cigar += &format!("{bp}{}", if site % 2 == 0 { 'I' } else { 'D' });
                query = if site % 2 == 0 { query + bp } else { query };
                cigar += &format!("{}M", if site % 2 == 0 { 50 } else { 50 - bp });
                query += if site % 2 == 0 { 50 } else { 50 - bp };
            } else {
                cigar += "50M";
                query += 50;
            }
        }
        gaf += &gaf_line(&format!("w{walk}#1#c"), '+', ">s1", (query, 40000), &cigar);
    }
    let (walks, links) = on_segments(&[40000], &gaf);
    assert_eq!(walks.len(), 13);
    // 186 links, and 1107 when every walk took up every other's corrections
    assert!(links.len() < 300, "{}", links.len());
}

// A contig of three alignments, 600 kb either side of one of `bp` at `at` on
// `other`, over s1 of 4 Mb on ref#1#chr and s2 of 1 Mb on ref#1#chr2: the W
// lines' spans
fn excursion(other: &str, at: usize, bp: usize) -> Vec<String> {
    let dir = scratch();
    let (rgfa, gaf) = (dir.join("graph.rgfa"), dir.join("one.gaf"));
    let segment = |id: &str, name: &str, bp: usize| {
        format!(
            "S\t{id}\t{}\tSN:Z:ref#1#{name}\tSO:i:0\tSR:i:0\n",
            "A".repeat(bp)
        )
    };
    fs::write(
        &rgfa,
        segment("s1", "chr", 4_000_000) + &segment("s2", "chr2", 1_000_000),
    )
    .unwrap();
    let line = |from: usize, bp: usize, node: &str, at: usize| {
        let length = if node == "s1" { 4_000_000 } else { 1_000_000 };
        format!(
            "a#1#c\t2000000\t{from}\t{}\t+\t>{node}\t{length}\t{at}\t{}\t1\t1\t60\ttp:A:P\tcg:Z:{bp}M\n",
            from + bp,
            at + bp
        )
    };
    fs::write(
        &gaf,
        line(0, 600_000, "s1", 0)
            + &line(600_000, bp, other, at)
            + &line(600_000 + bp, 600_000, "s1", 610_000),
    )
    .unwrap();
    let (_, text) = from_gaf(rgfa.to_str().unwrap(), &[gaf.to_str().unwrap()]);
    fs::remove_dir_all(&dir).unwrap();
    text.lines()
        .filter(|l| l.starts_with("W\ta"))
        .map(|w| w.split('\t').skip(4).take(2).collect::<Vec<_>>().join("-"))
        .collect()
}

#[test]
fn a_short_alignment_elsewhere_than_those_either_side_is_left_out() {
    let sides = ["0-600000", "605000-1205000"];
    assert_eq!(excursion("s1", 3_000_000, 5000), sides);
    assert_eq!(excursion("s2", 100_000, 5000), sides);
    // under 1 Mb away
    assert_eq!(excursion("s1", 1_500_000, 5000).len(), 3);
    // the ones either side are 10 times as long, and then less
    assert_eq!(excursion("s2", 100_000, 60_000).len(), 2);
    assert_eq!(excursion("s2", 100_000, 60_001).len(), 3);
}

#[test]
fn an_alignment_at_a_contigs_end_stays_however_far_it_is() {
    let gaf = "a#1#c\t700000\t0\t5000\t+\t>s1\t4000000\t3000000\t3005000\t1\t1\t60\ttp:A:P\tcg:Z:5000M\n\
               a#1#c\t700000\t5000\t605000\t-\t>s1\t4000000\t0\t600000\t1\t1\t60\ttp:A:P\tcg:Z:600000M\n";
    let (walks, _) = on_segments(&[4_000_000], gaf);
    assert_eq!(walks.len(), 3);
}

#[test]
fn an_inversion_is_not_left_out() {
    // 600 kb, 50 kb reversed in place, 600 kb
    let line = |strand: char, from: usize, to: usize| {
        format!(
            "a#1#c\t1250000\t{from}\t{to}\t{strand}\t>s1\t1250000\t{from}\t{to}\t1\t1\t60\ttp:A:P\tcg:Z:{}M\n",
            to - from
        )
    };
    let gaf = line('+', 0, 600_000) + &line('-', 600_000, 650_000) + &line('+', 650_000, 1_250_000);
    let (walks, _) = on_segments(&[1_250_000], &gaf);
    assert_eq!(walks.len(), 4);
}

#[test]
fn a_stretch_an_alignment_astray_took_goes_back_to_the_one_in_place() {
    // A 0-600k and C 700k-1.3M in place, X 600-660k 3 Mb away, and B 650-700k
    // in place under X's end: X is left out, so B keeps 650-660k
    let dir = scratch();
    let (rgfa, gaf) = (dir.join("graph.rgfa"), dir.join("one.gaf"));
    fs::write(
        &rgfa,
        format!(
            "S\ts1\t{}\tSN:Z:ref#1#chr\tSO:i:0\tSR:i:0\n",
            "A".repeat(4_000_000)
        ),
    )
    .unwrap();
    let line = |from: usize, to: usize, at: usize| {
        format!(
            "a#1#c\t1300000\t{from}\t{to}\t+\t>s1\t4000000\t{at}\t{}\t1\t1\t60\ttp:A:P\tcg:Z:{}M\n",
            at + to - from,
            to - from
        )
    };
    fs::write(
        &gaf,
        line(0, 600_000, 0)
            + &line(600_000, 660_000, 3_600_000)
            + &line(650_000, 700_000, 650_000)
            + &line(700_000, 1_300_000, 700_000),
    )
    .unwrap();
    let (output, text) = from_gaf(rgfa.to_str().unwrap(), &[gaf.to_str().unwrap()]);
    fs::remove_dir_all(&dir).unwrap();
    let spans: Vec<String> = text
        .lines()
        .filter(|l| l.starts_with("W\ta"))
        .map(|w| w.split('\t').skip(4).take(2).collect::<Vec<_>>().join("-"))
        .collect();
    assert_eq!(spans, ["0-600000", "650000-700000", "700001-1300000"]);
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(
        !stderr.contains("bp left out, in a longer alignment"),
        "{stderr}"
    );
    assert!(
        stderr.contains("alignments left out, far from those either side: 1\nbp in them: 60000\n"),
        "{stderr}"
    );
}

#[test]
fn a_gaf_mapped_to_another_graph_is_refused() {
    let (output, files) =
        from_one_gaf("a#1#c\t20\t0\t20\t+\t>s1>s2\t21\t0\t20\t20\t20\t60\ttp:A:P\tcg:Z:20M\n");
    assert_eq!(output.status.code(), Some(1));
    assert!(
        String::from_utf8_lossy(&output.stderr)
            .contains("a#1#c: its path is 21 bp in the GAF and 20 in the rGFA")
    );
    assert_eq!(files, ["one.gaf"]);
}

#[test]
fn an_rgfa_on_stdin_is_refused() {
    let (output, _) = from_gaf("-", &[&fixture("from-gaf-a.gaf")]);
    assert_eq!(output.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&output.stderr).contains("needs a file, not stdin or a pipe"));
}

// The fixtures' rGFA rewritten line by line, with its walks from the GAFs
fn on_rewritten(rewrite: impl Fn(&str) -> String) -> (Output, String) {
    let dir = scratch();
    let rgfa = dir.join("graph.rgfa");
    let text = fs::read_to_string(fixture("from-gaf.rgfa")).unwrap();
    fs::write(&rgfa, text.lines().map(rewrite).collect::<String>()).unwrap();
    let result = from_gaf(
        rgfa.to_str().unwrap(),
        &[&fixture("from-gaf-a.gaf"), &fixture("from-gaf-b.gaf")],
    );
    fs::remove_dir_all(&dir).unwrap();
    result
}

#[test]
fn an_rgfa_with_windows_line_ends_reads_the_same() {
    let (_, unix) = on_rewritten(|line| format!("{line}\n"));
    assert!(unix.contains("W\tref\t1\tchr\t"));
    let (output, windows) = on_rewritten(|line| format!("{line}\r\n"));
    assert!(output.status.success(), "{output:?}");
    assert_eq!(windows, unix);
}

#[test]
fn a_segment_with_no_bases_has_its_ln_tags_length() {
    let (_, whole) = on_rewritten(|line| format!("{line}\n"));
    let (output, bare) = on_rewritten(|line| {
        let f: Vec<&str> = line.split('\t').collect();
        if f[0] == "S" {
            assert_eq!(f[3], format!("LN:i:{}", f[2].len()));
            format!("S\t{}\t*\t{}\n", f[1], f[3..].join("\t"))
        } else {
            format!("{line}\n")
        }
    });
    assert!(output.status.success(), "{output:?}");
    // the same graph, each segment a length in place of its bases
    let expected: Vec<String> = whole
        .lines()
        .map(|line| match line.split('\t').collect::<Vec<_>>()[..] {
            ["S", id, bases] => format!("S\t{id}\t*\tLN:i:{}", bases.len()),
            _ => line.to_string(),
        })
        .collect();
    assert_eq!(bare.lines().collect::<Vec<_>>(), expected);
}

#[test]
fn a_segment_with_no_length_is_refused() {
    let (output, _) = on_rewritten(|line| {
        format!("{line}\n").replace("\ts3\tGGGGGTTTTT\tLN:i:10\t", "\ts3\t*\t")
    });
    assert_eq!(output.status.code(), Some(1));
    let error = String::from_utf8_lossy(&output.stderr).into_owned();
    assert!(
        error.contains("s3 has no sequence and no LN:i: tag"),
        "{error}"
    );
}

#[test]
fn a_segment_not_named_as_minigraph_does_or_stated_twice_is_refused() {
    let refusal = |from: &str, to: &str| {
        let (output, _) = on_rewritten(|line| format!("{line}\n").replace(from, to));
        assert_eq!(output.status.code(), Some(1));
        String::from_utf8_lossy(&output.stderr).into_owned()
    };
    for name in ["12", "x2", "s", "s2a"] {
        let error = refusal("S\ts2\t", &format!("S\t{name}\t"));
        assert!(
            error.contains(&format!("segment {name} is not named s and a number")),
            "{error}"
        );
    }
    let error = refusal("S\ts7\t", "S\ts2\t");
    assert!(error.contains("segment s2 has two S lines"), "{error}");
}

// c#1#ctg over s1 and s2, 5 kb each: 3 kb inserted at 5 kb, of which contig
// 6,000 to 7,500 is N, and 200 bp deleted at 8 kb of path, far from any N
fn with_gaps(strand: char, turned: bool, bed: &str) -> (Output, Vec<String>) {
    let dir = scratch();
    let write = |name: &str, text: String| {
        let path = dir.join(name);
        fs::write(&path, text).unwrap();
        path.to_str().unwrap().to_string()
    };
    let segment = |id: u8, at: usize| {
        let bases = "A".repeat(5000);
        format!("S\ts{id}\t{bases}\tLN:i:5000\tSN:Z:ref#1#chr\tSO:i:{at}\tSR:i:0\n")
    };
    let rgfa = write(
        "g.rgfa",
        segment(1, 0) + &segment(2, 5000) + "L\ts1\t+\ts2\t+\t0M\n",
    );
    let (path, cigar) = if turned {
        ("<s2<s1", "1800M200D3000M3000I5000M")
    } else {
        (">s1>s2", "5000M3000I3000M200D1800M")
    };
    let gaf = write(
        "c.gaf",
        format!(
            "c#1#ctg\t12800\t0\t12800\t{strand}\t{path}\t10000\t0\t10000\t9800\t13000\t60\ttp:A:P\tcg:Z:{cigar}\n"
        ),
    );
    let (bed, out) = (write("n.bed", bed.into()), dir.join("out.gfa.gz"));
    let output = Command::new(BINARY)
        .args(["from-gaf", &rgfa, &gaf, "--gaps", &bed, "-o"])
        .arg(&out)
        .output()
        .unwrap();
    let mut text = String::new();
    if output.status.success() {
        MultiGzDecoder::new(fs::File::open(&out).unwrap())
            .read_to_string(&mut text)
            .unwrap();
    }
    fs::remove_dir_all(&dir).unwrap();
    let walks = text
        .lines()
        .filter(|line| line.starts_with("W\tc") || line.contains("\t*\t"))
        .map(String::from)
        .collect();
    (output, walks)
}

#[test]
fn a_walk_stops_at_a_run_of_n_an_indel_lies_beside() {
    let (output, lines) = with_gaps('+', false, "c#1#ctg\t6000\t7500\n");
    // the insertion is no segment, and the deletion far from the N still a link
    assert_eq!(
        lines,
        [
            "W\tc\t1\tctg\t0\t5000\t>1",
            "W\tc\t1\tctg\t8000\t12800\t>2>4",
        ]
    );
    assert!(String::from_utf8_lossy(&output.stderr).contains("stops at runs of N: 1"));
}

#[test]
fn the_other_strand_of_a_turned_path_stops_at_the_same_run_of_n() {
    let bed = "c#1#ctg\t6000\t7500\n";
    assert_eq!(with_gaps('-', true, bed).1, with_gaps('+', false, bed).1);
}

#[test]
fn a_walk_that_runs_backwards_stops_at_a_run_of_n() {
    // from the contig's start the deletion is at 1800 and the insertion at 4800-7800
    for (strand, turned) in [('+', true), ('-', false)] {
        assert_eq!(
            with_gaps(strand, turned, "c#1#ctg\t6000\t7500\n").1,
            [
                "W\tc\t1\tctg\t0\t4800\t<4<2",
                "W\tc\t1\tctg\t7800\t12800\t<1",
            ]
        );
    }
}

#[test]
fn runs_of_n_either_side_of_an_indel_are_one_stop() {
    let (output, lines) = with_gaps(
        '+',
        false,
        "c#1#ctg\t8900\t9100\nc#1#ctg\t4100\t4200\nc#1#ctg\t12000\t12100\n",
    );
    // the last run lies beside the deletion, 11000, and takes a stop of its own
    assert_eq!(
        lines,
        [
            "W\tc\t1\tctg\t0\t4100\t>1",
            "W\tc\t1\tctg\t9100\t11000\t>4",
            "W\tc\t1\tctg\t12100\t12800\t>6",
        ]
    );
    assert!(String::from_utf8_lossy(&output.stderr).contains("stops at runs of N: 2"));
}

#[test]
fn a_run_of_n_past_the_alignment_stops_no_walk() {
    // over 1 kb from the deletion at 11000
    let (_, lines) = with_gaps('+', false, "c#1#ctg\t13300\t14000\n");
    assert!(
        lines[1].starts_with("W\tc\t1\tctg\t0\t12800\t"),
        "{lines:?}"
    );
}

#[test]
fn a_run_of_n_far_from_every_indel_stops_no_walk() {
    let whole = with_gaps('+', false, "c#1#ctg\t100\t200\n").1;
    assert_eq!(whole.len(), 2, "{whole:?}");
    assert!(whole[0].contains("LN:i:3000"), "{whole:?}");
    assert!(
        whole[1].starts_with("W\tc\t1\tctg\t0\t12800\t"),
        "{whole:?}"
    );
}

#[test]
fn gaps_that_name_no_contig_of_the_gafs_are_refused() {
    let (output, _) = with_gaps('+', false, "chr19\t6000\t7500\n");
    assert!(!output.status.success());
    assert!(String::from_utf8_lossy(&output.stderr).contains("names no contig of the GAFs"));
}

#[test]
fn a_gap_file_with_no_gap_is_refused() {
    let (output, _) = with_gaps('+', false, "");
    assert!(!output.status.success());
    assert!(String::from_utf8_lossy(&output.stderr).contains("holds no run of N"));
}

#[test]
fn no_alignment_of_a_contig_keeps_what_a_stop_leaves_out() {
    // The insertion is at 5000-8000 of the first alignment. The second starts at 8010,
    // between it and the run of N
    let dir = scratch();
    let path = |name: &str| dir.join(name).to_str().unwrap().to_string();
    let bases = "A".repeat(5000);
    let segment = |id: u8, at: usize| {
        format!("S\ts{id}\t{bases}\tLN:i:5000\tSN:Z:ref#1#chr\tSO:i:{at}\tSR:i:0\n")
    };
    fs::write(
        path("g.rgfa"),
        segment(1, 0) + &segment(2, 5000) + "L\ts1\t+\ts2\t+\t0M\n",
    )
    .unwrap();
    fs::write(
        path("c.gaf"),
        "c#1#ctg\t12000\t0\t8010\t+\t>s1>s2\t10000\t0\t5010\t5010\t8010\t60\ttp:A:P\tcg:Z:5000M3000I10M\n\
         c#1#ctg\t12000\t8010\t12000\t+\t>s1>s2\t10000\t5010\t9000\t3990\t3990\t60\ttp:A:P\tcg:Z:3990M\n",
    )
    .unwrap();
    fs::write(path("n.bed"), "c#1#ctg\t8500\t8600\n").unwrap();
    let out = path("out.gfa.gz");
    let output = Command::new(BINARY)
        .args(["from-gaf", &path("g.rgfa"), &path("c.gaf"), "--gaps"])
        .args([&path("n.bed"), "-o", &out])
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    let mut text = String::new();
    MultiGzDecoder::new(fs::File::open(&out).unwrap())
        .read_to_string(&mut text)
        .unwrap();
    fs::remove_dir_all(&dir).unwrap();
    let spans: Vec<_> = text
        .lines()
        .filter_map(|line| line.strip_prefix("W\tc\t1\tctg\t"))
        .map(|line| line.rsplit_once('\t').unwrap().0)
        .collect();
    assert_eq!(spans, ["0\t5000", "8600\t12000"]);
}

// `gfa-to-tabix coarse`: what a coarse file holds, read back row by row, and what it
// refuses. The rule itself is tested in src/simplify.rs, and scripts/coarse-fuzz.sh
// holds the coarse files of random graphs to their walk files, with scripts/check-coarse.py

use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Output};
use std::sync::atomic::{AtomicUsize, Ordering};

use flate2::read::MultiGzDecoder;

fn scratch() -> PathBuf {
    static RUNS: AtomicUsize = AtomicUsize::new(0);
    let dir = std::env::temp_dir().join(format!(
        "gfa-to-tabix-coarse-{}-{}",
        std::process::id(),
        RUNS.fetch_add(1, Ordering::Relaxed)
    ));
    fs::create_dir_all(&dir).unwrap();
    dir
}

fn tool() -> Command {
    Command::new(env!("CARGO_BIN_EXE_gfa-to-tabix"))
}

fn walk_file(dir: &Path, gfa: &str, args: &[&str]) -> String {
    let input = dir.join("g.gfa");
    fs::write(&input, gfa).unwrap();
    let output = tool()
        .arg(&input)
        .arg("-o")
        .arg(dir.join("w"))
        .args(["--walks", "--refs", "REF"])
        .args(args)
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    dir.join("w.REF.walks.gz").to_str().unwrap().to_string()
}

// Run on a walk file whose assemblies have no gap, by an empty list of them
fn coarse(walks: &str) -> Output {
    let none = format!("{walks}.none.bed");
    fs::write(&none, "").unwrap();
    tool()
        .args(["coarse", walks, "--gaps", &none])
        .output()
        .unwrap()
}

fn text(path: &str) -> String {
    let mut text = String::new();
    MultiGzDecoder::new(fs::read(path).unwrap().as_slice())
        .read_to_string(&mut text)
        .unwrap();
    text
}

fn written(walks: &str) -> String {
    let output = coarse(walks);
    assert!(output.status.success(), "{output:?}");
    text(&format!("{walks}.coarse.gz"))
}

// A reference of ten 5 kb nodes, 1 to 10, and what `more` adds
fn graph(more: &[&str]) -> String {
    let mut gfa = String::from("H\tVN:Z:1.1\n");
    for id in 1..=10 {
        gfa.push_str(&format!("S\t{id}\t*\tLN:i:5000\n"));
    }
    let steps: String = (1..=10).map(|id| format!(">{id}")).collect();
    gfa.push_str(&format!("W\tREF\t0\tc\t0\t50000\t{steps}\n"));
    for line in more {
        gfa.push_str(&line.replace(' ', "\t"));
        gfa.push('\n');
    }
    gfa
}

// The bp of each node off the reference, by the lengths `nodes` rows state
fn own(text: &str) -> Vec<u64> {
    let mut lengths: Vec<u64> = text
        .lines()
        .filter(|l| l.split('\t').nth(3) == Some("nodes"))
        .flat_map(|l| l.split('\t').nth(5).unwrap().split(','))
        .map(|n| n.parse().unwrap())
        .collect();
    lengths.sort_unstable();
    lengths
}

// Its first word is its own, so that a reader of walk files refuses it, and it names
// its floor, graph-fold's 50 bp and the walk file it is of
#[test]
fn a_coarse_file_is_no_walk_file() {
    let dir = scratch();
    let walks = walk_file(
        &dir,
        &graph(&["W A 1 a 0 50000 >1>2>3>4>5>6>7>8>9>10"]),
        &[],
    );
    let first = written(&walks).lines().next().unwrap().to_string();
    let events = tool().args(["events", &walks]).output().unwrap();
    assert!(events.status.success());
    let paired = text(&format!("{walks}.events.gz"));
    let hash = paired
        .lines()
        .next()
        .unwrap()
        .split("walks:Z:")
        .nth(1)
        .unwrap();
    assert_eq!(
        first,
        format!(
            "#coarse-walks\trows:i:8\ttile:i:65536\trevisited:i:0\tfloor:i:1000\tapart:i:50\tnRuns:i:0\twalks:Z:{hash}\tleftout:i:0"
        )
    );
    for command in ["events", "coarse"] {
        let output = tool()
            .args([command, &format!("{walks}.coarse.gz")])
            .output()
            .unwrap();
        let error = String::from_utf8_lossy(&output.stderr).into_owned();
        assert!(
            !output.status.success() && error.contains("not a walk file"),
            "{error}"
        );
    }
}

// A change of 1 kb stays, and smaller ones go, their bp made up for by a pad under 1 kb
#[test]
fn small_changes_go_where_they_stand_alone() {
    let dir = scratch();
    let walks = walk_file(
        &dir,
        &graph(&[
            "S 20 * LN:i:1000",
            "S 21 * LN:i:300",
            "S 22 * LN:i:300",
            "S 23 * LN:i:600",
            "S 24 * LN:i:600",
            "W A 1 a 0 51000 >1>2>20>3>4>5>6>7>8>9>10",
            "W B 1 b 0 50600 >1>2>21>3>4>22>5>6>7>8>9>10",
            "W D 1 d 0 51200 >1>2>23>3>4>24>5>6>7>8>9>10",
        ]),
        &[],
    );
    // B's two insertions of 300 are one pad of 600 at the second. D's of 600 would come to
    // 1,200, so each has its own, and the second is B's too, of a length at one place
    assert_eq!(own(&written(&walks)), [600, 600, 1000]);
}

// What a line has past its last step on the reference, and before its first, is whole
#[test]
fn own_sequence_at_a_lines_ends_is_kept() {
    let dir = scratch();
    let walks = walk_file(
        &dir,
        &graph(&[
            "S 30 * LN:i:7000",
            "S 31 * LN:i:9000",
            "W A 1 a 100 66100 >30>1>2>3>4>5>6>7>8>9>10>31",
        ]),
        &[],
    );
    let text = written(&walks);
    assert_eq!(own(&text), [7000, 9000]);
    let rows: Vec<Vec<&str>> = text
        .lines()
        .map(|l| l.split('\t').collect())
        .filter(|c: &Vec<&str>| c.get(3) == Some(&"walk"))
        .collect();
    assert_eq!(
        (rows[0][4], rows[0][5], rows[0][6]),
        ("A#1#a", "100", "100")
    );
}

// A window over any base reads a node of the reference, and draws the whole of it. Where the
// walk file's own node is long, so is this one
#[test]
fn no_merged_node_is_long() {
    let dir = scratch();
    let walks = walk_file(
        &dir,
        &graph(&["W A 1 a 0 50000 >1>2>3>4>5>6>7>8>9>10"]),
        &[],
    );
    let text = written(&walks);
    let row = text
        .lines()
        .find(|l| l.split('\t').nth(3) == Some("ref"))
        .unwrap();
    let lengths: Vec<u64> = row
        .split('\t')
        .nth(10)
        .unwrap()
        .split(',')
        .map(|n| n.parse().unwrap())
        .collect();
    assert_eq!(lengths.iter().sum::<u64>(), 50_000);
    assert!(lengths.iter().all(|&l| l <= 8192), "{lengths:?}");
}

// A window's reader joins a walk's parts within the tiles it reads, so both files have to have
// the same: nodes of 700 bp, of which the first from 65,536 on is at 65,800
#[test]
fn a_tile_starts_where_the_walk_files_does() {
    let mut gfa = String::new();
    let mut steps = String::new();
    for id in 1..=300 {
        gfa += &format!("S\t{id}\t*\tLN:i:700\n");
        steps += &format!(">{id}");
    }
    gfa += &format!("W\tREF\t0\tc\t0\t210000\t{steps}\nW\tA\t1\ta\t0\t210000\t{steps}\n");
    let walks = walk_file(&scratch(), &gfa, &[]);
    let tiles = |text: &str| -> Vec<String> {
        text.lines()
            .filter(|l| l.starts_with("#unit") && l.split('\t').nth(4) == Some("tile"))
            .map(str::to_string)
            .collect()
    };
    let wanted = tiles(&text(&walks));
    assert_eq!(wanted.len(), 4);
    assert!(wanted[1].contains("\t65800\t"), "{wanted:?}");
    assert_eq!(tiles(&written(&walks)), wanted);
}

// One insertion several haplotypes have is one node, read either way round
#[test]
fn an_insertion_haplotypes_share_is_one_node() {
    let dir = scratch();
    let walks = walk_file(
        &dir,
        &graph(&[
            "S 20 * LN:i:3000",
            "W A 1 a 0 53000 >1>2>20>3>4>5>6>7>8>9>10",
            "W B 1 b 0 53000 <10<9<8<7<6<5<4<3<20<2<1",
        ]),
        &[],
    );
    let text = written(&walks);
    assert_eq!(own(&text), [3000]);
    let routes = text
        .lines()
        .filter(|l| l.split('\t').nth(3) == Some("route"));
    assert_eq!(routes.count(), 1);
}

#[test]
fn a_walk_file_it_cannot_carry_whole_is_refused() {
    let revisits = "S\t1\t*\tLN:i:5000\nS\t2\t*\tLN:i:5000\n\
                    W\tREF\t0\tc\t0\t15000\t>1>2>1\nW\tA\t1\ta\t0\t10000\t>1>2\n";
    let hole = "S\t1\t*\tLN:i:5000\nS\t2\t*\tLN:i:5000\nW\tREF\t0\tc\t0\t5000\t>1\n\
                W\tREF\t0\tc\t9000\t14000\t>2\nW\tA\t1\ta\t0\t10000\t>1>2\n";
    for (gfa, why) in [(revisits, "revisited:i:0"), (hole, "hole")] {
        let dir = scratch();
        let walks = walk_file(&dir, gfa, &[]);
        let output = coarse(&walks);
        let error = String::from_utf8_lossy(&output.stderr).into_owned();
        assert!(!output.status.success() && error.contains(why), "{error}");
        assert!(!Path::new(&format!("{walks}.coarse.gz")).exists());
    }
}

#[test]
fn ids_with_no_room_above_them_and_a_floor_too_high_are_refused() {
    let gfa = "S\t2147483645\t*\tLN:i:5000\nS\t2147483646\t*\tLN:i:5000\n\
               W\tREF\t0\tc\t0\t10000\t>2147483645>2147483646\n\
               W\tA\t1\ta\t0\t5000\t>2147483645\n";
    let walks = walk_file(&scratch(), gfa, &[]);
    let error = String::from_utf8(coarse(&walks).stderr).unwrap();
    assert!(
        error.contains("its greatest node id is 2147483646"),
        "{error}"
    );
    let below = u64::MAX.to_string();
    let output = tool()
        .args(["coarse", &walks, "--below", &below])
        .output()
        .unwrap();
    let error = String::from_utf8(output.stderr).unwrap();
    assert!(
        !output.status.success() && error.contains("under 2^63"),
        "{error}"
    );
    assert!(!Path::new(&format!("{walks}.coarse.gz")).exists());
}

// Rows, without what the first line and the tables say of the bytes
fn rows(text: &str) -> Vec<&str> {
    text.lines()
        .filter(|l| !l.starts_with("#coarse-walks\t") && !l.starts_with("#entry\t"))
        .collect()
}

// A graph whose assemblies have gaps of 100 N: A's is in place of 20 kb of reference, and
// F's, node 91, skips none and has an insertion of 250 bp 30 kb after it. D has the 20 kb
// skipped with no N. 95 is the greatest id, and no gap
fn gapped() -> (String, &'static str) {
    let gfa = graph(&[
        "S 90 * LN:i:100",
        "S 91 * LN:i:100",
        "S 92 * LN:i:40",
        "S 95 * LN:i:250",
        "W A 1 a 0 30100 >1>2>90>7>8>9>10",
        "W D 1 d 0 30040 >1>2>92>7>8>9>10",
        "W F 1 f 0 50350 >1>2>91>3>4>5>6>7>8>95>9>10",
    ]);
    (
        gfa,
        "A#1#a\t10000\t10100\nF#1#f\t10000\t10050\nF#1#f\t10050\t10100\n",
    )
}

// The coarse file of `gapped`, whose list is given to `coarse`
fn listed(dir: &Path) -> (String, String) {
    let (gfa, list) = gapped();
    let walks = walk_file(dir, &gfa, &[]);
    let bed = dir.join("n.bed");
    fs::write(&bed, list).unwrap();
    let output = tool()
        .args(["coarse", &walks, "-o"])
        .arg(dir.join("listed"))
        .arg("--gaps")
        .arg(&bed)
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    assert!(!Path::new(&format!("{walks}.coarse.gz")).exists());
    (
        text(dir.join("listed.coarse.gz").to_str().unwrap()),
        bed.to_str().unwrap().to_string(),
    )
}

// A line ends at a gap before its changes are taken out. The other way round F's 100 bp
// would be made up for at its insertion, 350 bp, and the segment at 10,000 on F would be one
// of the reference's
#[test]
fn a_line_ends_at_a_gap_before_it_is_simplified() {
    let (text, _) = listed(&scratch());
    assert!(text.lines().next().unwrap().contains("\tnRuns:i:2\t"));
    assert_eq!(own(&text), [40, 250]);
    let mut departures: Vec<String> = rows(&text)
        .iter()
        .map(|l| l.split('\t').collect::<Vec<_>>())
        .filter(|c| c.get(3) == Some(&"departure"))
        .map(|c| [&c[4..10], &c[11..13], &c[15..]].concat().join(" "))
        .collect();
    departures.sort_unstable();
    assert_eq!(
        departures,
        [
            "A#1#a 10000 100 100 10000 + 30000 + nBp:i:100",
            "F#1#f 10000 100 100 10000 + 10000 + nBp:i:100",
        ]
    );
    let mut lines: Vec<(&str, &str)> = rows(&text)
        .iter()
        .map(|l| l.split('\t').collect::<Vec<_>>())
        .filter(|c| c.get(3) == Some(&"walk"))
        .map(|c| (c[4], c[5]))
        .collect();
    lines.sort_unstable();
    assert_eq!(
        lines,
        [
            ("A#1#a", "0"),
            ("A#1#a", "10100"),
            ("D#1#d", "0"),
            ("F#1#f", "0"),
            ("F#1#f", "10100"),
        ]
    );
}

// A walk file built with the list has its gaps already, and its coarse file is the same
#[test]
fn a_list_given_late_makes_the_same_coarse_file() {
    let dir = scratch();
    let (late, bed) = listed(&dir);
    let built = scratch();
    let walks = walk_file(&built, &gapped().0, &["--gaps", &bed]);
    let output = tool().args(["coarse", &walks]).output().unwrap();
    assert!(output.status.success(), "{output:?}");
    let early = text(&format!("{walks}.coarse.gz"));
    assert!(early.lines().next().unwrap().contains("\tnRuns:i:2\t"));
    assert_eq!(rows(&early), rows(&late));
}

#[test]
fn a_coarse_file_states_its_gaps_or_is_refused() {
    let dir = scratch();
    let (_, bed) = listed(&dir);
    let refused = |args: &[&str], why: &str| {
        let output = tool().arg("coarse").args(args).output().unwrap();
        let error = String::from_utf8_lossy(&output.stderr).into_owned();
        assert!(!output.status.success() && error.contains(why), "{error}");
        assert!(!Path::new(&format!("{}.coarse.gz", args[0])).exists());
    };
    // no list anywhere, one that names none of its contigs, and one that is not the list the
    // walk file was built with
    let walks = dir.join("w.REF.walks.gz").to_str().unwrap().to_string();
    refused(&[&walks], "Give the list with --gaps");
    let other = dir.join("other.bed").to_str().unwrap().to_string();
    fs::write(&other, "chr1\t10\t20\n").unwrap();
    refused(&[&walks, "--gaps", &other], "names no contig");
    let built = walk_file(&scratch(), &gapped().0, &["--gaps", &bed]);
    refused(&[&built, "--gaps", &other], "states nRuns:i:2, and ");
    let empty = dir.join("empty.bed").to_str().unwrap().to_string();
    fs::write(&empty, "").unwrap();
    refused(&[&built, "--gaps", &empty], "has 0 runs of N");
    // an empty list says there are none
    let text = written(&walks);
    assert!(text.lines().next().unwrap().contains("\tnRuns:i:0\t"));
    assert_eq!(own(&text), [40, 100, 350]);
}

fn bytes(path: &str) -> [Vec<u8>; 2] {
    ["", ".idx"].map(|s| fs::read(format!("{path}{s}")).unwrap())
}

// The list a walk file was built with ends none of its lines that the walk file did not
#[test]
fn a_marked_walk_files_own_list_changes_nothing() {
    let dir = scratch();
    let (_, bed) = listed(&dir);
    let walks = walk_file(&scratch(), &gapped().0, &["--gaps", &bed]);
    for (name, args) in [("without", &[][..]), ("with", &["--gaps", &bed][..])] {
        let output = tool()
            .args(["coarse", &walks, "-o"])
            .arg(dir.join(name))
            .args(args)
            .output()
            .unwrap();
        assert!(output.status.success(), "{output:?}");
    }
    let [without, with] = ["without", "with"]
        .map(|name| bytes(dir.join(format!("{name}.coarse.gz")).to_str().unwrap()));
    assert_eq!(without, with);
}

// 6.7.0 stated nRuns:i: and ended no line at a gap inside it. The file is what it wrote, with
// the list `A#1#a 10000 10100`, of a reference of 10, 20 and 10 kb and A's walk >1>90>3, 90 a
// gap of 100 bp. Its coarse file has a deletion there, as it has, or a gap where the list is given
#[test]
fn a_marked_walk_file_can_lack_the_gaps_inside_its_lines() {
    let dir = scratch();
    let walks = dir.join("w.walks.gz").to_str().unwrap().to_string();
    for s in ["", ".idx"] {
        fs::copy(
            format!("tests/data/gaps-marked-6.7.0.REF.walks.gz{s}"),
            format!("{walks}{s}"),
        )
        .unwrap();
    }
    let bed = dir.join("n.bed");
    fs::write(&bed, "A#1#a\t10000\t10100\n").unwrap();
    let made = |args: &[&str]| {
        let output = tool().args(["coarse", &walks]).args(args).output().unwrap();
        assert!(output.status.success(), "{output:?}");
        text(&format!("{walks}.coarse.gz"))
    };
    let without = made(&[]);
    assert!(without.contains("\tnRuns:i:1\t") && !without.contains("\tdeparture\t"));
    assert_eq!(own(&without), [100]);
    let with = made(&["--gaps", bed.to_str().unwrap()]);
    assert!(with.contains("\tnRuns:i:1\t"));
    assert_eq!(
        crossings(&with),
        ["REF#0#c A#1#a 10000 100 100 10000 + 30000 + nBp:i:100"]
    );
}

// Each departure row's sequence, path, start, own, missing, leave, rejoin and nBp
fn crossings(text: &str) -> Vec<String> {
    let mut out: Vec<String> = rows(text)
        .iter()
        .map(|l| l.split('\t').collect::<Vec<_>>())
        .filter(|c| c.get(3) == Some(&"departure"))
        .map(|c| {
            [&c[..1], &c[4..10], &c[11..13], &c[15..]]
                .concat()
                .join(" ")
        })
        .collect();
    out.sort_unstable();
    out.dedup();
    out
}

// A contig whose lines take turns on two sequences has a departure on each over breaks of
// both, and no other row says how many bases are missing at one break. Each departure's are
// the walk file's
#[test]
fn departures_over_each_other_keep_their_missing_bases() {
    let steps = |ids: [u32; 5]| -> String { ids.iter().map(|id| format!(">{id}")).collect() };
    let mut second = String::new();
    for id in 11..=15 {
        second.push_str(&format!("S\t{id}\t*\tLN:i:5000\n"));
    }
    second.push_str(&format!(
        "W\tREF\t0\td\t0\t25000\t{}",
        steps([11, 12, 13, 14, 15])
    ));
    let c_of = |sequence: &str, rest: &str| format!("REF#0#{sequence} A#1#a {rest}");
    for (lines, list, wanted) in [
        // c, a line on no reference, d, a gap, c, d: the gap is between the second and the
        // third, and the left-out line's bases are at the first break
        (
            &[
                "S 90 * LN:i:100",
                "W A 1 a 0 5000 >1",
                "W A 1 a 5000 5100 >90",
                "W A 1 a 5100 10100 >11",
                "W A 1 a 10200 15200 >4",
                "W A 1 a 15200 20200 >14",
            ][..],
            "A#1#a\t10100\t10200\n",
            [
                c_of("c", "5000 5200 100 5000 + 15000 + nBp:i:100"),
                c_of("d", "10100 5100 100 5000 + 15000 + nBp:i:100"),
            ],
        ),
        // d, c, c, d, c: 100 bp missing at two breaks, and only the second has N
        (
            &[
                "W A 1 a 0 5000 >11",
                "W A 1 a 5000 10000 >1",
                "W A 1 a 10000 15000 >2",
                "W A 1 a 15100 20100 >14",
                "W A 1 a 20200 25200 >5",
            ][..],
            "A#1#a\t20100\t20200\n",
            [
                c_of("c", "15000 5200 200 10000 + 20000 + nBp:i:100"),
                c_of("d", "5000 10100 100 5000 + 15000 +"),
            ],
        ),
    ] {
        let gfa = graph(lines) + &second;
        let dir = scratch();
        let bed = dir.join("n.bed").to_str().unwrap().to_string();
        fs::write(&bed, list).unwrap();
        // the list given late, given to --walks, and none
        let late = walk_file(&dir, &gfa, &[]);
        let built = walk_file(&scratch(), &gfa, &["--gaps", &bed]);
        for (walks, args) in [(&late, &["--gaps", &bed][..]), (&built, &[][..])] {
            let output = tool().args(["coarse", walks]).args(args).output().unwrap();
            assert!(output.status.success(), "{output:?}");
            assert_eq!(crossings(&text(&format!("{walks}.coarse.gz"))), wanted);
        }
        let unmarked = wanted.map(|row| row.replace(" nBp:i:100", ""));
        assert_eq!(crossings(&written(&late)), unmarked);
    }
}

// A small change stays where it was beside a node that the walk comes back to. No other
// check sees it move: the marks and the changes of 1 kb are the same either way
#[test]
fn a_small_insertion_beside_a_revisited_node_stays() {
    let graph = |walk: &str| {
        let mut gfa = String::new();
        for (id, bp) in [(1, 5000), (2, 600), (3, 20), (4, 5000), (5, 5000), (9, 500)] {
            gfa.push_str(&format!("S\t{id}\t*\tLN:i:{bp}\n"));
        }
        gfa + &format!("W\tREF\t0\tc\t0\t15620\t>1>2>3>4>5\nW\tA\t1\ta\t0\t16720\t{walk}\n")
    };
    // before 4, within 50 bp of where the walk turned back, and before 5
    for (walk, route) in [
        (">1>2>2>3>9>4>5", "route\t2\t6\t-4"),
        (">1>2>2>3>4>9>5", "route\t2\t4\t-2"),
    ] {
        let text = written(&walk_file(&scratch(), &graph(walk), &[]));
        assert_eq!(own(&text), [500]);
        let last = rows(&text)
            .into_iter()
            .rfind(|l| l.split('\t').nth(3) == Some("route"))
            .unwrap();
        assert!(last.ends_with(route), "{walk}: {text}");
    }
}

// The bases between two of a contig's lines that are on a line which reaches no reference
// are the contig's own, and only the rest are missing. The N among those stay counted
#[test]
fn a_line_off_the_reference_is_not_missing() {
    let more = [
        "S 90 * LN:i:3000",
        "W A 1 a 0 10000 >1>2",
        "W A 1 a 10500 13500 >90",
        "W A 1 a 14000 29000 >3>4>5",
    ];
    let bed = "A#1#a\t10100\t10150\nA#1#a\t13600\t13900\n";
    let departure = |text: &str| -> String {
        let row = rows(text)
            .into_iter()
            .find(|l| l.contains("\tdeparture\t"))
            .unwrap()
            .to_string();
        let c: Vec<&str> = row.split('\t').collect();
        [&c[4..8], &c[15..]].concat().join(" ")
    };
    let (late, built) = (scratch(), scratch());
    let list = late.join("n.bed");
    fs::write(&list, bed).unwrap();
    let list = list.to_str().unwrap();
    for (dir, walks_args, args) in [
        (&late, &[][..], &["--gaps", list][..]),
        (&built, &["--gaps", list][..], &[][..]),
    ] {
        let walks = walk_file(dir, &graph(&more), walks_args);
        let output = tool().args(["coarse", &walks]).args(args).output().unwrap();
        assert!(output.status.success(), "{output:?}");
        let text = text(&format!("{walks}.coarse.gz"));
        assert_eq!(departure(&text), "A#1#a 10000 4000 1000 nBp:i:350");
        assert!(text.lines().next().unwrap().ends_with("\tleftout:i:1"));
    }
}

// A departure over a line on another sequence states the missing bases on either side of
// that line as one count, and all of them are missing here too
#[test]
fn a_departure_over_another_sequence_keeps_its_missing_bases() {
    let walks = walk_file(
        &scratch(),
        &graph(&[
            "S 50 * LN:i:5000",
            "W REF 0 d 0 5000 >50",
            "W A 1 a 0 10000 >1>2",
            "W A 1 a 10500 15500 >50",
            "W A 1 a 16200 31200 >3>4>5",
        ]),
        &[],
    );
    let text = written(&walks);
    let row = rows(&text)
        .into_iter()
        .find(|l| l.contains("\tdeparture\t"))
        .unwrap();
    assert_eq!(
        row.split('\t').collect::<Vec<_>>()[4..8],
        ["A#1#a", "10000", "6200", "1200"]
    );
}

// The walk file's tiles and what it abridged are in none of the rows
#[test]
fn a_walk_files_tiles_make_no_difference() {
    let texts = [&["--tile", "2000", "--abridge-bytes", "1"][..], &[]].map(|args| {
        let walks = walk_file(&scratch(), &gapped().0, args);
        written(&walks)
    });
    assert!(
        texts[0]
            .lines()
            .next()
            .unwrap()
            .contains("\ttile:i:65536\t")
    );
    assert_eq!(rows(&texts[0]), rows(&texts[1]));
}

#[test]
fn a_coarse_file_is_the_same_bytes_at_1_and_8_threads() {
    let dir = scratch();
    let more: Vec<String> = (0..40)
        .map(|h| {
            let steps: String = (1..=10)
                .filter(|id| (id + h) % (h % 7 + 3) != 0 || *id == 1)
                .map(|id| format!(">{id}"))
                .collect();
            let bp = 5000 * steps.matches('>').count();
            format!("W H{h} 1 h 0 {bp} {steps}")
        })
        .collect();
    let more: Vec<&str> = more.iter().map(String::as_str).collect();
    let walks = walk_file(&dir, &graph(&more), &["--tile", "2000"]);
    fs::write(dir.join("none.bed"), "").unwrap();
    let bytes = |cpus: &str| {
        let output = Command::new("taskset")
            .args([
                "-c",
                cpus,
                env!("CARGO_BIN_EXE_gfa-to-tabix"),
                "coarse",
                &walks,
                "--gaps",
            ])
            .arg(dir.join("none.bed"))
            .output()
            .unwrap();
        assert!(output.status.success(), "{output:?}");
        ["", ".idx"].map(|s| fs::read(format!("{walks}.coarse.gz{s}")).unwrap())
    };
    let cpus = std::thread::available_parallelism().map_or(1, |n| n.get());
    assert_eq!(bytes("0"), bytes(&format!("0-{}", (cpus - 1).min(7))));
}

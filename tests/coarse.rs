// `gfa-to-tabix coarse`: what a coarse file holds, read back row by row, and what it
// refuses. The rule itself is tested in src/simplify.rs, and that a coarse file has
// its walk file's events in scripts/coarse-fuzz.sh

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

fn coarse(walks: &str) -> Output {
    tool().args(["coarse", walks]).output().unwrap()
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
            "#coarse-walks\trows:i:8\ttile:i:65536\trevisited:i:0\tfloor:i:1000\tapart:i:50\twalks:Z:{hash}\tleftout:i:0"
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

// A window over any base reads a node of the reference, and draws the whole of it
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
    let bytes = |cpus: &str| {
        let output = Command::new("taskset")
            .args([
                "-c",
                cpus,
                env!("CARGO_BIN_EXE_gfa-to-tabix"),
                "coarse",
                &walks,
            ])
            .output()
            .unwrap();
        assert!(output.status.success(), "{output:?}");
        ["", ".idx"].map(|s| fs::read(format!("{walks}.coarse.gz{s}")).unwrap())
    };
    let cpus = std::thread::available_parallelism().map_or(1, |n| n.get());
    assert_eq!(bytes("0"), bytes(&format!("0-{}", (cpus - 1).min(7))));
}

// gfa-to-tabix gaps over small graphs, every run worked out by hand, and the walk
// files that take its list

use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Output};

use flate2::read::MultiGzDecoder;

fn scratch(name: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("gaps-{name}-{}", std::process::id()));
    fs::create_dir_all(&dir).unwrap();
    dir
}

fn run(args: &[&str]) -> Output {
    Command::new(env!("CARGO_BIN_EXE_gfa-to-tabix"))
        .args(args)
        .output()
        .unwrap()
}

// Lines with spaces for tabs, written to `name` in `dir`
fn write(dir: &Path, name: &str, lines: &[&str]) -> String {
    let path = dir.join(name);
    fs::write(&path, lines.join("\n").replace(' ', "\t") + "\n").unwrap();
    path.to_str().unwrap().to_string()
}

fn gunzip(path: &str) -> String {
    let mut text = String::new();
    MultiGzDecoder::new(fs::File::open(path).unwrap())
        .read_to_string(&mut text)
        .unwrap();
    text
}

const SEGMENTS: [&str; 5] = [
    "S 1 ACGTACGTAC",
    "S 2 ACNNNNNN",
    "S 3 nnnnNA",
    "S 4 NNNNNNNNN",
    "S 5 ACGTACGTAC",
];

#[test]
fn a_run_is_listed_by_where_its_path_has_it() {
    let dir = scratch("listed");
    // 2 then 3 hold 11 N in a row: on one line, read backwards, on a P line that starts at
    // 100, and with 2 at one line's end and 3 at the next's start. 4 has 9
    let gfa = [
        &SEGMENTS[..],
        &[
            "W a 1 c 5 29 >1>2>3",
            "W b 1 c 0 14 <3<2",
            "P e#1#c[100] 2+,3+ *",
            "W f 1 c 8 14 >3",
            "W f 1 c 0 8 >2",
            "W d 1 c 0 19 >4>1",
        ],
    ]
    .concat();
    let gfa = write(&dir, "g.gfa", &gfa);
    let list = "a#1#c\t17\t28\nb#1#c\t1\t12\ne#1#c\t102\t113\nf#1#c\t2\t13\n";
    let output = run(&["gaps", &gfa]);
    assert!(output.status.success(), "{output:?}");
    assert_eq!(String::from_utf8_lossy(&output.stdout), list);
    let bed = dir.join("gaps.bed");
    assert!(
        run(&["gaps", &gfa, "-o", bed.to_str().unwrap()])
            .status
            .success()
    );
    assert_eq!(fs::read_to_string(bed).unwrap(), list);
    fs::remove_dir_all(&dir).unwrap();
}

#[test]
fn a_path_before_its_segments_is_listed_once_they_are_read() {
    let dir = scratch("order");
    let path = "W a 1 c 0 24 >1>2>3";
    let gfa = write(&dir, "g.gfa", &[&[path], &SEGMENTS[..]].concat());
    let output = run(&["gaps", &gfa]);
    assert!(output.status.success(), "{output:?}");
    assert_eq!(String::from_utf8_lossy(&output.stdout), "a#1#c\t12\t23\n");
    // read once from a pipe, and visiting a segment that never comes
    let piped = Command::new(env!("CARGO_BIN_EXE_gfa-to-tabix"))
        .args(["gaps", "-"])
        .stdin(fs::File::open(&gfa).unwrap())
        .output()
        .unwrap();
    let lost = write(&dir, "lost.gfa", &["S 1 ACGT", "W a 1 c 0 14 >1>2"]);
    for (output, said) in [
        (
            piped,
            "visits segment 1, which has no S line before the path",
        ),
        (
            run(&["gaps", &lost]),
            "path a#1#c visits segment 2, which has no S line",
        ),
    ] {
        assert_eq!(output.status.code(), Some(1));
        let stderr = String::from_utf8_lossy(&output.stderr);
        assert!(stderr.contains(said), "{stderr}");
    }
    fs::remove_dir_all(&dir).unwrap();
}

// H has a gap in place of 5. `build` lists the graph's gaps itself, so its walk file is
// the one `--walks` writes from the list
#[test]
fn build_marks_the_gaps_its_graph_holds() {
    let dir = scratch("build");
    let gfa = [
        &["H VN:Z:1.1", "S 6 NNNNNNNNNNNN"],
        &SEGMENTS[..],
        &[
            "L 1 + 5 + 0M",
            "L 5 + 1 + 0M",
            "L 1 + 6 + 0M",
            "L 6 + 2 + 0M",
            "L 5 + 2 + 0M",
            "W R 0 chr 0 28 >1>5>2",
            "W H 1 h 0 30 >1>6>2",
        ],
    ]
    .concat();
    let at = |name: &str| dir.join(name).to_str().unwrap().to_string();
    // its paths first, as some tools write them, or last
    let mut paths_first = gfa.clone();
    paths_first.sort_by_key(|line| !line.starts_with('W'));
    let early = write(&dir, "early.gfa", &paths_first);
    let gfa = write(&dir, "g.gfa", &gfa);
    for (gfa, name) in [(&gfa, "built"), (&early, "early")] {
        let output = run(&["build", gfa, "--reference", "R", "-o", &at(name)]);
        assert!(output.status.success(), "{output:?}");
    }
    assert!(run(&["gaps", &gfa, "-o", &at("gaps.bed")]).status.success());
    let args = [
        "--walks",
        "--refs",
        "R",
        "--gaps",
        &at("gaps.bed"),
        "-o",
        &at("walks"),
    ];
    assert!(run(&[&[gfa.as_str()], &args[..]].concat()).status.success());
    let built = gunzip(&at("built.R.walks.gz"));
    assert_eq!(built, gunzip(&at("walks.R.walks.gz")));
    assert_eq!(built, gunzip(&at("early.R.walks.gz")));
    assert!(
        built.lines().next().unwrap().ends_with("\tnRuns:i:1") && built.contains("nBp:i:12"),
        "{built}"
    );
    fs::remove_dir_all(&dir).unwrap();
}

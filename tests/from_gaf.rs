// from-gaf.rgfa: ref#1#chr is s1 s2 s3 s4 s5 s6, 10 bp each; s7 is a 10 bp
// alternative to s3.
//
// from-gaf-a.gaf, contig a#1#ctg:
// - forward over >s1>s2>s7>s4>s5>s6 from path offset 5, query 20, with 3 bp
//   inserted in s2 and 2 bp deleted from s7: s1 is cut, so the rest lands at
//   25, each node at its CIGAR position
// - a secondary alignment, which adds nothing
// - forward over >s1>s2 at query 70: s1 overlaps the first walk and is left
//   out, so s2 alone lands at 80
//
// from-gaf-b.gaf:
// - b#1#ctg reverse over >s2>s3>s4>s5>s6 from query 60 to 1121, with 1011 bp
//   inserted inside s4: s4 drifts and is left out, and each side lands
//   flipped, s2 s3 at the contig's end
// - c#1#ctg forward over >s1>s2 with 1500 bp inserted between them: two walks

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
    assert_eq!(lines[1], "S\t1\tAAAAACCCCC");
    assert_eq!(lines[4], "S\t7\tGGGGGATTTT");
    assert_eq!(lines[8], "L\t1\t+\t2\t+\t0M");
    assert_eq!(
        &lines[15..],
        [
            "W\tref\t1\tchr\t0\t60\t>1>2>3>4>5>6",
            "W\ta\t1\tctg\t25\t75\t>2>7>4>5>6",
            "W\ta\t1\tctg\t80\t90\t>2",
            "W\tb\t1\tctg\t60\t80\t<6<5",
            "W\tb\t1\tctg\t1101\t1121\t<3<2",
            "W\tc\t1\tctg\t0\t10\t>1",
            "W\tc\t1\tctg\t1510\t1520\t>2",
        ]
    );
    assert_eq!(
        String::from_utf8_lossy(&output.stderr),
        "W lines: 6\n\
         nodes left out, length unlike the contig: 1\n\
         nodes left out, placed already or off the contig: 1\n"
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

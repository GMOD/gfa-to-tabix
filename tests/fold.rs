// fold.gfa: chr is b1 [0,100) b2 [110,200) b3 [200,300) b4 [300,400). The link
// b1 -> b2 skips 10 bp, and a1 is a 10 bp insertion beside it: both fold under
// 50. a2a and a2b are 60 bp each, contiguous, between b3 and b4: the 120 bp
// allele stays and merges into one segment named a2a. b2 and b3 join end to
// end with no other link between them, so they merge too, into b2.

use std::fs;
use std::io::Read;
use std::process::Command;

use flate2::read::MultiGzDecoder;

const BINARY: &str = env!("CARGO_BIN_EXE_gfa-to-tabix");

fn fold(fixture: &str, below: &str) -> (bool, String, String) {
    let dir = std::env::temp_dir().join(format!(
        "gfa-to-tabix-fold-{}-{fixture}-{below}",
        std::process::id()
    ));
    fs::create_dir_all(&dir).unwrap();
    let gfa = format!("{}/tests/data/{fixture}", env!("CARGO_MANIFEST_DIR"));
    let output = Command::new(BINARY)
        .args(["fold", &gfa, "--below", below, "--layout", "contig", "-o"])
        .arg(dir.join("out"))
        .output()
        .unwrap();
    let mut text = String::new();
    if let Ok(file) = fs::File::open(dir.join("out.graph.bed.gz")) {
        MultiGzDecoder::new(file).read_to_string(&mut text).unwrap();
        assert!(dir.join("out.graph.bed.gz.tbi").exists());
    }
    fs::remove_dir_all(&dir).unwrap();
    // the rows of one kind, without the kind column
    let rows = |kind: &str| -> String {
        text.lines()
            .filter(|line| !line.starts_with('#'))
            .map(|line| line.split('\t').collect::<Vec<_>>())
            .filter(|columns| columns[3] == kind)
            .map(|columns| [&columns[..3], &columns[4..]].concat().join("\t") + "\n")
            .collect()
    };
    let (segs, links) = (rows("N"), rows("L"));
    (output.status.success(), segs, links)
}

#[test]
fn small_alleles_and_skips_fold_and_a_big_allele_merges() {
    let (ok, segs, links) = fold("fold.gfa", "50");
    assert!(ok);
    assert_eq!(
        segs,
        "chr\t0\t100\tb1\t0\n\
         chr\t110\t300\tb2\t0\n\
         chr\t300\t400\tb4\t0\n\
         seqA\t2000\t2120\ta2a\t1\n"
    );
    assert!(!links.contains("a1"));
    assert!(!links.contains("a2b"));
    assert!(!links.contains("b1+\tb2+"));
    assert!(!links.contains("b3"));
    assert!(links.contains("b2+\ta2a+"));
    assert!(links.contains("b2+\tb4+"));
    assert!(links.contains("a2a+\tb4+"));
    assert_eq!(links.lines().count(), 6);
}

#[test]
fn a_small_threshold_keeps_the_small_allele() {
    let (ok, segs, _) = fold("fold.gfa", "5");
    assert!(ok);
    assert_eq!(segs.lines().count(), 5);
    assert!(segs.contains("a1\t1"));
}

#[test]
fn a_tagged_graph_folds_a_segment_its_reference_walk_reads_reversed_as_bandage_core_does() {
    let (ok, segs, links) = fold("fold-reversed-reference.gfa", "1000");
    assert!(ok);
    assert_eq!(segs, "R#0#chr\t0\t2100\t1\t0\n");
    assert_eq!(links, "");
    let (ok, _, links) = fold("fold-reversed-reference.gfa", "50");
    assert!(ok);
    assert!(links.contains("1+\t2+") && links.contains("2+\t3+"));
    assert!(!links.contains("2-"));
}

#[test]
fn below_is_required() {
    let output = Command::new(BINARY)
        .args(["fold", "x.gfa", "-o", "x"])
        .output()
        .unwrap();
    assert_eq!(output.status.code(), Some(2));
}

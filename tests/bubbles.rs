// A snarl VCF worked out by hand. Top level only, so the LV=1 record is out; an
// overlapping top-level record is dropped; an interior segment read both ways is
// an inversion; a one-traversal snarl needs --min-alleles 1.

use std::fs;
use std::io::Read;
use std::process::{Command, Output};

use flate2::read::MultiGzDecoder;

const BINARY: &str = env!("CARGO_BIN_EXE_gfa-to-tabix");

const VCF: &str = "##fileformat=VCFv4.2
#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO
K#1#c\t11\t>1>4\tACG\tA,ACGTT\t60\t.\tAT=>1>2>4,>1>3>4,>1>5>4;LV=0
K#1#c\t12\t>2>3\tC\tT\t60\t.\tAT=>2>3,>2>9>3;LV=1
K#1#c\t12\t>7>8\tC\tT\t60\t.\tAT=>7>8,>7>9>8;LV=0
K#1#c\t21\t>8>9\tA\tG\t60\t.\tAT=>8>10>9,>8<10>9;LV=0
K#1#c\t31\t>12>13\tA\tT\t60\t.\tAT=>12>13;LV=0
chr2\t5\t>1>2\tT\t.\t60\t.\tAT=>1>2,>1>3>2;LV=0
";

fn run(extra: &[&str]) -> (Output, String) {
    let dir = std::env::temp_dir().join(format!(
        "gfa-to-tabix-bubbles-{}-{}",
        std::process::id(),
        extra.len()
    ));
    fs::create_dir_all(&dir).unwrap();
    fs::write(dir.join("s.vcf"), VCF).unwrap();
    let output = Command::new(BINARY)
        .arg("bubbles")
        .arg("--snarls")
        .arg(dir.join("s.vcf"))
        .arg("-o")
        .arg(dir.join("out"))
        .args(extra)
        .output()
        .unwrap();
    let mut text = String::new();
    if let Ok(file) = fs::File::open(dir.join("out.bubbles.bed.gz")) {
        MultiGzDecoder::new(file).read_to_string(&mut text).unwrap();
        assert!(dir.join("out.bubbles.bed.gz.tbi").exists());
    }
    fs::remove_dir_all(&dir).unwrap();
    (output, text)
}

#[test]
fn top_level_snarls_become_bubble_rows() {
    let (output, text) = run(&[]);
    assert!(output.status.success());
    assert_eq!(
        text,
        "K#1#c\t10\t13\t5\t3\t0\t1\t5\t.\t.\t.\t1@10,4\n\
         K#1#c\t20\t21\t3\t2\t1\t1\t1\t.\t.\t.\t8@20,9\n\
         chr2\t4\t5\t3\t2\t0\t1\t1\t.\t.\t.\t1@4,2\n"
    );
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(stderr.contains("6 records, 5 top level, 3 bubbles"));
    assert!(stderr.contains("1 dropped as overlapping"));
}

#[test]
fn min_alleles_keeps_a_lone_traversal() {
    let (_, text) = run(&["--min-alleles", "1"]);
    assert!(text.contains("K#1#c\t30\t31\t2\t1\t0\t1\t1\t.\t.\t.\t12@30,13\n"));
}

#[test]
fn both_options_are_required() {
    let output = Command::new(BINARY)
        .args(["bubbles", "-o", "x"])
        .output()
        .unwrap();
    assert_eq!(output.status.code(), Some(2));
}

#[test]
fn a_record_at_pos_0_is_refused() {
    let dir =
        std::env::temp_dir().join(format!("gfa-to-tabix-bubbles-pos0-{}", std::process::id()));
    fs::create_dir_all(&dir).unwrap();
    fs::write(dir.join("s.vcf"), VCF.replace("K#1#c\t11\t", "K#1#c\t0\t")).unwrap();
    let output = Command::new(BINARY)
        .arg("bubbles")
        .arg("--snarls")
        .arg(dir.join("s.vcf"))
        .arg("-o")
        .arg(dir.join("out"))
        .output()
        .unwrap();
    fs::remove_dir_all(&dir).unwrap();
    assert_eq!(output.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&output.stderr).contains("POS \"0\" is not a positive number"));
}

fn bubbles_of(name: &str, vcf: &str) -> String {
    let dir = std::env::temp_dir().join(format!("gfa-to-tabix-{name}-{}", std::process::id()));
    fs::create_dir_all(&dir).unwrap();
    fs::write(dir.join("s.vcf"), vcf).unwrap();
    let output = Command::new(BINARY)
        .arg("bubbles")
        .arg("--snarls")
        .arg(dir.join("s.vcf"))
        .arg("-o")
        .arg(dir.join("out"))
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    let mut text = String::new();
    MultiGzDecoder::new(fs::File::open(dir.join("out.bubbles.bed.gz")).unwrap())
        .read_to_string(&mut text)
        .unwrap();
    fs::remove_dir_all(&dir).unwrap();
    text
}

#[test]
fn segments_keep_names_that_are_no_integers() {
    assert_eq!(
        bubbles_of(
            "names",
            "x\t5\t>s.a>s_4\tG\tT\t60\t.\tAT=>s.a>sb>s_4,>s.a<sc>s_4;LV=0\n"
        ),
        "x\t4\t5\t4\t2\t0\t1\t1\t.\t.\t.\ts.a@4,s_4\n"
    );
}

// Which way round a segment is stored says nothing of an inversion: vg writes
// `<` for one only a contig on the other strand has, and for all of a stretch
// the reference itself reads reversed. 1 in 3 snarls of HPRC's Minigraph-Cactus
// VCF has such a step
#[test]
fn an_inversion_is_an_inner_segment_read_both_ways() {
    for (walks, inversion) in [
        (">1>2>4,>1<3>4", "0"),
        ("<4<2<1,<4<3<1", "0"),
        (">1<2>4,>1<3>4", "0"),
        (">1>2>4,>1<2>4", "1"),
        ("<4<2<1,<4>2<1", "1"),
        (">1>2>3>4,>1<3<2>4", "1"),
        // the snarl's end, which one allele turns round in
        (">1>4,>1<1>1>4", "0"),
    ] {
        let vcf = format!("x\t5\t>1>4\tG\tT\t60\t.\tAT={walks};LV=0\n");
        let text = bubbles_of("both-ways", &vcf);
        assert_eq!(text.split('\t').nth(5), Some(inversion), "{walks}: {text}");
    }
}

#[test]
fn the_ends_are_in_the_references_order_whatever_the_id() {
    for id in [">1>4", ">1>4_2", ">1>4_1;>1>4_2", ".", "rs5"] {
        let vcf = format!("x\t5\t{id}\tG\tT\t60\t.\tAT=<4>2<1,<4>3<1;LV=0\n");
        assert_eq!(
            bubbles_of("ends", &vcf),
            "x\t4\t5\t4\t2\t0\t1\t1\t.\t.\t.\t4@4,1\n",
            "{id}"
        );
    }
}

// `bcftools norm -m-` writes a record per allele, and an inversion shows only
// beside the allele it is of
#[test]
fn the_records_bcftools_split_from_one_are_one_bubble() {
    let whole = "x\t5\t>1>4\tG\tT,CCC\t60\t.\tAT=>1>3>4,>1>2>4,>1<2>4;LV=0\n\
                 x\t9\t>4>6\tG\tT\t60\t.\tAT=>4>5>6,>4>7>6;LV=0\n";
    let split = "x\t5\t>1>4\tG\tT\t60\t.\tAT=>1>3>4,>1>2>4;LV=0\n\
                 x\t5\t>1>4\tG\tCCC\t60\t.\tAT=>1>3>4,>1<2>4;LV=0\n\
                 x\t9\t>4>6\tG\tT\t60\t.\tAT=>4>5>6,>4>7>6;LV=0\n";
    let rows = bubbles_of("whole", whole);
    assert!(rows.starts_with("x\t4\t5\t4\t3\t1\t1\t3\t"), "{rows}");
    assert_eq!(rows.lines().count(), 2);
    assert_eq!(bubbles_of("split", split), rows);
    // `bcftools annotate -x ID` takes the IDs off
    let bare = split.replace(">1>4\t", ".\t").replace(">4>6\t", ".\t");
    assert_ne!(bare, split);
    assert_eq!(bubbles_of("bare", &bare), rows);
}

// The first record has an allele of 14 bp with a gap in it, of 12 N, beside one of 3 bp.
// The second has none but one with a gap and no snarl inside, and keeps its row: only the
// lengths leave such an allele out, and column 9 counts it
#[test]
fn an_allele_with_a_gap_in_it_counts_in_all_but_the_lengths() {
    let whole = "x\t5\t>1>4\tGGGG\tGNNNNnnnnNNNNC,GGG\t60\t.\tAT=>1>3>4,>1>2>4,>1>5>4;LV=0\n\
                 x\t19\t>4>6\tGGGG\tGNNNNNNNNNN\t60\t.\tAT=>4>5>6,>4>7>8>6;LV=0\n";
    let first = "x\t4\t8\t5\t3\t0\t3\t4\t1\t.\t.\t1@4,4\n";
    let second = "x\t18\t22\t5\t2\t0\t4\t4\t1\t.\t.\t4@18,6\n";
    assert_eq!(bubbles_of("gap", whole), format!("{first}{second}"));
    let split = "x\t5\t>1>4\tGGGG\tGNNNNnnnnNNNNC\t60\t.\tAT=>1>3>4,>1>2>4;LV=0\n\
                 x\t5\t>1>4\tGGGG\tGGG\t60\t.\tAT=>1>3>4,>1>5>4;LV=0\n";
    assert_eq!(bubbles_of("gap-split", split), first);
    // 9 N are no gap
    let nine = "x\t5\t>1>4\tGGGG\tGNNNNNNNNN\t60\t.\tAT=>1>3>4,>1>2>4;LV=0\n";
    assert!(bubbles_of("nine", nine).starts_with("x\t4\t8\t4\t2\t0\t4\t10\t"));
    // nor are 12 apart
    let apart = "x\t5\t>1>4\tGGGG\tGNNNNNNCNNNNNN\t60\t.\tAT=>1>3>4,>1>2>4;LV=0\n";
    assert!(bubbles_of("apart", apart).starts_with("x\t4\t8\t4\t2\t0\t4\t14\t"));
}

// In bubbles-inside.vcf >1>9 is a bubble only through an allele with a gap, so what is inside
// stands for it: two known ones, one of them with a snarl of its own that no row states, and
// >4>8, which is so itself and gives way to >5>7. >6>7 says it is in >1>9 and lies past its
// end. >20>29 is so too, with nothing inside but an insertion of unknown length, which keeps
// its row and its count. >30>39 has a known allele besides, so what is inside stays out
#[test]
fn a_bubble_that_only_alleles_with_a_gap_make_gives_way_to_those_inside_it() {
    let vcf = include_str!("data/bubbles-inside.vcf");
    let rows = "x\t4\t5\t4\t2\t0\t1\t1\t.\t.\t.\t1@4,2\n\
                x\t6\t7\t3\t2\t0\t1\t3\t.\t.\t.\t2@6,4\n\
                x\t9\t10\t4\t2\t0\t1\t1\t.\t.\t.\t5@9,7\n\
                x\t31\t32\t3\t2\t0\t1\t1\t1\t.\t.\t21@31,23\n\
                x\t40\t44\t4\t3\t0\t1\t4\t1\t.\t.\t30@40,39\n";
    assert_eq!(bubbles_of("inside", vcf), rows);
    // whichever of a POS comes first
    let mut lines: Vec<&str> = vcf.lines().collect();
    lines.swap(2, 3);
    lines.swap(4, 5);
    assert_eq!(bubbles_of("inside-first", &lines.join("\n")), rows);
}

// The reference's allele is judged like another: across a gap its length is not known. With
// a known one beside it that one's is stated, and with none neither column has a number
#[test]
fn a_gap_in_the_reference_leaves_its_length_out_too() {
    const N: &str = "NNNNNNNNNNNN";
    let row = |alleles: &str, walks: &str| {
        let text = bubbles_of(
            "reference-gap",
            &format!("x\t5\t>1>4\t{alleles}\t60\t.\tAT={walks};LV=0\n"),
        );
        text.split('\t')
            .skip(2)
            .take(7)
            .collect::<Vec<_>>()
            .join(" ")
    };
    let two = ">1>2>4,>1>3>4";
    assert_eq!(row(&format!("A{N}\tACG"), two), "17 4 2 0 3 3 1");
    assert_eq!(row(&format!("A{N}\tC{N}"), two), "17 4 2 0 . . 2");
    let three = ">1>2>4,>1>3>4,>1>4";
    assert_eq!(row(&format!("A{N}\tC{N},A"), three), "17 4 3 0 1 1 2");
    // split from one record by `bcftools norm -m-`, the reference's is still one allele
    let split = format!(
        "x\t5\t>1>4\tA{N}\tC{N}\t60\t.\tAT=>1>2>4,>1>3>4;LV=0\n\
         x\t5\t>1>4\tA{N}\tA\t60\t.\tAT=>1>2>4,>1>4;LV=0\n"
    );
    assert!(bubbles_of("reference-gap-split", &split).starts_with("x\t4\t17\t4\t3\t0\t1\t1\t2\t"));
}

#[test]
fn records_with_no_walks_or_cut_by_vcfwave_are_left_out_and_counted() {
    let dir = std::env::temp_dir().join(format!("gfa-to-tabix-unread-{}", std::process::id()));
    fs::create_dir_all(&dir).unwrap();
    fs::write(
        dir.join("s.vcf"),
        "x\t5\t>1>4\tG\tT\t60\t.\tAT=>1>2>4,>1>3>4;LV=0\n\
         x\t9\t>4>6_1\tG\tT\t60\t.\tLV=0;ORIGIN=x:8;TYPE=snp\n\
         x\t12\t>4>6_2\tG\tT\t60\t.\tAT=>4>5>6,>4>7>6;LV=0;ORIGIN=x:8\n\
         x\t14\t>4>6_3\tG\tT\t60\t.\tORIGIN=x:8;TYPE=snp\n\
         x\t20\t>6>9\tG\tT\t60\t.\tUT=1_2;LV=0\n",
    )
    .unwrap();
    let output = Command::new(BINARY)
        .args(["bubbles", "--snarls"])
        .arg(dir.join("s.vcf"))
        .arg("-o")
        .arg(dir.join("out"))
        .output()
        .unwrap();
    fs::remove_dir_all(&dir).unwrap();
    let error = String::from_utf8_lossy(&output.stderr).into_owned();
    assert!(error.contains("note: 4 records give no bubble"), "{error}");
    assert!(error.contains("1 bubbles ->"), "{error}");
}

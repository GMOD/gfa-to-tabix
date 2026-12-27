// gfa-to-tabix events over small graphs whose events reach 1 kb, every row
// worked out by hand. Segments are `*` with an LN:i: tag, so a node of
// 6,000 bp costs a line. Each test builds a walk file with --walks, then its
// events file, and reads back the one `events` unit of each sequence.
//
// A haplotype is numbered by its #haplotype line, from 0, in byte order of
// the names. An event row is `seq start end event leavePos leaveStrand
// rejoinPos rejoinStrand ownBp missingBp haps`, the way round with the
// lesser leavePos.

use std::collections::BTreeMap;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Output};
use std::sync::atomic::{AtomicUsize, Ordering};

use flate2::read::MultiGzDecoder;

fn scratch() -> PathBuf {
    static RUNS: AtomicUsize = AtomicUsize::new(0);
    let dir = std::env::temp_dir().join(format!(
        "gfa-to-tabix-events-{}-{}",
        std::process::id(),
        RUNS.fetch_add(1, Ordering::Relaxed)
    ));
    fs::create_dir_all(&dir).unwrap();
    dir
}

fn tool() -> Command {
    Command::new(env!("CARGO_BIN_EXE_gfa-to-tabix"))
}

fn gunzip(bytes: &[u8]) -> String {
    let mut text = String::new();
    MultiGzDecoder::new(bytes)
        .read_to_string(&mut text)
        .unwrap();
    text
}

// A GFA of `*` segments of the given lengths, and the W lines given as
// `sample hap contig start path`, each line's end its start plus its steps'
// bp
fn gfa(lengths: &[(u32, u64)], walks: &[&str]) -> String {
    let length: BTreeMap<u32, u64> = lengths.iter().copied().collect();
    let mut text = String::from("H\tVN:Z:1.1\n");
    for (id, bp) in lengths {
        text.push_str(&format!("S\t{id}\t*\tLN:i:{bp}\n"));
    }
    for w in walks {
        let f: Vec<&str> = w.split(' ').collect();
        let start: u64 = f[3].parse().unwrap();
        let bp: u64 = f[4]
            .split(['>', '<'])
            .filter(|s| !s.is_empty())
            .map(|s| length[&s.parse::<u32>().unwrap()])
            .sum();
        text.push_str(&format!(
            "W\t{}\t{}\t{}\t{start}\t{}\t{}\n",
            f[0],
            f[1],
            f[2],
            start + bp,
            f[4]
        ));
    }
    text
}

// The walk file of `gfa` for reference GRCh38, built into `dir` as w.GRCh38.walks.gz
fn walk_file(dir: &Path, gfa: &str, args: &[&str]) -> String {
    let input = dir.join("g.gfa");
    fs::write(&input, gfa).unwrap();
    let output = tool()
        .arg(&input)
        .arg("-o")
        .arg(dir.join("w"))
        .args(["--walks", "--refs", "GRCh38"])
        .args(args)
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    dir.join("w.GRCh38.walks.gz").to_str().unwrap().to_string()
}

fn events_of(walks: &str, out: &str) -> Output {
    tool().args(["events", walks, "-o", out]).output().unwrap()
}

type Units = BTreeMap<String, Vec<(String, Vec<String>)>>;

// Each sequence's units, by kind, with their rows without the #unit line,
// after checking the header and directory: each table lists a `coarse`
// unit, then a `fine` unit or none, then a `changes` and a `lines` unit where
// the header states a floor, each over the whole sequence
fn read_units(prefix: &str) -> (String, Units) {
    let data = fs::read(format!("{prefix}.events.gz")).unwrap();
    let directory = fs::read_to_string(format!("{prefix}.events.gz.idx")).unwrap();
    let unit = |offset: &str, length: &str| {
        let (o, l): (usize, usize) = (offset.parse().unwrap(), length.parse().unwrap());
        gunzip(&data[o..o + l])
    };
    let lines: Vec<Vec<&str>> = directory.lines().map(|l| l.split('\t').collect()).collect();
    let header = unit(lines[1][1], lines[1][2]);
    assert_eq!(
        format!("{}\tbytes:i:{}", header.trim_end(), data.len()),
        directory.lines().next().unwrap()
    );
    let mut units = BTreeMap::new();
    for pair in lines[2..].chunks(2) {
        let table = unit(pair[0][1], pair[0][2]);
        let entries: Vec<Vec<&str>> = table
            .lines()
            .skip(1)
            .map(|l| l.split('\t').collect())
            .collect();
        let mut kinds: Vec<&str> = entries.iter().map(|e| e[4]).collect();
        if header.contains("\tfloor:i:") {
            assert_eq!(kinds.split_off(kinds.len() - 2), ["changes", "lines"]);
        }
        assert!(
            kinds == ["coarse"] || kinds == ["coarse", "fine"],
            "{table}"
        );
        let mut seq = Vec::new();
        for e in &entries {
            assert_eq!(&e[1..6], [pair[0][0], "0", pair[1][2], e[4], "."]);
            let text = unit(e[6], e[7]);
            seq.push((
                e[4].to_string(),
                text.lines().skip(1).map(String::from).collect(),
            ));
        }
        units.insert(pair[0][0].to_string(), seq);
    }
    (header, units)
}

// Each sequence's rows, its coarse unit's then its fine unit's
fn read_events(prefix: &str) -> (String, BTreeMap<String, Vec<String>>) {
    let (header, units) = read_units(prefix);
    let rows = units
        .into_iter()
        .map(|(seq, units)| {
            let events = units
                .into_iter()
                .filter(|(kind, _)| kind == "coarse" || kind == "fine");
            (seq, events.flat_map(|(_, rows)| rows).collect())
        })
        .collect();
    (header, rows)
}

// Each sequence's rows of its changes unit, then of its lines unit
fn read_lines(prefix: &str) -> BTreeMap<String, Vec<String>> {
    let units = read_units(prefix).1.into_iter();
    units
        .map(|(seq, mut units)| {
            let rows = units.split_off(units.len() - 2).into_iter();
            (seq, rows.flat_map(|(_, rows)| rows).collect())
        })
        .collect()
}

fn rows(prefix: &str) -> Vec<String> {
    let (_, units) = read_events(prefix);
    assert_eq!(units.len(), 1);
    units.into_values().next().unwrap()
}

fn tabbed(rows: &[&str]) -> Vec<String> {
    rows.iter()
        .map(|r| r.split_whitespace().collect::<Vec<_>>().join("\t"))
        .collect()
}

// tests/data/walks-two-refs.gfa with every node 1,000 times as long
fn two_refs_scaled() -> String {
    gfa(
        &[
            (1, 6000),
            (2, 6000),
            (3, 6000),
            (4, 6000),
            (5, 6000),
            (6, 6000),
            (7, 3000),
            (8, 2000),
            (9, 1000),
        ],
        &[
            "GRCh38 0 chr 0 >1>2>3>4>5",
            "Q 0 chr 0 >1>6>3>4>5",
            "H 1 h 100000 >1>2>3>7>4>5",
            "I 1 i 0 >1<3<2>4>5",
            "D 1 d 0 >1>2>3>4>1>2>3>4>5",
            "U 1 u 0 >8>9",
        ],
    )
}

// The worked example of docs/events-format.md: D, H, I and Q are 0 to 3, and
// U, which steps no reference node, is in no row
#[test]
fn walks_two_refs_scaled_by_1000_gives_five_events_and_one_cover_row() {
    let dir = scratch();
    let walks = walk_file(&dir, &two_refs_scaled(), &["--tile", "10000"]);
    let out = dir.join("e").to_str().unwrap().to_string();
    let output = events_of(&walks, &out);
    assert!(output.status.success(), "{output:?}");
    let (header, _) = read_events(&out);
    let directory = fs::read(format!("{walks}.idx")).unwrap();
    let hash = directory.iter().fold(0xcbf29ce484222325u64, |h, &b| {
        (h ^ b as u64).wrapping_mul(0x100000001b3)
    });
    assert_eq!(
        header,
        format!("#events\twalks:Z:{hash:016x}\tfloor:i:1000\tapart:i:50\n")
    );
    assert_eq!(
        rows(&out),
        tabbed(&[
            "GRCh38#0#chr 0     30000 cover 0,1,2,3",
            "GRCh38#0#chr 0     24001 event 0     - 24000 - 0    0 0",
            "GRCh38#0#chr 5999  12001 event 6000  + 12000 + 6000 0 3",
            "GRCh38#0#chr 5999  18001 event 6000  + 18000 - 0    0 2",
            "GRCh38#0#chr 5999  18001 event 6000  - 18000 + 0    0 2",
            "GRCh38#0#chr 17999 18001 event 18000 + 18000 + 3000 0 1",
        ])
    );
    fs::remove_dir_all(&dir).unwrap();
}

// The reference is two lines with a hole at 12,000-20,000. Y skips nodes 2
// and 3: 14,500 bp of breakpoints, 6,500 with the hole removed. Z skips node
// 3 alone: 8,500 bp of breakpoints but 500 without the hole, so no row. X
// steps every node, over the hole, and takes no event
#[test]
fn an_event_over_a_hole_is_sized_without_it() {
    let dir = scratch();
    let walks = walk_file(
        &dir,
        &gfa(
            &[(1, 6000), (2, 6000), (3, 500), (4, 6000)],
            &[
                "GRCh38 0 chr 0 >1>2",
                "GRCh38 0 chr 20000 >3>4",
                "X 1 x 0 >1>2>3>4",
                "Y 1 y 0 >1>4",
                "Z 1 z 0 >1>2>4",
            ],
        ),
        &["--tile", "10000"],
    );
    let text = gunzip(&fs::read(&walks).unwrap());
    assert!(
        text.contains("#hole\tGRCh38#0#chr\t12000\t20000\n"),
        "{text}"
    );
    let out = dir.join("e").to_str().unwrap().to_string();
    assert!(events_of(&walks, &out).status.success());
    assert_eq!(
        rows(&out),
        tabbed(&[
            "GRCh38#0#chr 0    26500 cover 0,1,2",
            "GRCh38#0#chr 5999 20501 event 6000 + 20500 + 0 0 1",
        ])
    );
    fs::remove_dir_all(&dir).unwrap();
}

// M and N each have two lines on contig c with 50,000 bp between them, which
// the departure records count as ownBp and missingBp. M rejoins where it
// left, so its event is all missing bases and is no row; N skips node 2, so
// its event is 6,000 bp and its row keeps missingBp
#[test]
fn a_departure_over_missing_bases_keeps_them_apart() {
    let dir = scratch();
    let walks = walk_file(
        &dir,
        &gfa(
            &[(1, 6000), (2, 6000), (3, 6000), (4, 6000)],
            &[
                "GRCh38 0 chr 0 >1>2>3>4",
                "M 1 c 0 >1",
                "M 1 c 56000 >2>3",
                "N 1 c 0 >1",
                "N 1 c 56000 >3",
            ],
        ),
        &["--tile", "10000"],
    );
    let text = gunzip(&fs::read(&walks).unwrap());
    assert!(
        text.contains("\tdeparture\tM#1#c\t6000\t50000\t50000\t6000\t+\t1\t6000\t+\t1\t"),
        "{text}"
    );
    let out = dir.join("e").to_str().unwrap().to_string();
    assert!(events_of(&walks, &out).status.success());
    assert_eq!(
        rows(&out),
        tabbed(&[
            "GRCh38#0#chr 0    24000 cover 0,1",
            "GRCh38#0#chr 5999 12001 event 6000 + 12000 + 50000 50000 1",
        ])
    );
    fs::remove_dir_all(&dir).unwrap();
}

// N skips node 2 between two lines, G between two lines with a run of N there, and I on a
// line that steps 5, which is a run of N. What G and I have in place of node 2 is not
// known, so only N's is an event
#[test]
fn a_departure_across_a_gap_in_the_assembly_is_no_event() {
    let dir = scratch();
    let gaps = dir.join("gaps.bed");
    fs::write(&gaps, "G#1#c\t6000\t6100\nI#1#c\t6000\t6100\n").unwrap();
    let walks = walk_file(
        &dir,
        &gfa(
            &[(1, 6000), (2, 6000), (3, 6000), (4, 6000), (5, 100)],
            &[
                "GRCh38 0 chr 0 >1>2>3>4",
                "N 1 c 0 >1",
                "N 1 c 6100 >3",
                "G 1 c 0 >1",
                "G 1 c 6100 >3",
                "I 1 c 0 >1>5>3",
            ],
        ),
        &["--tile", "10000", "--gaps", gaps.to_str().unwrap()],
    );
    let text = gunzip(&fs::read(&walks).unwrap());
    // each in the two bins it is over
    assert_eq!(text.matches("nBp:i:100").count(), 4, "{text}");
    let out = dir.join("e").to_str().unwrap().to_string();
    assert!(events_of(&walks, &out).status.success());
    assert_eq!(
        rows(&out),
        tabbed(&[
            "GRCh38#0#chr 0    24000 cover 0,1,2",
            "GRCh38#0#chr 5999 12001 event 6000 + 12000 + 100 100 2",
        ])
    );
    fs::remove_dir_all(&dir).unwrap();
}

// S walks node 2, of 500 bp, reversed: two strand switches 500 bp apart,
// each a row. K skips node 2: 500 bp on one strand, no row
#[test]
fn a_strand_switch_under_1_kb_has_a_row() {
    let dir = scratch();
    let walks = walk_file(
        &dir,
        &gfa(
            &[(1, 6000), (2, 500), (3, 6000)],
            &["GRCh38 0 chr 0 >1>2>3", "K 1 k 0 >1>3", "S 1 s 0 >1<2>3"],
        ),
        &["--tile", "100000"],
    );
    let out = dir.join("e").to_str().unwrap().to_string();
    assert!(events_of(&walks, &out).status.success());
    assert_eq!(
        rows(&out),
        tabbed(&[
            "GRCh38#0#chr 0    12500 cover 0,1",
            "GRCh38#0#chr 5999 6501  event 6000 + 6500 - 0 0 1",
            "GRCh38#0#chr 5999 6501  event 6000 - 6500 + 0 0 1",
        ])
    );
    fs::remove_dir_all(&dir).unwrap();
}

// D jumps back from 4's end to 1's start twice in one line, and H's two
// contigs each insert node 7: each haplotype takes its event twice. In one
// tile both come from routes; at --tile 10000 D's jumps are departure
// records. The event rows are the same
#[test]
fn a_haplotype_that_takes_an_event_twice_is_written_i_star_2() {
    let graph = gfa(
        &[
            (1, 6000),
            (2, 6000),
            (3, 6000),
            (4, 6000),
            (5, 6000),
            (7, 3000),
        ],
        &[
            "GRCh38 0 chr 0 >1>2>3>4>5",
            "D 1 d 0 >1>2>3>4>1>2>3>4>1>2>3>4>5",
            "H 1 a 0 >1>2>3>7>4>5",
            "H 1 b 0 >1>2>3>7>4>5",
        ],
    );
    let events = [
        "GRCh38#0#chr 0     24001 event 0     - 24000 - 0    0 0*2",
        "GRCh38#0#chr 17999 18001 event 18000 + 18000 + 3000 0 1*2",
    ];
    for tile in ["100000", "10000"] {
        let dir = scratch();
        let walks = walk_file(&dir, &graph, &["--tile", tile]);
        let text = gunzip(&fs::read(&walks).unwrap());
        assert_eq!(text.contains("\tdeparture\t"), tile == "10000", "{text}");
        let out = dir.join("e").to_str().unwrap().to_string();
        assert!(events_of(&walks, &out).status.success());
        let mut want = tabbed(&["GRCh38#0#chr 0 30000 cover 0,1"]);
        want.extend(tabbed(&events));
        assert_eq!(rows(&out), want, "--tile {tile}");
        fs::remove_dir_all(&dir).unwrap();
    }
}

// With --abridge-bytes 1 every tile's pieces move to detail units, whose
// routes give the same events and whose walk rows the same cover
#[test]
fn a_route_in_a_detail_unit_gives_the_same_rows() {
    let dir = scratch();
    let plain = walk_file(&dir, &two_refs_scaled(), &["--tile", "10000"]);
    let out = dir.join("plain").to_str().unwrap().to_string();
    assert!(events_of(&plain, &out).status.success());
    let want = rows(&out);
    let lines = read_lines(&out);
    let moved_dir = scratch();
    let moved = walk_file(
        &moved_dir,
        &two_refs_scaled(),
        &["--tile", "10000", "--abridge-bytes", "1"],
    );
    let text = gunzip(&fs::read(&moved).unwrap());
    assert!(text.contains("\tdetail\t"), "{text}");
    assert!(text.contains("\tabridged\tH#1#h\t"), "{text}");
    let out = moved_dir.join("e").to_str().unwrap().to_string();
    assert!(events_of(&moved, &out).status.success());
    assert_eq!(rows(&out), want);
    assert_eq!(read_lines(&out), lines);
    assert!(
        want.iter()
            .any(|r| r.ends_with("\t18000\t+\t18000\t+\t3000\t0\t1"))
    );
    fs::remove_dir_all(&dir).unwrap();
    fs::remove_dir_all(&moved_dir).unwrap();
}

// The worked example of the lines in docs/events-format.md
#[test]
fn the_lines_of_a_walk_file_are_the_changes_they_take() {
    for tile in ["1000", "7000", "65536"] {
        let dir = scratch();
        let data = format!("{}/tests/data/events-lines", env!("CARGO_MANIFEST_DIR"));
        let output = tool()
            .args([&format!("{data}.gfa"), "--walks", "--refs", "REF"])
            .args(["--tile", tile, "--gaps", &format!("{data}.gaps.bed")])
            .arg("-o")
            .arg(dir.join("w"))
            .output()
            .unwrap();
        assert!(output.status.success(), "{output:?}");
        let walks = dir.join("w.REF.walks.gz").to_str().unwrap().to_string();
        let out = dir.join("e").to_str().unwrap().to_string();
        assert!(events_of(&walks, &out).status.success());
        let (header, _) = read_events(&out);
        assert!(
            header.ends_with("\tfloor:i:1000\tapart:i:50\tnRuns:i:1\n"),
            "{header}"
        );
        assert_eq!(
            read_lines(&out)["REF#0#chr"],
            tabbed(&[
                "10000 ++ 2000 0",
                "0     +- 2000 0",
                "0     -+ 2000 0",
                "A#1#a 0     0     18000 .   .   0 0 0     + 20000 0   0 1   1",
                "C#1#c 0     0     10000 .   .   0 0 0     + 10000 .   . .   .",
                "D#1#d 500   500   20800 .   .   0 0 0     + 20000 .   0 300 0",
                "E#1#e 0     0     20000 .   .   0 0 0     + 20000 2,2 . .   .",
                "C#1#c 10100 10100 18100 100 100 0 0 12000 + 20000 .   . .   .",
                "B#1#b 0     0     18000 .   .   0 0 20000 - 0     1   . .   .",
            ]),
            "--tile {tile}"
        );
        fs::remove_dir_all(&dir).unwrap();
    }
}

// --no-paths writes the file as it was before it held lines
#[test]
fn a_file_without_lines_has_the_same_events_and_no_floor() {
    let dir = scratch();
    let walks = walk_file(&dir, &many_tiles(), &["--tile", "2000"]);
    let [with, without] = ["with", "without"].map(|n| dir.join(n).to_str().unwrap().to_string());
    assert!(events_of(&walks, &with).status.success());
    let output = tool()
        .args(["events", &walks, "--no-paths", "-o", &without])
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    let (header, units) = read_units(&without);
    assert_eq!(header.matches('\t').count(), 1, "{header}");
    let kinds: Vec<&str> = units.values().flatten().map(|u| u.0.as_str()).collect();
    assert_eq!(kinds, ["coarse", "fine"]);
    assert_eq!(rows(&with), rows(&without));
    fs::remove_dir_all(&dir).unwrap();
}

// The reference is two lines with a hole at 12,000-20,000. X reads on over it, and
// takes no change there. Y skips node 2, which ends at it, and rejoins past it. Z reads
// the other way, and skips 500 bp beside it, which are folded away
#[test]
fn a_line_reads_on_over_a_hole() {
    let dir = scratch();
    let walks = walk_file(
        &dir,
        &gfa(
            &[(1, 6000), (2, 6000), (3, 500), (4, 6000)],
            &[
                "GRCh38 0 chr 0 >1>2",
                "GRCh38 0 chr 20000 >3>4",
                "X 1 x 0 >1>2>3>4",
                "Y 1 y 0 >1>3>4",
                "Z 1 z 0 <4<2<1",
            ],
        ),
        &["--tile", "10000"],
    );
    let out = dir.join("e").to_str().unwrap().to_string();
    let output = events_of(&walks, &out);
    assert!(output.status.success(), "{output:?}");
    assert_eq!(
        read_lines(&out)["GRCh38#0#chr"],
        tabbed(&[
            "6000 ++ 14000 0",
            "X#1#x 0 0 18500 . . 0 0 0     + 26500 . . . .",
            "Y#1#y 0 0 12500 . . 0 0 0     + 26500 0 . . .",
            "Z#1#z 0 0 18000 . . 0 0 26500 - 0     . 0 0 500",
        ])
    );
    fs::remove_dir_all(&dir).unwrap();
}

// events-tworef.gfa: X goes from chrA to chrB and comes back, so chrA has a row for each
// stay. T goes to chrB and stays there
#[test]
fn a_line_on_two_sequences_has_a_row_for_each_stay() {
    let (dir, _) = fixture_rows("events-tworef.gfa", "10000");
    let units = read_lines(dir.join("e").to_str().unwrap());
    assert_eq!(
        units["REF#0#chrA"],
        tabbed(&[
            "T#1#t 0 0     6000  . . 0 0 0    + 6000  . . . .",
            "X#1#x 0 0     6000  . . 0 0 0    + 6000  . . . .",
            "X#1#x 0 18000 24000 0 0 0 0 6000 + 12000 . . . .",
        ])
    );
    assert_eq!(
        units["REF#0#chrB"],
        tabbed(&[
            "X#1#x 0 6000 18000 . . 0 0 0    + 12000 . . . .",
            "T#1#t 0 6000 12000 . . 0 0 6000 + 12000 . . . .",
        ])
    );
    fs::remove_dir_all(&dir).unwrap();
}

// 300 reference nodes of 1,000 bp in tiles of 2,000, and twelve haplotypes
// that each insert, skip and turn at places of their own, so a run has
// hundreds of tiles to spread over threads
fn many_tiles() -> String {
    let mut lengths: Vec<(u32, u64)> = (1..=300).map(|i| (i, 1000)).collect();
    let mut walks = vec![format!(
        "GRCh38 0 chr 0 {}",
        (1..=300).map(|i| format!(">{i}")).collect::<String>()
    )];
    for h in 1..=12u32 {
        let mut path = String::new();
        let mut i = 1;
        while i <= 300 {
            if i % (7 + h) == 0 {
                let id = 1000 * h + i;
                lengths.push((id, 1500 + 10 * u64::from(h)));
                path.push_str(&format!(">{i}>{id}"));
                i += 1;
            } else if i % (11 + h) == 0 && i + 3 <= 300 {
                path.push_str(&format!(">{i}"));
                i += 3;
            } else if i % (13 + h) == 0 && i < 300 {
                path.push_str(&format!("<{}<{i}", i + 1));
                i += 2;
            } else {
                path.push_str(&format!(">{i}"));
                i += 1;
            }
        }
        walks.push(format!("H{h:02} 1 c 0 {path}"));
    }
    let walks: Vec<&str> = walks.iter().map(String::as_str).collect();
    gfa(&lengths, &walks)
}

// The events file's bytes don't depend on how many threads write it
#[test]
fn an_events_file_is_the_same_bytes_at_1_and_8_threads() {
    let dir = scratch();
    let walks = walk_file(&dir, &many_tiles(), &["--tile", "2000"]);
    let written = |cpus: &str, name: &str| {
        let out = dir.join(name).to_str().unwrap().to_string();
        let output = Command::new("taskset")
            .args([
                "-c",
                cpus,
                env!("CARGO_BIN_EXE_gfa-to-tabix"),
                "events",
                &walks,
                "-o",
                &out,
            ])
            .output()
            .unwrap();
        assert!(output.status.success(), "{output:?}");
        [".events.gz", ".events.gz.idx"].map(|s| fs::read(format!("{out}{s}")).unwrap())
    };
    let one = written("0", "one");
    let cpus = std::thread::available_parallelism()
        .map_or(1, |n| n.get())
        .min(8);
    let eight = written(&format!("0-{}", cpus - 1), "eight");
    let all = {
        let out = dir.join("all").to_str().unwrap().to_string();
        assert!(events_of(&walks, &out).status.success());
        [".events.gz", ".events.gz.idx"].map(|s| fs::read(format!("{out}{s}")).unwrap())
    };
    let r = rows(dir.join("one").to_str().unwrap());
    assert!(
        r.iter().filter(|r| r.contains("\tevent\t")).count() > 50,
        "{r:?}"
    );
    assert!(one == eight && one == all);
    let text = String::from_utf8_lossy(&one[1]).into_owned();
    assert!(!text.contains(env!("CARGO_PKG_VERSION")), "{text}");
    fs::remove_dir_all(&dir).unwrap();
}

// walks-loop.gfa's reference takes nodes 2 and 3 twice: revisited:i:2
#[test]
fn a_walk_file_with_revisited_nodes_is_refused() {
    let dir = scratch();
    let output = tool()
        .arg(format!(
            "{}/tests/data/walks-loop.gfa",
            env!("CARGO_MANIFEST_DIR")
        ))
        .arg("-o")
        .arg(dir.join("w"))
        .args(["--walks", "--refs", "R", "--tile", "10"])
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    let walks = dir.join("w.R.walks.gz").to_str().unwrap().to_string();
    let out = dir.join("e").to_str().unwrap().to_string();
    let output = events_of(&walks, &out);
    assert!(!output.status.success());
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(stderr.contains("does not state revisited:i:0"), "{stderr}");
    assert!(!Path::new(&format!("{out}.events.gz")).exists());
    fs::remove_dir_all(&dir).unwrap();
}

// A directory whose first line states another format is refused
#[test]
fn a_walk_file_not_of_format_8_is_refused() {
    let dir = scratch();
    let walks = walk_file(&dir, &two_refs_scaled(), &["--tile", "10000"]);
    let index = format!("{walks}.idx");
    let text = fs::read_to_string(&index).unwrap();
    fs::write(&index, text.replacen("format:i:8", "format:i:7", 1)).unwrap();
    let output = events_of(&walks, dir.join("e").to_str().unwrap());
    assert!(!output.status.success());
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(stderr.contains("does not state format:i:8"), "{stderr}");
    fs::remove_dir_all(&dir).unwrap();
}

// The walk file of tests/data/<name> for reference REF at `tile`, and its
// events file's rows of every sequence, one after another
fn fixture_rows(name: &str, tile: &str) -> (PathBuf, Vec<String>) {
    let dir = scratch();
    let output = tool()
        .arg(format!("{}/tests/data/{name}", env!("CARGO_MANIFEST_DIR")))
        .arg("-o")
        .arg(dir.join("w"))
        .args(["--walks", "--refs", "REF", "--tile", tile])
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    let walks = dir.join("w.REF.walks.gz").to_str().unwrap().to_string();
    let out = dir.join("e").to_str().unwrap().to_string();
    let output = events_of(&walks, &out);
    assert!(output.status.success(), "{output:?}");
    let (_, units) = read_events(&out);
    (dir, units.into_values().flatten().collect())
}

// events-size.gfa: REF's lines are 0-6000 and 14500-21000, a hole of 8,500.
// Y adds node 9, 1,200 bp, between 1's end and 3's start: a span of 9,000
// less the hole is 500, so its size is its own 1,200. Z skips the same
// stretch with nothing of its own: size 500, no row
#[test]
fn size_is_the_larger_of_own_bp_and_the_span_less_holes() {
    for tile in ["10000", "1000000"] {
        let (dir, got) = fixture_rows("events-size.gfa", tile);
        assert_eq!(
            got,
            tabbed(&[
                "REF#0#chr 0    21000 cover 0,1",
                "REF#0#chr 5999 15001 event 6000 + 15000 + 1200 0 0",
            ]),
            "--tile {tile}"
        );
        fs::remove_dir_all(&dir).unwrap();
    }
}

// events-tworef.gfa: X leaves chrA at 1's end, walks chrB's 3 and 4 and
// rejoins chrA at 2's start, so its chrA event's ownBp counts 12,000 bp on
// chrB. T leaves chrA after 1 for chrB's 4 and never returns: no row
#[test]
fn own_bp_counts_bases_on_another_reference_sequence() {
    let (dir, got) = fixture_rows("events-tworef.gfa", "10000");
    assert_eq!(
        got,
        tabbed(&[
            "REF#0#chrA 0    12000 cover 0,1",
            "REF#0#chrA 5999 6001  event 6000 + 6000 + 12000 0 1",
            "REF#0#chrB 0    12000 cover 0,1",
        ])
    );
    fs::remove_dir_all(&dir).unwrap();
}

// events-misc.gfa: K's contig a skips 2 and 3 forward, and its contig b
// skips them walking backward: one event, taken twice. E's contigs e and f
// start and end off the reference: no event. E turns on node 1's start
// (`<1>1`) and on node 5's end (`>5<5`): a switch at one position, which
// reads the same both ways. At --tile 10000, K alone steps tile 10000
#[test]
fn a_haplotype_takes_an_event_in_either_direction_and_turns_at_one_position() {
    let events = [
        "REF#0#chr 0     1     event 0     - 0     + 0 0 0",
        "REF#0#chr 5999  18001 event 6000  + 18000 + 0 0 1*2",
        "REF#0#chr 29999 30000 event 30000 + 30000 - 0 0 0",
    ];
    for (tile, cover) in [
        (
            "10000",
            &[
                "REF#0#chr 0     12000 cover 0,1",
                "REF#0#chr 12000 24000 cover 1",
                "REF#0#chr 24000 30000 cover 0,1",
            ][..],
        ),
        ("1000000", &["REF#0#chr 0 30000 cover 0,1"][..]),
    ] {
        let (dir, got) = fixture_rows("events-misc.gfa", tile);
        let mut want = tabbed(cover);
        want.extend(tabbed(&events));
        assert_eq!(got, want, "--tile {tile}");
        fs::remove_dir_all(&dir).unwrap();
    }
}

// events-cover.gfa: REF's lines are 5000-17000 and 40000-52000. Cover rows
// need not start at 0 or abut, and depend on the tile: at --tile 1000000
// one row spans the hole. Q's line ends after node 2, so Q is not in the
// last row, with no event: that is no deletion. P steps over the hole and
// takes no event
#[test]
fn cover_rows_follow_the_tiles() {
    for (tile, want) in [
        (
            "10000",
            &[
                "REF#0#chr 5000  17000 cover 0,1",
                "REF#0#chr 40000 52000 cover 0",
            ][..],
        ),
        ("1000000", &["REF#0#chr 5000 52000 cover 0,1"][..]),
    ] {
        let (dir, got) = fixture_rows("events-cover.gfa", tile);
        assert_eq!(got, tabbed(want), "--tile {tile}");
        fs::remove_dir_all(&dir).unwrap();
    }
}

// events-back.gfa: J walks 5 then 1, a `- -` event from 0 to 30,000 whose
// start end, clipped to the sequence, runs over tile 10000 where J steps no
// node
#[test]
fn a_jump_back_states_nothing_of_the_reference_between_its_ends() {
    let (dir, got) = fixture_rows("events-back.gfa", "10000");
    assert_eq!(
        got,
        tabbed(&[
            "REF#0#chr 0     12000 cover 0",
            "REF#0#chr 12000 24000 cover .",
            "REF#0#chr 24000 30000 cover 0",
            "REF#0#chr 0     30000 event 0 - 30000 - 0 0 0",
        ])
    );
    fs::remove_dir_all(&dir).unwrap();
}

// events-pair-a.gfa and events-pair-b.gfa swap the walks of HB and HC,
// which have the same length. The walk files' directories are the same
// bytes, so the events files state the same walks:Z:, and their rows
// differ: the hash does not detect a change that keeps every length
#[test]
fn walks_z_does_not_detect_a_change_that_keeps_every_length() {
    let (a, rows_a) = fixture_rows("events-pair-a.gfa", "1000000");
    let (b, rows_b) = fixture_rows("events-pair-b.gfa", "1000000");
    let read = |dir: &Path, name: &str| fs::read(dir.join(name)).unwrap();
    assert!(read(&a, "w.REF.walks.gz.idx") == read(&b, "w.REF.walks.gz.idx"));
    assert!(read(&a, "w.REF.walks.gz") != read(&b, "w.REF.walks.gz"));
    let walks_z = |dir: &Path| {
        let text = fs::read_to_string(dir.join("e.events.gz.idx")).unwrap();
        text.lines()
            .next()
            .unwrap()
            .split('\t')
            .nth(1)
            .unwrap()
            .to_string()
    };
    assert!(walks_z(&a).starts_with("walks:Z:"));
    assert_eq!(walks_z(&a), walks_z(&b));
    assert_ne!(rows_a, rows_b);
    assert_eq!(
        rows_a[1..],
        tabbed(&[
            "REF#0#chr 11999 12001 event 12000 + 12000 + 3000 0 2,3",
            "REF#0#chr 17999 18001 event 18000 + 18000 + 3000 0 0,1",
        ])
    );
    fs::remove_dir_all(&a).unwrap();
    fs::remove_dir_all(&b).unwrap();
}

// Node 2 is 200,000 bp. A skips it: an event of 200 kb, in the coarse unit
// with the cover row. B adds node 9, 99,999 bp: under 100 kb, in the fine
// unit. C walks node 1 reversed and then 2: a strand switch of size
// 6,000, which goes by size to the fine unit
#[test]
fn events_of_100_kb_or_more_are_in_the_coarse_unit_and_the_rest_in_the_fine() {
    let dir = scratch();
    let walks = walk_file(
        &dir,
        &gfa(
            &[(1, 6000), (2, 200_000), (3, 6000), (9, 99_999)],
            &[
                "GRCh38 0 chr 0 >1>2>3",
                "A 1 a 0 >1>3",
                "B 1 b 0 >1>9>2>3",
                "C 1 c 0 <1>2>3",
            ],
        ),
        &["--tile", "1000000"],
    );
    let out = dir.join("e").to_str().unwrap().to_string();
    assert!(events_of(&walks, &out).status.success());
    let (_, units) = read_units(&out);
    assert_eq!(
        units["GRCh38#0#chr"][..2],
        [
            (
                "coarse".to_string(),
                tabbed(&[
                    "GRCh38#0#chr 0    212000 cover 0,1,2",
                    "GRCh38#0#chr 5999 206001 event 6000 + 206000 + 0 0 0",
                ])
            ),
            (
                "fine".to_string(),
                tabbed(&[
                    "GRCh38#0#chr 0    6001   event 0    - 6000 + 0     0 2",
                    "GRCh38#0#chr 5999 6001   event 6000 + 6000 + 99999 0 1",
                ])
            ),
        ]
    );
    fs::remove_dir_all(&dir).unwrap();
}

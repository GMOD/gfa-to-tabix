// `build` over the hand-checked fixtures. paths.gfa: ref#1#chr walks 1 2 4,
// so the reference sample is `ref` and the bubble at 4-6 is the one snarl
// below. reversed.gfa is paths.gfa with ref#1#chr reading 2 reversed. rgfa.gfa
// names its backbone a bare `chr1`, so it has no sample. A stand-in gfatools on
// PATH answers for the real one.

use std::fs;
use std::io::{Read, Write};
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Output, Stdio};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Mutex, MutexGuard, PoisonError};

use flate2::read::MultiGzDecoder;

const BINARY: &str = env!("CARGO_BIN_EXE_gfa-to-tabix");

const SNARLS: &str = "##fileformat=VCFv4.2
#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO
ref#1#chr\t5\t>1>4\tCC\tG\t60\t.\tAT=>1>2>4,>1>3>4;LV=0
";

fn fixture(name: &str) -> String {
    format!("{}/tests/data/{name}", env!("CARGO_MANIFEST_DIR"))
}

fn scratch() -> PathBuf {
    static RUNS: AtomicUsize = AtomicUsize::new(0);
    let dir = std::env::temp_dir().join(format!(
        "gfa-to-tabix-build-{}-{}",
        std::process::id(),
        RUNS.fetch_add(1, Ordering::Relaxed)
    ));
    fs::create_dir_all(&dir).unwrap();
    dir
}

// Held while a test writes an executable and while it spawns a child, so no
// child is forked while a script's write descriptor is open: a child holding
// one would make exec of that script fail with ETXTBSY
fn forking() -> MutexGuard<'static, ()> {
    static FORKS: Mutex<()> = Mutex::new(());
    FORKS.lock().unwrap_or_else(PoisonError::into_inner)
}

fn spawn(command: &mut Command) -> Child {
    let _forking = forking();
    command.spawn().unwrap()
}

// A gfatools that keeps what it reads in stdin.gfa and runs `script`.
fn fake_gfatools(dir: &Path, script: &str) {
    let path = dir.join("gfatools");
    let stdin = dir.join("stdin.gfa");
    let _forking = forking();
    fs::write(
        &path,
        format!("#!/bin/sh\n/bin/cat > '{}'\n{script}\n", stdin.display()),
    )
    .unwrap();
    fs::set_permissions(&path, fs::Permissions::from_mode(0o755)).unwrap();
}

fn build(dir: &Path, args: &[&str], stdin: Option<&str>) -> Output {
    let mut child = spawn(
        Command::new(BINARY)
            .arg("build")
            .args(args)
            .env("PATH", dir)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped()),
    );
    let mut pipe = child.stdin.take().unwrap();
    if let Some(path) = stdin {
        pipe.write_all(&fs::read(path).unwrap()).unwrap();
    }
    drop(pipe);
    child.wait_with_output().unwrap()
}

fn read(path: &Path) -> String {
    fs::read_to_string(path).unwrap()
}

// A format 2 file's rows of one kind, N or L, each without its kind column
fn rows(graph: &str, kind: &str) -> String {
    graph
        .lines()
        .filter_map(|line| {
            let mut columns: Vec<&str> = line.split('\t').collect();
            (!line.starts_with('#') && columns[3] == kind).then(|| {
                columns.remove(3);
                columns.join("\t") + "\n"
            })
        })
        .collect()
}

fn gunzip(path: &Path) -> String {
    let mut text = String::new();
    MultiGzDecoder::new(fs::File::open(path).unwrap())
        .read_to_string(&mut text)
        .unwrap();
    text
}

const PLUGIN: &str = r#"  "plugins": [
    {
      "name": "GraphGenomeView",
      "storePlugin": "GraphGenomeView",
      "esmUrl": "https://jbrowse.org/plugins/jbrowse-plugin-graphgenomeviewer/latest/dist/jbrowse-plugin-graphgenomeviewer.esm.js"
    }
  ],"#;

#[test]
fn a_plain_gfa_with_snarls_maps_the_assembly_onto_its_sample() {
    let dir = scratch();
    let snarls = dir.join("snarls.vcf");
    fs::write(&snarls, SNARLS).unwrap();
    let prefix = dir.join("my-graph.v1");
    let output = build(
        &dir,
        &[
            &fixture("paths.gfa"),
            "-o",
            prefix.to_str().unwrap(),
            "--reference",
            "ref",
            "--assembly",
            "hg",
            "--snarls",
            snarls.to_str().unwrap(),
        ],
        None,
    );
    assert!(output.status.success(), "{output:?}");
    assert_eq!(
        read(&dir.join("my-graph.v1.graph.json")),
        r#"{
  "schema": 1,
  "reference": "ref",
  "format": 2,
  "index": "my-graph.v1",
  "contig": "my-graph.v1",
  "walks": "my-graph.v1.ref.walks.gz",
  "tier": {
    "prefix": "my-graph.v1.fold10000",
    "foldBelowBp": 10000,
    "format": 2,
    "csi": false
  },
  "bubbles": "my-graph.v1.bubbles.bed.gz"
}
"#
    );
    let bubbles = r#"
        "uri": "my-graph.v1.bubbles.bed.gz",
        "assemblyNameToPanSN": {
          "hg": "ref"
        }
      }"#;
    assert_eq!(
        read(&dir.join("my-graph.v1.config.json")),
        format!(
            r#"{{
  "$schema": "https://jbrowse.org/jb2/schema/v5/config.json",
{PLUGIN}
  "tracks": [
    {{
      "type": "GraphTrack",
      "trackId": "my_graph_v1_graph",
      "name": "my-graph.v1 graph",
      "assemblyNames": [
        "hg"
      ],
      "adapter": {{
        "type": "GfaTabixAdapter",
        "walksLocation": {{
          "uri": "my-graph.v1.ref.walks.gz"
        }},
        "assemblyNameToPanSN": {{
          "hg": "ref"
        }},
        "coarse": {{
          "uri": "my-graph.v1.fold10000",
          "foldBelowBp": 10000,
          "format": 2
        }}
      }},
      "displayDefaults": {{
        "showLabels": "none"
      }},
      "displays": [
        {{
          "type": "LinearGraphDisplay",
          "displayId": "my_graph_v1_graph-LinearGraphDisplay"
        }},
        {{
          "type": "LinearBasicDisplay",
          "displayId": "my_graph_v1_graph-LinearBasicDisplay"
        }}
      ]
    }},
    {{
      "type": "FeatureTrack",
      "trackId": "my_graph_v1_bubbles",
      "name": "my-graph.v1 bubbles",
      "assemblyNames": [
        "hg"
      ],
      "adapter": {{
        "type": "MinigraphBubbleAdapter",{bubbles}
    }},
    {{
      "type": "QuantitativeTrack",
      "trackId": "my_graph_v1_bubble_score",
      "name": "my-graph.v1 segments per bubble",
      "assemblyNames": [
        "hg"
      ],
      "adapter": {{
        "type": "MinigraphBubbleAdapter",{bubbles}
    }}
  ]
}}
"#
        )
    );
    assert_eq!(
        gunzip(&dir.join("my-graph.v1.bubbles.bed.gz")),
        "ref#1#chr\t4\t6\t4\t2\t0\t1\t2\t.\t.\t.\t1@4,4\n"
    );
    for kind in ["graph", "fold10000.graph"] {
        assert!(dir.join(format!("my-graph.v1.{kind}.bed.gz.tbi")).exists());
    }
    // a plain GFA's one index is the contig layout
    let index = gunzip(&dir.join("my-graph.v1.graph.bed.gz"));
    assert!(
        index.lines().next().unwrap().contains("layout:Z:contig"),
        "{index}"
    );
    // its tier is anchored, since the reference passes no segment twice
    let tier = gunzip(&dir.join("my-graph.v1.fold10000.graph.bed.gz"));
    assert!(
        tier.lines().next().unwrap().contains("layout:Z:anchored"),
        "{tier}"
    );
    fs::remove_dir_all(&dir).unwrap();
}

#[test]
fn a_segment_the_reference_reads_reversed_is_written_forward() {
    let dir = scratch();
    let snarls = dir.join("snarls.vcf");
    fs::write(
        &snarls,
        SNARLS.replace("CC\tG\t60\t.\tAT=>1>2>4", "GG\tG\t60\t.\tAT=>1<2>4"),
    )
    .unwrap();
    let prefix = dir.join("out");
    let output = build(
        &dir,
        &[
            &fixture("reversed.gfa"),
            "-o",
            prefix.to_str().unwrap(),
            "--reference",
            "ref",
            "--snarls",
            snarls.to_str().unwrap(),
        ],
        None,
    );
    assert!(output.status.success(), "{output:?}");
    let links = rows(&gunzip(&dir.join("out.graph.bed.gz")), "L");
    assert!(links.contains("\t1+\t2+\t"), "{links}");
    assert!(links.contains("\t2+\t4+\t"), "{links}");
    assert!(!links.contains('-'), "{links}");
    assert!(!dir.join("out.contig.graph.bed.gz").exists());
    assert_eq!(
        gunzip(&dir.join("out.bubbles.bed.gz")),
        "ref#1#chr\t4\t6\t4\t2\t0\t1\t2\t.\t.\t.\t1@4,4\n"
    );
    assert_eq!(
        rows(&gunzip(&dir.join("out.fold10000.graph.bed.gz")), "N"),
        "ref#1#chr\t0\t9\t1\t0\tref#1#chr\t0\t9\n"
    );
    fs::remove_dir_all(&dir).unwrap();
}

#[test]
fn without_gfatools_an_rgfa_from_stdin_builds_with_no_bubbles() {
    let dir = scratch();
    let output = build(
        &dir,
        &["-", "-o", dir.join("out").to_str().unwrap()],
        Some(&fixture("rgfa.gfa")),
    );
    assert!(output.status.success(), "{output:?}");
    assert!(String::from_utf8_lossy(&output.stderr).contains(
        "note: gfatools is not on PATH, so no bubble file or bubble tracks for this graph"
    ));
    assert!(!dir.join("out.bubbles.bed.gz").exists());
    assert_eq!(
        read(&dir.join("out.graph.json")),
        r#"{
  "schema": 1,
  "reference": null,
  "format": 2,
  "index": "out",
  "contig": "out.contig",
  "walks": null,
  "tier": {
    "prefix": "out.fold10000",
    "foldBelowBp": 10000,
    "format": 2,
    "csi": false
  },
  "bubbles": null
}
"#
    );
    assert_eq!(
        read(&dir.join("out.config.json")),
        format!(
            r#"{{
  "$schema": "https://jbrowse.org/jb2/schema/v5/config.json",
{PLUGIN}
  "tracks": [
    {{
      "type": "GraphTrack",
      "trackId": "out_graph",
      "name": "out graph",
      "assemblyNames": [
        "reference"
      ],
      "adapter": {{
        "type": "GfaTabixAdapter",
        "uri": "out",
        "format": 2,
        "coarse": {{
          "uri": "out.fold10000",
          "foldBelowBp": 10000,
          "format": 2
        }}
      }},
      "displayDefaults": {{
        "showLabels": "none"
      }},
      "displays": [
        {{
          "type": "LinearGraphDisplay",
          "displayId": "out_graph-LinearGraphDisplay"
        }},
        {{
          "type": "LinearBasicDisplay",
          "displayId": "out_graph-LinearBasicDisplay"
        }}
      ]
    }}
  ]
}}
"#
        )
    );
    assert_eq!(
        rows(&gunzip(&dir.join("out.graph.bed.gz")), "N"),
        "chr1\t0\t13\ts3\t1\tb#1#c\t100\t103\n\
         chr1\t0\t8\ts1\t0\tchr1\t0\t8\n\
         chr1\t8\t13\ts2\t0\tchr1\t8\t13\n"
    );
    fs::remove_dir_all(&dir).unwrap();
}

#[test]
fn gfatools_reads_the_graph_and_its_bubbles_are_sorted() {
    let dir = scratch();
    fake_gfatools(
        &dir,
        "printf 'chr1\\t8\\t8\\t2\\t1\\t0\\t0\\t0\\t-1\\t-1\\t-1\\ts1,s2\\t*\\t*\\n\
         b#1#c\\t100\\t103\\t1\\t1\\t0\\t3\\t3\\t-1\\t-1\\t-1\\ts3\\t*\\t*\\n'",
    );
    let output = build(
        &dir,
        &[
            &fixture("rgfa.gfa"),
            "-o",
            dir.join("out").to_str().unwrap(),
        ],
        None,
    );
    assert!(output.status.success(), "{output:?}");
    assert_eq!(
        read(&dir.join("stdin.gfa")),
        read(Path::new(&fixture("rgfa.gfa")))
    );
    assert_eq!(
        gunzip(&dir.join("out.bubbles.bed.gz")),
        "b#1#c\t100\t103\t1\t1\t0\t3\t3\t-1\t-1\t-1\ts3\t*\t*\n\
         chr1\t8\t8\t2\t1\t0\t0\t0\t-1\t-1\t-1\ts1,s2\t*\t*\n"
    );
    assert!(read(&dir.join("out.graph.json")).contains("\"bubbles\": \"out.bubbles.bed.gz\""));
    assert_eq!(
        read(&dir.join("out.config.json"))
            .matches("\"type\": \"MinigraphBubbleAdapter\"")
            .count(),
        2
    );
    fs::remove_dir_all(&dir).unwrap();
}

// s2 holds a run of 12 N and s5 one of 9, which is no gap. The first bubble has s2 between
// its ends, so it states no length and no bases. The second starts from it, and the third
// has s5 inside, so both read as gfatools wrote them. `bubbles --rgfa` and `build` agree
#[test]
fn a_bubble_with_a_gap_inside_states_no_length() {
    let dir = scratch();
    fake_gfatools(
        &dir,
        "printf 'chr1\\t4\\t18\\t4\\t2\\t0\\t3\\t14\\t-1\\t-1\\t-1\\ts1,s2,s3,s4\\tACG\\tANNNNNNNNNNNNC\\n\
         chr1\\t18\\t22\\t3\\t2\\t0\\t0\\t4\\t-1\\t-1\\t-1\\ts2,s4,s6\\t*\\tACGT\\n\
         chr1\\t26\\t37\\t3\\t2\\t0\\t0\\t11\\t-1\\t-1\\t-1\\ts6,s5,s7\\t*\\tANNNNNNNNNC\\n'",
    );
    let tags = |at: u32, rank: u32| format!("SN:Z:chr1\tSO:i:{at}\tSR:i:{rank}");
    let segments = [
        ("s1", "ACGT", 0, 0),
        ("s2", "ANNNNNNNNNNNNC", 4, 0),
        ("s3", "ACG", 4, 1),
        ("s4", "ACGT", 18, 0),
        ("s6", "ACGT", 22, 0),
        ("s5", "ANNNNNNNNNC", 26, 0),
        ("s7", "ACGT", 37, 0),
    ];
    let links = [
        "s1\t+\ts2",
        "s1\t+\ts3",
        "s2\t+\ts4",
        "s3\t+\ts4",
        "s4\t+\ts6",
        "s6\t+\ts5",
        "s6\t+\ts7",
        "s5\t+\ts7",
    ];
    let gfa: String = segments
        .iter()
        .map(|(id, bases, at, rank)| format!("S\t{id}\t{bases}\t{}\n", tags(*at, *rank)))
        .chain(links.iter().map(|link| format!("L\t{link}\t+\t0M\n")))
        .collect();
    let graph = dir.join("gapped.gfa");
    fs::write(&graph, gfa).unwrap();
    let rows = "chr1\t4\t18\t4\t2\t0\t.\t.\t1\t-1\t-1\ts1,s2,s3,s4\t*\t*\n\
                chr1\t18\t22\t3\t2\t0\t0\t4\t-1\t-1\t-1\ts2,s4,s6\t*\tACGT\n\
                chr1\t26\t37\t3\t2\t0\t0\t11\t-1\t-1\t-1\ts6,s5,s7\t*\tANNNNNNNNNC\n";
    let graph = graph.to_str().unwrap();
    let output = build(
        &dir,
        &[graph, "-o", dir.join("out").to_str().unwrap()],
        None,
    );
    assert!(output.status.success(), "{output:?}");
    assert_eq!(gunzip(&dir.join("out.bubbles.bed.gz")), rows);
    let output = Command::new(BINARY)
        .args(["bubbles", "--rgfa", graph, "-o"])
        .arg(dir.join("alone"))
        .env("PATH", &dir)
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    assert_eq!(gunzip(&dir.join("alone.bubbles.bed.gz")), rows);
    fs::remove_dir_all(&dir).unwrap();
}

// A failed gfatools costs the bubbles only, as a missing one does.
fn build_past_failing_gfatools(script: &str) -> String {
    let dir = scratch();
    fake_gfatools(&dir, script);
    let output = build(
        &dir,
        &[
            &fixture("rgfa.gfa"),
            "-o",
            dir.join("out").to_str().unwrap(),
        ],
        None,
    );
    assert!(output.status.success(), "{output:?}");
    assert!(!dir.join("out.bubbles.bed.gz").exists());
    assert!(read(&dir.join("out.graph.json")).contains("\"bubbles\": null"));
    assert!(!read(&dir.join("out.config.json")).contains("MinigraphBubbleAdapter"));
    fs::remove_dir_all(&dir).unwrap();
    String::from_utf8_lossy(&output.stderr).into_owned()
}

#[test]
fn a_failing_gfatools_leaves_a_note_and_no_bubbles() {
    let stderr = build_past_failing_gfatools("echo 'reading' >&2; echo 'bad graph' >&2; exit 3");
    assert!(
        stderr.contains(
            "note: gfatools bubble failed (exit status: 3): reading; bad graph, \
             so no bubble file or bubble tracks for this graph"
        ),
        "{stderr}"
    );
}

#[test]
fn a_crashing_gfatools_leaves_a_note_naming_the_signal() {
    let stderr = build_past_failing_gfatools("echo 'about to crash' >&2; kill -SEGV $$");
    assert!(
        stderr.contains("note: gfatools bubble failed (signal: 11 (SIGSEGV)"),
        "{stderr}"
    );
    assert!(
        stderr.contains("about to crash, so no bubble file"),
        "{stderr}"
    );
}

#[test]
fn a_gfatools_that_writes_no_bubbles_leaves_a_note() {
    let stderr = build_past_failing_gfatools("cat > /dev/null; echo 'not a bubble'");
    assert!(
        stderr.contains(
            "note: gfatools bubble wrote a row with no coordinates: not a bubble, \
             so no bubble file"
        ),
        "{stderr}"
    );
}

// One assembly's paths, so no --reference, which would keep gfatools from
// starting
#[test]
fn a_plain_gfa_needs_no_gfatools() {
    let dir = scratch();
    fake_gfatools(&dir, "echo 'should not finish' >&2; exit 3");
    let gfa = dir.join("one.gfa");
    fs::write(
        &gfa,
        read(Path::new(&fixture("paths.gfa"))).replace("alt#1#ctg", "ref#1#ctg"),
    )
    .unwrap();
    let output = build(
        &dir,
        &[
            gfa.to_str().unwrap(),
            "-o",
            dir.join("out").to_str().unwrap(),
        ],
        None,
    );
    assert!(output.status.success(), "{output:?}");
    assert!(String::from_utf8_lossy(&output.stderr).contains("note: no --snarls given"));
    let manifest = read(&dir.join("out.graph.json"));
    assert!(manifest.contains("\"bubbles\": null"));
    assert!(manifest.contains("\"prefix\": \"out.fold50\""));
    fs::remove_dir_all(&dir).unwrap();
}

#[test]
fn a_reference_past_512_mb_gets_csi_indexes_and_tracks_that_read_them() {
    let dir = scratch();
    let gfa = dir.join("big.gfa");
    fs::write(
        &gfa,
        "S\t1\t*\tLN:i:600000000\nS\t2\tACGT\nL\t1\t+\t2\t+\t0M\nP\tref#1#chr\t1+,2+\t*\n",
    )
    .unwrap();
    let output = build(
        &dir,
        &[
            gfa.to_str().unwrap(),
            "-o",
            dir.join("out").to_str().unwrap(),
        ],
        None,
    );
    assert!(output.status.success(), "{output:?}");
    for file in ["graph", "fold50.graph"] {
        assert!(
            dir.join(format!("out.{file}.bed.gz.csi")).exists(),
            "{file}"
        );
        assert!(
            !dir.join(format!("out.{file}.bed.gz.tbi")).exists(),
            "{file}"
        );
    }
    let config = read(&dir.join("out.config.json"));
    assert!(
        config.contains("\"uri\": \"out\",\n        \"format\": 2,\n        \"csi\": true,"),
        "{config}"
    );
    assert_eq!(config.matches("\"csi\"").count(), 1, "{config}");
    fs::remove_dir_all(&dir).unwrap();
}

// The first untagged S line comes after 100,000 tagged ones, past where an
// earlier version stopped looking and took the graph for an rGFA.
#[test]
fn a_late_untagged_segment_makes_a_plain_gfa() {
    let dir = scratch();
    fake_gfatools(&dir, "echo 'should not finish' >&2; exit 3");
    let n = 100_001;
    let mut gfa = String::new();
    for i in 0..n {
        gfa += &format!("S\ts{i}\tA");
        if i < n - 1 {
            gfa += &format!("\tSN:Z:chr\tSO:i:{i}\tSR:i:0");
        }
        gfa += "\n";
    }
    let steps: Vec<String> = (0..n).map(|i| format!("s{i}+")).collect();
    gfa += &format!("P\tref\t{}\t*\n", steps.join(","));
    let graph = dir.join("late.gfa");
    fs::write(&graph, gfa).unwrap();
    let output = build(
        &dir,
        &[
            graph.to_str().unwrap(),
            "-o",
            dir.join("out").to_str().unwrap(),
        ],
        None,
    );
    assert!(output.status.success(), "{output:?}");
    assert!(read(&dir.join("out.graph.json")).contains("\"prefix\": \"out.fold50\""));
    fs::remove_dir_all(&dir).unwrap();
}

#[test]
fn a_partly_tagged_graph_with_no_paths_skips_gfatools() {
    let dir = scratch();
    fake_gfatools(&dir, "echo 'should not finish' >&2; exit 3");
    let graph = dir.join("partly.gfa");
    fs::write(
        &graph,
        "S\ta\tAAAA\tSN:Z:chr\tSO:i:0\tSR:i:0\nS\tb\tCC\nL\ta\t+\tb\t+\t0M\n",
    )
    .unwrap();
    let output = build(
        &dir,
        &[
            graph.to_str().unwrap(),
            "-o",
            dir.join("out").to_str().unwrap(),
        ],
        None,
    );
    assert!(output.status.success(), "{output:?}");
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(
        stderr.contains("not every S line has an SN tag"),
        "{stderr}"
    );
    assert!(read(&dir.join("out.graph.json")).contains("\"bubbles\": null"));
    fs::remove_dir_all(&dir).unwrap();
}

#[test]
fn build_writes_the_contig_index_the_bare_command_writes() {
    for (gfa, reference) in [
        ("alleles.gfa", &[][..]),
        ("paths.gfa", &["--reference", "ref#1"]),
        ("rgfa.gfa", &[]),
        ("cactus.gfa", &["--reference", "GI262359905"]),
        ("ecoli_pggb_subgraph.gfa", &["--reference", "K12#1"]),
        ("ecoli_rgfa_slice.gfa", &[]),
    ] {
        let dir = scratch();
        let gfa = fixture(gfa);
        let prefix = dir.join("out");
        let mut args = vec![gfa.as_str(), "-o", prefix.to_str().unwrap()];
        args.extend(reference);
        let output = build(&dir, &args, None);
        assert!(output.status.success(), "{gfa}: {output:?}");
        let output = spawn(
            Command::new(BINARY)
                .args([&gfa, "--layout", "contig", "-o"])
                .arg(dir.join("index"))
                .args(reference)
                .stdin(Stdio::null())
                .stdout(Stdio::piped())
                .stderr(Stdio::piped()),
        )
        .wait_with_output()
        .unwrap();
        assert!(output.status.success(), "{gfa}: {output:?}");
        // an rGFA's contig layout sits beside its anchored index; a plain
        // GFA's is its one index
        let contig = if reference.is_empty() {
            "out.contig.graph.bed.gz"
        } else {
            assert!(!dir.join("out.contig.graph.bed.gz").exists(), "{gfa}");
            "out.graph.bed.gz"
        };
        assert_eq!(
            fs::read(dir.join(contig)).unwrap(),
            fs::read(dir.join("index.graph.bed.gz")).unwrap(),
            "{gfa}"
        );
        fs::remove_dir_all(&dir).unwrap();
    }
}

fn bare(args: &[&str]) {
    let output = spawn(
        Command::new(BINARY)
            .args(args)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped()),
    )
    .wait_with_output()
    .unwrap();
    assert!(output.status.success(), "{args:?}: {output:?}");
}

// The tier `fold` writes with the options the hosted ones are made with, and
// the walk file --walks writes: `build` differs from them in nothing
#[test]
fn build_writes_the_walk_file_and_tier_the_bare_commands_write() {
    for (gfa, reference, sample, below, layout) in [
        ("paths.gfa", "ref#1", "ref", "10000", "anchored"),
        (
            "cactus.gfa",
            "GI262359905",
            "GI262359905",
            "10000",
            "anchored",
        ),
        ("ecoli_pggb_subgraph.gfa", "K12", "K12", "10000", "anchored"),
        // R passes 2 and 3 twice
        ("walks-repeat.gfa", "R", "R", "50", "contig"),
    ] {
        let dir = scratch();
        let gfa = fixture(gfa);
        let at = |name: &str| dir.join(name).to_str().unwrap().to_string();
        let output = build(
            &dir,
            &[&gfa, "-o", &at("out"), "--reference", reference],
            None,
        );
        assert!(output.status.success(), "{gfa}: {output:?}");
        bare(&[&gfa, "--walks", "--refs", sample, "-o", &at("bare")]);
        #[rustfmt::skip]
        bare(&["fold", &gfa, "--reference", reference, "--below", below, "--layout", layout,
            "--drop-n-skips", "-o", &at(&format!("bare.fold{below}"))]);
        for file in [
            format!("{sample}.walks.gz"),
            format!("{sample}.walks.gz.idx"),
            format!("fold{below}.graph.bed.gz"),
        ] {
            assert_eq!(
                fs::read(dir.join(format!("out.{file}"))).unwrap(),
                fs::read(dir.join(format!("bare.{file}"))).unwrap(),
                "{gfa} {file}"
            );
        }
        // the switch reads the graph, and the header is what a reader reads
        let walks = gunzip(&dir.join(format!("out.{sample}.walks.gz")));
        assert_eq!(
            walks.lines().next().unwrap().contains("\trevisited:i:0\t"),
            below == "10000",
            "{gfa}"
        );
        let config = read(&dir.join("out.config.json"));
        assert!(
            config.contains(&format!("\"uri\": \"out.{sample}.walks.gz\"")),
            "{config}"
        );
        assert!(!config.contains("\"uri\": \"out\""), "{config}");
        fs::remove_dir_all(&dir).unwrap();
    }
}

// Each of these built before there was a walk file, and builds the same now
#[test]
fn a_graph_no_walk_file_suits_keeps_the_fine_index_and_says_why() {
    let paths = read(Path::new(&fixture("paths.gfa")));
    let named = |from: &str, to: &str| paths.replace(from, to);
    for (gfa, args, why) in [
        (
            "S\ta\tAAAA\nS\tb\tCC\nL\ta\t+\tb\t+\t0M\nP\tref\ta+,b+\t*\nP\talt\ta+\t*\n".into(),
            &["--reference", "ref"][..],
            "it takes integer segment names, and a is not one",
        ),
        (
            read(Path::new(&fixture("diploid.gfa"))),
            &["--reference", "ref#1"],
            "a track draws one haplotype as the reference, and ref has 2",
        ),
        (
            read(Path::new(&fixture("genome.gfa"))),
            &["--reference", "chr1,chr2"],
            "it is one reference sample's, and the reference paths here name 2",
        ),
        (
            named("ref#1#chr", "50%"),
            &["--reference", "50%"],
            "it is named for the reference, and 50% has one of / \\ ? %",
        ),
        (
            named("alt#1#ctg", "ref#1#ctg"),
            &[],
            "the graph has no path but the reference's",
        ),
    ] {
        let dir = scratch();
        let graph = dir.join("graph.gfa");
        fs::write(&graph, gfa).unwrap();
        let prefix = dir.join("out");
        let mut all = vec![graph.to_str().unwrap(), "-o", prefix.to_str().unwrap()];
        all.extend(args);
        falls_back(&dir, &build(&dir, &all, None), why);
    }
    let dir = scratch();
    let prefix = dir.join("out");
    let args = ["-", "-o", prefix.to_str().unwrap(), "--reference", "ref"];
    let output = build(&dir, &args, Some(&fixture("paths.gfa")));
    falls_back(
        &dir,
        &output,
        "it takes several reads of the GFA, and stdin or a pipe gives one",
    );
}

// `samtools faidx` names a cut locus `chr6:101-115`, and pggb's DRB1 example has
// `gi|568815592:32578768-32589835`. JBrowse reads `a:b` as a scheme and `./a:b` as
// a file beside the config
#[test]
fn a_locus_named_by_its_range_gets_a_walk_file() {
    for (reference, prefix) in [
        ("chr6:101-115", "out"),
        ("gi|568815592:32578768-32589835", "out"),
        ("ref", "chr6:101-115"),
    ] {
        let dir = scratch();
        let graph = dir.join("graph.gfa");
        let gfa = read(Path::new(&fixture("paths.gfa"))).replace("ref#1#chr", reference);
        fs::write(&graph, gfa).unwrap();
        let out = dir.join(prefix);
        #[rustfmt::skip]
        let args = [graph.to_str().unwrap(), "-o", out.to_str().unwrap(), "--reference", reference];
        let output = build(&dir, &args, None);
        assert!(output.status.success(), "{output:?}");
        let walks = format!("{prefix}.{reference}.walks.gz");
        assert!(dir.join(&walks).exists() && dir.join(format!("{walks}.idx")).exists());
        let manifest = read(&dir.join(format!("{prefix}.graph.json")));
        assert!(
            manifest.contains(&format!("\"walks\": \"{walks}\"")),
            "{manifest}"
        );
        let config = read(&dir.join(format!("{prefix}.config.json")));
        assert!(
            config.contains(&format!("\"uri\": \"./{walks}\"")),
            "{config}"
        );
        let dot = if prefix.contains(':') { "./" } else { "" };
        let tier = format!("\"uri\": \"{dot}{prefix}.fold10000\"");
        assert!(config.contains(&tier), "{config}");
        fs::remove_dir_all(dir).unwrap();
    }
}

// Opened a second time, a named pipe whose writer is done blocks for ever
#[test]
fn a_named_pipe_is_read_once() {
    let dir = scratch();
    let pipe = dir.join("pipe.gfa");
    assert!(
        spawn(Command::new("mkfifo").arg(&pipe))
            .wait()
            .unwrap()
            .success()
    );
    let writer = {
        let (pipe, gfa) = (pipe.clone(), fs::read(fixture("paths.gfa")).unwrap());
        std::thread::spawn(move || fs::write(pipe, gfa).unwrap())
    };
    let prefix = dir.join("out");
    #[rustfmt::skip]
    let args = [pipe.to_str().unwrap(), "-o", prefix.to_str().unwrap(), "--reference", "ref"];
    let output = build(&dir, &args, None);
    writer.join().unwrap();
    falls_back(
        &dir,
        &output,
        "it takes several reads of the GFA, and stdin or a pipe gives one",
    );
}

fn falls_back(dir: &Path, output: &Output, why: &str) {
    assert!(output.status.success(), "{output:?}");
    let stderr = String::from_utf8_lossy(&output.stderr);
    let note = format!("note: no walk file for this graph: {why}\n");
    assert!(stderr.contains(&note), "{stderr}");
    assert!(read(&dir.join("out.graph.json")).contains("\"walks\": null"));
    let config = read(&dir.join("out.config.json"));
    assert!(config.contains("\"uri\": \"out\""), "{config}");
    assert!(config.contains("\"uri\": \"out.fold50\""), "{config}");
    assert!(!config.contains("walksLocation"), "{config}");
    let tier = gunzip(&dir.join("out.fold50.graph.bed.gz"));
    assert!(tier.lines().next().unwrap().contains("layout:Z:contig"));
    let left: Vec<_> = fs::read_dir(dir)
        .unwrap()
        .map(|entry| entry.unwrap().file_name().into_string().unwrap())
        .filter(|name| name.contains("walks"))
        .collect();
    assert_eq!(left, Vec::<String>::new());
    fs::remove_dir_all(dir).unwrap();
}

// The walk writer refuses some graphs the index takes, and `build` goes on
#[test]
fn an_error_from_the_walk_writer_is_a_note() {
    let dir = scratch();
    let graph = dir.join("graph.gfa");
    // the reference stays below 2^53, where a walk file's coordinates end, and
    // the other path does not
    fs::write(
        &graph,
        "S\t1\tAAAA\nS\t2\tCC\nL\t1\t+\t2\t+\t0M\nW\tref\t1\tchr\t0\t6\t>1>2\n\
         W\talt\t1\tctg\t9007199254740992\t9007199254740996\t>1\n",
    )
    .unwrap();
    let prefix = dir.join("out");
    let args = [
        graph.to_str().unwrap(),
        "-o",
        prefix.to_str().unwrap(),
        "--reference",
        "ref",
    ];
    // a walk file already there is the user's, and stays
    let kept = dir.join("out.ref.walks.gz");
    fs::write(&kept, "kept").unwrap();
    let output = build(&dir, &args, None);
    assert_eq!(read(&kept), "kept");
    fs::remove_file(&kept).unwrap();
    let why = format!(
        "{}: line 5: path alt#1#ctg ends at 9007199254740996, past 2^53, the highest coordinate a \
         walk file states",
        graph.display()
    );
    falls_back(&dir, &output, &why);
}

// N under a reference link is an assembly gap. The fine index keeps the link,
// as the graph states it
#[test]
fn the_tier_leaves_out_a_link_across_an_assembly_gap() {
    let dir = scratch();
    let graph = dir.join("gap.gfa");
    let (bases, gap) = ("A".repeat(20_000), "N".repeat(20_000));
    let text = |middle: &str| {
        format!(
            "S\t1\t{bases}\nS\t2\t{middle}\nS\t3\t{bases}\n\
             L\t1\t+\t2\t+\t0M\nL\t2\t+\t3\t+\t0M\nL\t1\t+\t3\t+\t0M\n\
             W\tref\t0\tchr\t0\t60000\t>1>2>3\nW\talt\t0\tctg\t0\t40000\t>1>3\n"
        )
    };
    let prefix = dir.join("out");
    let args = [
        graph.to_str().unwrap(),
        "-o",
        prefix.to_str().unwrap(),
        "--reference",
        "ref",
    ];
    for (middle, kept) in [(&gap, false), (&bases, true)] {
        fs::write(&graph, text(middle)).unwrap();
        let output = build(&dir, &args, None);
        assert!(output.status.success(), "{output:?}");
        let tier = rows(&gunzip(&dir.join("out.fold10000.graph.bed.gz")), "L");
        assert_eq!(tier.contains("\t1+\t3+\t"), kept, "{tier}");
        let fine = rows(&gunzip(&dir.join("out.graph.bed.gz")), "L");
        assert!(fine.contains("\t1+\t3+\t"), "{fine}");
    }
    fs::remove_dir_all(&dir).unwrap();
}

#[test]
fn a_graph_and_an_output_prefix_are_required() {
    let output = spawn(
        Command::new(BINARY)
            .args(["build", "x.gfa"])
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped()),
    )
    .wait_with_output()
    .unwrap();
    assert_eq!(output.status.code(), Some(2));
}

// The rows of `snarls` built with `gfa`, and what the build said
fn bubbles_with(dir: &Path, gfa: &str, reference: &str, snarls: &str) -> (String, String) {
    let vcf = dir.join("snarls.vcf");
    fs::write(&vcf, snarls).unwrap();
    let (out, vcf) = (dir.join("out"), vcf.to_str().unwrap());
    let out = out.to_str().unwrap();
    let args = [gfa, "-o", out, "--reference", reference, "--snarls", vcf];
    let output = build(dir, &args, None);
    let said = String::from_utf8_lossy(&output.stderr).into_owned();
    assert!(output.status.success(), "{said}");
    (gunzip(&dir.join("out.bubbles.bed.gz")), said)
}

const NAMED: &str = "S\tsa\tACGT\nS\tsb\tG\nS\tsc\tT\nS\tsd\tACGA\n\
                     L\tsa\t+\tsb\t+\t0M\nL\tsa\t+\tsc\t+\t0M\nL\tsb\t+\tsd\t+\t0M\n\
                     L\tsc\t+\tsd\t+\t0M\nP\tx\tsa+,sb+,sd+\t*\nP\ty\tsa+,sc+,sd+\t*\n";

// vg numbers segments anew where their names are no integers, and HPRC's pggb
// VCFs number a genome's where its chromosomes' graphs each count from 1. The
// spans, sizes and inversions are right all the same
#[test]
fn a_snarl_vcf_numbered_as_another_graph_gives_bubbles_without_ids() {
    let dir = scratch();
    let gfa = dir.join("g.gfa");
    fs::write(&gfa, NAMED).unwrap();
    let gfa = gfa.to_str().unwrap();
    let own = "x\t5\t>sa>sd\tG\tT\t60\t.\tAT=>sa>sb>sd,>sa>sc>sd;LV=0\n";
    let (rows, said) = bubbles_with(&dir, gfa, "x", own);
    assert_eq!(rows, "x\t4\t5\t4\t2\t0\t1\t1\t.\t.\t.\tsa@4,sd\n");
    assert!(!said.contains("note: the snarl"), "{said}");
    for (walks, why) in [
        (">1>2>4,>1>3>4", "has the segment 1, which the graph lacks"),
        // vg's new numbers can all be names the graph has
        (
            ">sb>sc>sd,>sb>sd",
            "steps from sb to sc, which no link joins",
        ),
    ] {
        let vcf = format!("x\t5\t>1>4\tG\tT\t60\t.\tAT={walks};LV=0\n");
        let (rows, said) = bubbles_with(&dir, gfa, "x", &vcf);
        assert!(rows.starts_with("x\t4\t5\t"), "{rows}");
        assert!(rows.ends_with("\t.\t.\t.\t\n"), "{rows}");
        assert!(
            said.contains(why) && said.contains("vg deconstruct -O"),
            "{said}"
        );
    }
    fs::remove_dir_all(&dir).unwrap();
}

// Snarls a graph of a part can't hold: on another contig, past its end, and ones
// whose first or last segment is just outside it
#[test]
fn snarls_outside_the_graph_are_not_held_to_it() {
    let dir = scratch();
    let gfa = dir.join("g.gfa");
    fs::write(&gfa, NAMED.replace("P\tx\t", "P\tx#1#c\t")).unwrap();
    let gfa = gfa.to_str().unwrap();
    let away = ">70>71>73,>70>72>73";
    for (contig, pos, checked) in [
        ("x#1#c", 5, true),
        ("c", 5, true),
        ("z#1#c", 5, false),
        ("x#1#c", 1, false),
        ("x#1#c", 9, false),
        ("x#1#c", 5000, false),
    ] {
        let vcf = format!("{contig}\t{pos}\t>70>73\tG\tT\t60\t.\tAT={away};LV=0\n");
        let (rows, said) = bubbles_with(&dir, gfa, "x", &vcf);
        assert_eq!(rows.contains("70@"), !checked, "{contig}:{pos}: {rows}");
        assert_eq!(
            said.contains("no segment id was checked"),
            !checked,
            "{said}"
        );
    }
    fs::remove_dir_all(&dir).unwrap();
}

// odgi extract names a path by its range, which the index takes off
#[test]
fn a_bubble_on_an_extracted_path_is_where_the_index_has_it() {
    let dir = scratch();
    let gfa = dir.join("g.gfa");
    fs::write(&gfa, NAMED.replace("P\tx\t", "P\tx#1#c:100-109\t")).unwrap();
    for contig in ["x#1#c:100-109", "c:100-109"] {
        let vcf = format!("{contig}\t5\t>sa>sd\tG\tT\t60\t.\tAT=>sa>sb>sd,>sa>sc>sd;LV=0\n");
        let (rows, _) = bubbles_with(&dir, gfa.to_str().unwrap(), "x", &vcf);
        assert!(rows.starts_with("x#1#c\t104\t105\t"), "{contig}: {rows}");
        assert!(rows.ends_with("sa@104,sd\n"), "{contig}: {rows}");
    }
    // the contig of the very name, where the reference has a bare one too
    let both = NAMED
        .replace("P\tx\t", "P\tx#1#c:100-109\t")
        .replace("P\ty\t", "P\tc:100-109\t");
    fs::write(&gfa, both).unwrap();
    for contig in ["x#1#c", "c"] {
        let vcf =
            format!("{contig}:100-109\t5\t>sa>sd\tG\tT\t60\t.\tAT=>sa>sb>sd,>sa>sc>sd;LV=0\n");
        let (rows, _) = bubbles_with(&dir, gfa.to_str().unwrap(), "x,c", &vcf);
        assert!(rows.starts_with(&format!("{contig}\t104\t105\t")), "{rows}");
    }
    fs::remove_dir_all(&dir).unwrap();
}

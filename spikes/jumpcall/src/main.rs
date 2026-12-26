// jumpcall: what each haplotype's jumps over the reference are, from a GFA with its bases. A spike.
//
//   jumpcall <graph.gfa> --reference <sample> [--min 1000] [--evidence <out.tsv>] > calls.vcf
//
// It takes the calling out of the viewer. The viewer sees lengths, in a window. This sees the bases of every contig a
// haplotype has in the graph, so it asks of a jump: are the words of the DNA it passes there as often in this haplotype
// as in the reference? No window, and no guess from a piece's size.
//
//   lost      the haplotype has fewer of most of the words
//   kept      it has them as often as the reference, so the copy is elsewhere in it
//   turned    kept, and its hits run against the contig's way at the jump
//   part      between the two
//   unknown   N in what is passed or in what is there instead, or contig that the graph left out
//
// `lost` is written to the VCF as <DEL>, a stretch read backwards between two read forwards as <INV>. The rest is in the
// evidence table alone.
use std::collections::{BTreeMap, HashMap};
use std::io::{BufRead, BufReader, BufWriter, Write};

const K: usize = 31;
// What share of the words has to be short for `lost`, and may be for `kept`. The evidence has the share itself
const LOST: f64 = 0.8;
const KEPT: f64 = 0.2;

struct Walk {
    haplotype: String,
    contig: String,
    start: u64,
    // node, and whether it is read reversed
    steps: Vec<(u32, bool)>,
}

#[derive(Default)]
struct Graph {
    seqs: Vec<Vec<u8>>,
    ids: HashMap<String, u32>,
    walks: Vec<Walk>,
}

fn read_gfa(path: &str) -> Result<Graph, String> {
    let file = std::fs::File::open(path).map_err(|e| format!("{path}: {e}"))?;
    let mut g = Graph::default();
    let mut routes = Vec::new();
    for line in BufReader::with_capacity(1 << 20, file).lines() {
        let line = line.map_err(|e| format!("{path}: {e}"))?;
        let c: Vec<&str> = line.split('\t').collect();
        match c[0] {
            "S" if c.len() > 2 => {
                if c[2] == "*" {
                    return Err(format!("{path}: segment {} has no bases, and jumpcall reads them", c[1]));
                }
                g.ids.insert(c[1].to_string(), g.seqs.len() as u32);
                g.seqs.push(c[2].to_ascii_uppercase().into_bytes());
            }
            "W" if c.len() > 6 => {
                let steps = c[6].to_string();
                routes.push((format!("{}#{}", c[1], c[2]), c[3].to_string(), c[4].parse().unwrap_or(0), steps, true));
            }
            "P" if c.len() > 2 => {
                let mut name = c[1].splitn(3, '#');
                let (a, b, rest) = (name.next().unwrap_or(""), name.next(), name.next());
                // sample#hap#contig:start-end, or sample#contig:start-end
                let (hap, contig) = match rest {
                    Some(contig) => (format!("{a}#{}", b.unwrap_or("0")), contig),
                    None => (format!("{a}#0"), b.unwrap_or(a)),
                };
                let (contig, start) = match contig.rsplit_once(':') {
                    Some((n, r)) => match r.split_once('-').and_then(|(s, _)| s.parse().ok()) {
                        Some(s) => (n, s),
                        None => (contig, 0),
                    },
                    None => (contig, 0),
                };
                routes.push((hap, contig.to_string(), start, c[2].to_string(), false));
            }
            _ => {}
        }
    }
    for (haplotype, contig, start, text, is_w) in routes {
        let mut steps = Vec::new();
        let mut add = |name: &str, back: bool| -> Result<(), String> {
            let id = g.ids.get(name).ok_or_else(|| format!("{contig}: no segment {name}"))?;
            steps.push((*id, back));
            Ok(())
        };
        if is_w {
            let mut from = 0;
            for (i, ch) in text.char_indices().skip(1).chain([(text.len(), '>')]) {
                if ch == '>' || ch == '<' {
                    add(&text[from + 1..i], text.as_bytes()[from] == b'<')?;
                    from = i;
                }
            }
        } else {
            for s in text.split(',').filter(|s| !s.is_empty()) {
                add(&s[..s.len() - 1], s.ends_with('-'))?;
            }
        }
        g.walks.push(Walk { haplotype, contig, start, steps });
    }
    Ok(g)
}

fn complement(b: u8) -> u8 {
    match b {
        b'A' => b'T',
        b'C' => b'G',
        b'G' => b'C',
        b'T' => b'A',
        _ => b'N',
    }
}
fn spell(g: &Graph, steps: &[(u32, bool)], out: &mut Vec<u8>) {
    for &(id, back) in steps {
        let s = &g.seqs[id as usize];
        if back { out.extend(s.iter().rev().map(|&b| complement(b))) } else { out.extend_from_slice(s) }
    }
}
// each 31-letter word without N, as the lesser of its two strands, and whether that is the other strand
fn words(seq: &[u8], mut each: impl FnMut(u64, bool)) {
    let mask = (1u64 << (2 * K)) - 1;
    let (mut f, mut r, mut n) = (0u64, 0u64, 0usize);
    for &b in seq {
        let v = match b { b'A' => 0u64, b'C' => 1, b'G' => 2, b'T' => 3, _ => { n = 0; continue } };
        f = ((f << 2) | v) & mask;
        r = (r >> 2) | ((3 - v) << (2 * (K - 1)));
        n += 1;
        if n >= K { each(f.min(r), r < f) }
    }
}

struct Jump {
    walk: usize,
    refseq: usize,
    start: u64,
    end: u64,
    back: bool,
    own: u64,
    own_n: bool,
    missing: u64,
}
#[derive(Clone, Copy)]
struct Placed { refseq: usize, start: u64, end: u64, back: bool }

struct Place { start: u64, end: u64, refseq: usize, back: bool }
type Tally = [u32; 2];

fn main() {
    if let Err(e) = run() {
        eprintln!("jumpcall: {e}");
        std::process::exit(1);
    }
}

fn run() -> Result<(), String> {
    let mut args = std::env::args().skip(1);
    let (mut gfa, mut reference, mut min, mut evidence) = (None, None, 1000u64, None);
    while let Some(a) = args.next() {
        let mut value = || args.next().ok_or(format!("{a} needs a value"));
        match a.as_str() {
            "--reference" => reference = Some(value()?),
            "--min" => min = value()?.parse().map_err(|e| format!("--min: {e}"))?,
            "--evidence" => evidence = Some(value()?),
            _ if a.starts_with('-') => return Err(format!("no option {a}")),
            _ => gfa = Some(a),
        }
    }
    let gfa = gfa.ok_or("usage: jumpcall <graph.gfa> --reference <sample> [--min 1000] [--evidence <out.tsv>]")?;
    let reference = reference.ok_or("--reference names the sample whose walks are the ruler")?;
    let g = read_gfa(&gfa)?;
    let is_ref = |w: &Walk| w.haplotype.split('#').next() == Some(reference.as_str());

    // where the reference passes each node
    let refs: Vec<usize> = (0..g.walks.len()).filter(|&i| is_ref(&g.walks[i])).collect();
    if refs.is_empty() { return Err(format!("no walk of {reference}")) }
    let mut passes: Vec<Vec<Placed>> = (0..g.seqs.len()).map(|_| Vec::new()).collect();
    let mut ref_seqs = Vec::new();
    for (r, &i) in refs.iter().enumerate() {
        let w = &g.walks[i];
        let mut at = w.start;
        for &(id, back) in &w.steps {
            let end = at + g.seqs[id as usize].len() as u64;
            passes[id as usize].push(Placed { refseq: r, start: at, end, back });
            at = end;
        }
        let mut s = Vec::new();
        spell(&g, &w.steps, &mut s);
        ref_seqs.push(s);
    }

    // the walks of a contig in its order, as one contig can have several with a stretch left out between them
    let mut contigs: BTreeMap<(&str, &str), Vec<usize>> = BTreeMap::new();
    for (i, w) in g.walks.iter().enumerate().filter(|(_, w)| !is_ref(w)) {
        contigs.entry((&w.haplotype, &w.contig)).or_default().push(i);
    }
    let mut jumps: Vec<Jump> = Vec::new();
    let mut turned: Vec<(usize, Place)> = Vec::new();
    let mut covers: HashMap<&str, Vec<Placed>> = HashMap::new();
    for ((hap, _), walks) in &mut contigs {
        walks.sort_by_key(|&i| g.walks[i].start);
        let mut last: Option<Placed> = None;
        let (mut own, mut own_n, mut missing) = (0u64, false, 0u64);
        let mut runs: Vec<Place> = Vec::new();
        let mut at = None;
        for &i in walks.iter() {
            let w = &g.walks[i];
            if let Some(at) = at { missing += w.start.saturating_sub(at) }
            let mut here = w.start;
            for &(id, back) in &w.steps {
                let seq = &g.seqs[id as usize];
                here += seq.len() as u64;
                let on = &passes[id as usize];
                if on.is_empty() {
                    own += seq.len() as u64;
                    own_n |= seq.contains(&b'N');
                    continue;
                }
                // of several passes, the one the walk goes straight on to, or else the nearest
                let way = |p: &Placed| p.back != back;
                let far = |p: &Placed| match last {
                    Some(l) if l.refseq == p.refseq && l.back == way(p) => {
                        if l.back { l.start.abs_diff(p.end) } else { l.end.abs_diff(p.start) }
                    }
                    Some(l) if l.refseq == p.refseq => l.end.abs_diff(p.start) + (1 << 40),
                    _ => 0,
                };
                let p = on.iter().min_by_key(|p| far(p)).unwrap();
                let now = Placed { back: way(p), ..*p };
                if let Some(l) = last && l.refseq == now.refseq && l.back == now.back {
                    let (start, end) = if now.back { (now.end, l.start) } else { (l.end, now.start) };
                    if end >= start + min {
                        jumps.push(Jump { walk: i, refseq: now.refseq, start, end, back: now.back, own, own_n, missing });
                    }
                }
                match runs.last_mut() {
                    Some(r) if r.refseq == now.refseq && r.back == now.back => {
                        r.start = r.start.min(now.start);
                        r.end = r.end.max(now.end);
                    }
                    _ => runs.push(Place { start: now.start, end: now.end, refseq: now.refseq, back: now.back }),
                }
                covers.entry(hap).or_default().push(now);
                (last, own, own_n, missing) = (Some(now), 0, false, 0);
            }
            at = Some(here);
        }
        for r in runs.windows(3) {
            let [a, b, c] = r else { continue };
            if a.back == c.back && a.refseq == c.refseq && b.refseq == a.refseq && b.end - b.start >= min {
                turned.push((walks[0], Place { start: b.start, end: b.end, refseq: b.refseq, back: b.back }));
            }
        }
    }

    // the words of every stretch jumped over, then how often the reference and each haplotype have them
    let mut wanted: HashMap<u64, Tally> = HashMap::new();
    let stretch = |j: &Jump| {
        let from = g.walks[refs[j.refseq]].start;
        &ref_seqs[j.refseq][(j.start - from) as usize..(j.end - from) as usize]
    };
    let mut places: BTreeMap<(usize, u64, u64), Vec<usize>> = BTreeMap::new();
    for (i, j) in jumps.iter().enumerate() { places.entry((j.refseq, j.start, j.end)).or_default().push(i) }
    let mut lists: HashMap<(usize, u64, u64), HashMap<u64, bool>> = HashMap::new();
    for (key, js) in &places {
        let mut list = HashMap::new();
        words(stretch(&jumps[js[0]]), |w, r| { list.entry(w).or_insert(r); wanted.entry(w).or_default(); });
        lists.insert(*key, list);
    }
    for s in &ref_seqs { words(s, |w, r| if let Some(n) = wanted.get_mut(&w) { n[r as usize] += 1 }) }
    let mut by_hap: BTreeMap<&str, Vec<usize>> = BTreeMap::new();
    for (i, j) in jumps.iter().enumerate() { by_hap.entry(&g.walks[j.walk].haplotype).or_default().push(i) }

    let mut verdict: Vec<(&str, f64)> = vec![("", 0.0); jumps.len()];
    for (hap, js) in &by_hap {
        let mut has: HashMap<u64, Tally> = HashMap::new();
        for w in g.walks.iter().filter(|w| w.haplotype == *hap) {
            let mut s = Vec::new();
            spell(&g, &w.steps, &mut s);
            words(&s, |w, r| if wanted.contains_key(&w) { has.entry(w).or_default()[r as usize] += 1 });
        }
        for &i in js {
            let j = &jumps[i];
            let list = &lists[&(j.refseq, j.start, j.end)];
            let (mut short, mut same, mut against) = (0usize, 0u64, 0u64);
            for (w, r) in list {
                let [n, h] = [wanted[w], has.get(w).copied().unwrap_or_default()];
                if h[0] + h[1] < n[0] + n[1] { short += 1 }
                // which way the hits run, against the way the contig runs at the jump
                if n[0] + n[1] == 1 {
                    let with = *r as usize ^ j.back as usize;
                    same += h[with] as u64;
                    against += h[1 - with] as u64;
                }
            }
            let share = short as f64 / list.len().max(1) as f64;
            let what = if j.missing > 0 || j.own_n || stretch(j).contains(&b'N') || list.is_empty() { "unknown" }
                else if share >= LOST { "lost" }
                else if share > KEPT { "part" }
                else if against > same { "turned" }
                else { "kept" };
            verdict[i] = (what, share);
        }
    }

    if let Some(path) = evidence {
        let mut out = BufWriter::new(std::fs::File::create(&path).map_err(|e| format!("{path}: {e}"))?);
        writeln!(out, "#chrom\tstart\tend\thaplotype\tcontig\tstrand\townBp\tmissingBp\tfewerWords\twhat").unwrap();
        for (js, i) in places.values().flat_map(|v| v.iter().map(|i| (&jumps[*i], *i))) {
            let w = &g.walks[j_walk(js)];
            writeln!(out, "{}\t{}\t{}\t{}\t{}\t{}\t{}\t{}\t{:.3}\t{}", g.walks[refs[js.refseq]].contig, js.start, js.end,
                w.haplotype, w.contig, if js.back { '-' } else { '+' }, js.own, js.missing, verdict[i].1, verdict[i].0).unwrap();
        }
    }

    // the calls
    let mut haps: Vec<&str> = contigs.keys().map(|k| k.0).collect();
    haps.dedup();
    let mut calls: BTreeMap<(usize, u64, u64, &str), BTreeMap<&str, char>> = BTreeMap::new();
    for (&(r, s, e), js) in &places {
        if !js.iter().any(|&i| verdict[i].0 == "lost") { continue }
        let row = calls.entry((r, s, e, "DEL")).or_default();
        for &i in js {
            let c = match verdict[i].0 { "lost" => '1', "kept" | "turned" => '0', _ => '.' };
            row.insert(&g.walks[jumps[i].walk].haplotype, c);
        }
    }
    for (w, p) in &turned {
        calls.entry((p.refseq, p.start, p.end, "INV")).or_default().insert(&g.walks[*w].haplotype, '1');
    }
    let mut out = BufWriter::new(std::io::stdout().lock());
    writeln!(out, "##fileformat=VCFv4.3\n##source=jumpcall-spike\n##ALT=<ID=DEL,Description=\"The haplotype has fewer of the stretch's words than the reference, in all its contigs in the graph\">\n##ALT=<ID=INV,Description=\"The stretch is read backwards between two read forwards\">\n##INFO=<ID=END,Number=1,Type=Integer,Description=\"End\">\n##INFO=<ID=SVTYPE,Number=1,Type=String,Description=\"Type\">\n##INFO=<ID=SVLEN,Number=1,Type=Integer,Description=\"Length\">\n##INFO=<ID=AC,Number=1,Type=Integer,Description=\"Haplotypes called\">\n##INFO=<ID=JUMP,Number=1,Type=Integer,Description=\"Haplotypes that jump here, called or not\">\n##FORMAT=<ID=GT,Number=1,Type=String,Description=\"1 called, 0 not, . not known or not there\">").unwrap();
    for &r in &refs { writeln!(out, "##contig=<ID={}>", g.walks[r].contig).unwrap() }
    writeln!(out, "#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\t{}", haps.join("\t")).unwrap();
    for ((r, s, e, kind), row) in &calls {
        let w = &g.walks[refs[*r]];
        let base = s.checked_sub(w.start + 1).map_or('N', |i| ref_seqs[*r][i as usize] as char);
        let gt: Vec<String> = haps.iter().map(|h| {
            // no jump here: it has the stretch if it steps on any of it
            row.get(h).copied().unwrap_or_else(|| {
                let on = covers.get(h).is_some_and(|c| c.iter().any(|p| p.refseq == *r && p.start < *e && p.end > *s));
                if on { '0' } else { '.' }
            }).to_string()
        }).collect();
        let n = row.values().filter(|&&c| c == '1').count();
        let len = (*e - *s) as i64 * if *kind == "DEL" { -1 } else { 1 };
        writeln!(out, "{}\t{}\t.\t{}\t<{}>\t.\t.\tEND={};SVTYPE={};SVLEN={};AC={};JUMP={}\tGT\t{}", w.contig, s, base, kind, e, kind,
            len, n, places.get(&(*r, *s, *e)).map_or(0, |v| v.len()), gt.join("\t")).unwrap();
    }
    eprintln!("{} haplotypes, {} jumps of {} bp or more at {} places, {} calls", haps.len(), jumps.len(), min, places.len(), calls.len());
    Ok(())
}
fn j_walk(j: &Jump) -> usize { j.walk }

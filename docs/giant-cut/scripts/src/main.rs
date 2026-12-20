// giant-cut measurement. GFA (integer segment ids, P lines) on stdin.
// args: label ref_prefix out.jsonl D1,D2,.. min_component
// Mirrors src/anchor.rs: reference node = visited by a path whose name starts
// with ref_prefix (coordinate = first visit, paths in (name,start) order);
// allele = on some path and not reference; components = union of
// allele-allele links; attachment = link between an allele and a reference node.
use std::collections::HashMap;
use std::io::{self, BufRead, BufReader, Write};

const NONE: u32 = u32::MAX;

fn num(b: &[u8]) -> usize {
    let mut v = 0usize;
    for &c in b {
        assert!(c.is_ascii_digit(), "non-numeric id {:?}", String::from_utf8_lossy(b));
        v = v * 10 + (c - b'0') as usize;
    }
    v
}

fn grow<T: Clone>(v: &mut Vec<T>, n: usize, fill: T) {
    if v.len() <= n {
        v.resize(n + 1, fill);
    }
}

fn find(p: &mut [u32], mut x: u32) -> u32 {
    while p[x as usize] != x {
        p[x as usize] = p[p[x as usize] as usize];
        x = p[x as usize];
    }
    x
}

fn q(v: &mut Vec<u64>) -> String {
    if v.is_empty() {
        return "null".into();
    }
    v.sort_unstable();
    let at = |f: f64| v[((v.len() - 1) as f64 * f).round() as usize];
    format!(
        "{{\"min\":{},\"p10\":{},\"p25\":{},\"p50\":{},\"p75\":{},\"p90\":{},\"p99\":{},\"max\":{},\"n\":{}}}",
        at(0.0), at(0.1), at(0.25), at(0.5), at(0.75), at(0.9), at(0.99), at(1.0), v.len()
    )
}

// clusters of sorted positions on one sequence split where the gap > g
fn clusters(pos: &[u64], g: u64) -> Vec<(u64, u64, u64)> {
    let mut out: Vec<(u64, u64, u64)> = Vec::new();
    for &p in pos {
        match out.last_mut() {
            Some(c) if p - c.1 <= g => {
                c.1 = p;
                c.2 += 1;
            }
            _ => out.push((p, p, 1)),
        }
    }
    out
}

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let label = &a[1];
    let refp = a[2].as_bytes().to_vec();
    let mut out = io::BufWriter::new(std::fs::File::create(&a[3]).unwrap());
    let ds: Vec<u64> = a[4].split(',').map(|s| s.parse().unwrap()).collect();
    let min_comp: u64 = a[5].parse().unwrap();

    let stdin = io::stdin();
    let mut r = BufReader::with_capacity(1 << 24, stdin.lock());
    let mut line: Vec<u8> = Vec::new();
    let mut len: Vec<u64> = Vec::new();
    let mut has_s: Vec<bool> = Vec::new();
    let mut on_path: Vec<bool> = Vec::new();
    let mut links: Vec<(u32, u32)> = Vec::new();
    let mut refs: Vec<(Vec<u8>, Vec<u32>)> = Vec::new();
    let (mut npaths, mut nw) = (0u64, 0u64);
    loop {
        line.clear();
        if r.read_until(b'\n', &mut line).unwrap() == 0 {
            break;
        }
        if line.last() == Some(&b'\n') {
            line.pop();
        }
        if line.is_empty() {
            continue;
        }
        match line[0] {
            b'S' => {
                let f: Vec<&[u8]> = line.splitn(4, |&c| c == b'\t').collect();
                let id = num(f[1]);
                let mut l = f[2].len() as u64;
                if f[2] == b"*" {
                    l = 0;
                    if f.len() > 3 {
                        for t in f[3].split(|&c| c == b'\t') {
                            if t.starts_with(b"LN:i:") {
                                l = num(&t[5..]) as u64;
                            }
                        }
                    }
                }
                grow(&mut len, id, 0);
                grow(&mut has_s, id, false);
                grow(&mut on_path, id, false);
                len[id] = l;
                has_s[id] = true;
            }
            b'L' => {
                let f: Vec<&[u8]> = line.splitn(6, |&c| c == b'\t').collect();
                links.push((num(f[1]) as u32, num(f[3]) as u32));
            }
            b'P' => {
                npaths += 1;
                let f: Vec<&[u8]> = line.splitn(4, |&c| c == b'\t').collect();
                let is_ref = f[1].starts_with(&refp);
                let mut steps = Vec::new();
                for s in f[2].split(|&c| c == b',') {
                    let id = num(&s[..s.len() - 1]);
                    grow(&mut on_path, id, false);
                    on_path[id] = true;
                    if is_ref {
                        steps.push(id as u32);
                    }
                }
                if is_ref {
                    eprintln!("reference path {} ({} steps)", String::from_utf8_lossy(f[1]), steps.len());
                    refs.push((f[1].to_vec(), steps));
                }
            }
            b'W' => nw += 1,
            _ => {}
        }
    }
    assert_eq!(nw, 0, "W lines not handled");
    let n = len.len().max(on_path.len());
    grow(&mut len, n, 0);
    grow(&mut has_s, n, false);
    grow(&mut on_path, n, false);
    eprintln!("parsed: {} slots, {} links, {} paths", n, links.len(), npaths);

    // reference coordinates: first visit, paths in name order (no ranges in pggb names)
    refs.sort_by(|x, y| x.0.cmp(&y.0));
    let mut seqnames: Vec<String> = Vec::new();
    let mut rseq = vec![NONE; n + 1];
    let mut rstart = vec![0u64; n + 1];
    let mut rend = vec![0u64; n + 1];
    for (name, steps) in &refs {
        let sid = seqnames.len() as u32;
        seqnames.push(String::from_utf8_lossy(name).into());
        let mut off = 0u64;
        for &s in steps {
            let s = s as usize;
            if rseq[s] == NONE {
                rseq[s] = sid;
                rstart[s] = off;
                rend[s] = (off + len[s]).max(off + 1);
            }
            off += len[s];
        }
    }
    let is_ref = |x: u32| rseq[x as usize] != NONE;
    let allele = |x: u32| on_path[x as usize] && rseq[x as usize] == NONE;

    // components
    let mut parent: Vec<u32> = (0..=n as u32).collect();
    let mut deg = vec![0u32; n + 2];
    let mut adeg = vec![0u32; n + 2];
    for &(s, t) in &links {
        if s == t {
            continue;
        }
        if allele(s) && allele(t) {
            let (x, y) = (find(&mut parent, s), find(&mut parent, t));
            if x != y {
                parent[x as usize] = y;
            }
            deg[s as usize] += 1;
            deg[t as usize] += 1;
        } else if allele(s) && is_ref(t) {
            adeg[s as usize] += 1;
        } else if allele(t) && is_ref(s) {
            adeg[t as usize] += 1;
        }
    }
    let csr = |d: &Vec<u32>| {
        let mut off = vec![0u64; n + 2];
        for i in 0..=n {
            off[i + 1] = off[i] + d[i] as u64;
        }
        off
    };
    let off = csr(&deg);
    let aoff = csr(&adeg);
    let mut adj = vec![0u32; off[n + 1] as usize];
    let mut att = vec![0u32; aoff[n + 1] as usize];
    let mut fill = off.clone();
    let mut afill = aoff.clone();
    for &(s, t) in &links {
        if s == t {
            continue;
        }
        if allele(s) && allele(t) {
            adj[fill[s as usize] as usize] = t;
            fill[s as usize] += 1;
            adj[fill[t as usize] as usize] = s;
            fill[t as usize] += 1;
        } else if allele(s) && is_ref(t) {
            att[afill[s as usize] as usize] = t;
            afill[s as usize] += 1;
        } else if allele(t) && is_ref(s) {
            att[afill[t as usize] as usize] = s;
            afill[t as usize] += 1;
        }
    }
    drop(links);
    let mut size: HashMap<u32, u64> = HashMap::new();
    let (mut nref, mut nall, mut nnot) = (0u64, 0u64, 0u64);
    for x in 1..=n as u32 {
        if is_ref(x) {
            nref += 1;
        } else if allele(x) {
            nall += 1;
            *size.entry(find(&mut parent, x)).or_default() += 1;
        } else if has_s[x as usize] {
            nnot += 1;
        }
    }
    let mut giants: Vec<(u64, u32)> = size.iter().filter(|(_, &s)| s > min_comp).map(|(&r, &s)| (s, r)).collect();
    giants.sort_unstable_by(|x, y| y.cmp(x));
    writeln!(
        out,
        "{{\"graph\":\"{}\",\"kind\":\"graph\",\"ref_nodes\":{},\"allele_nodes\":{},\"unplaced_nodes\":{},\"components\":{},\"giants\":{},\"giant_nodes\":{},\"ref_paths\":{:?}}}",
        label, nref, nall, nnot, size.len(), giants.len(), giants.iter().map(|g| g.0).sum::<u64>(), seqnames
    )
    .unwrap();
    let gi: HashMap<u32, usize> = giants.iter().enumerate().map(|(i, g)| (g.1, i)).collect();
    let mut members: Vec<Vec<u32>> = vec![Vec::new(); giants.len()];
    for x in 1..=n as u32 {
        if allele(x) {
            if let Some(&i) = gi.get(&find(&mut parent, x)) {
                members[i].push(x);
            }
        }
    }

    let mut lab_seq = vec![NONE; n + 1];
    let mut lab_pos = vec![0u64; n + 1];
    let mut local = vec![NONE; n + 1];
    for (ci, mem) in members.iter().enumerate() {
        // attachments
        let mut refnodes: Vec<u32> = Vec::new();
        let mut nlinks = 0u64;
        let mut attached = 0u64;
        for &x in mem {
            let a = &att[aoff[x as usize] as usize..aoff[x as usize + 1] as usize];
            nlinks += a.len() as u64;
            if !a.is_empty() {
                attached += 1;
            }
            refnodes.extend_from_slice(a);
        }
        refnodes.sort_unstable();
        refnodes.dedup();
        let mut byseq: HashMap<u32, Vec<u64>> = HashMap::new();
        for &rn in &refnodes {
            byseq.entry(rseq[rn as usize]).or_default().push(rstart[rn as usize]);
        }
        let mut seqs: Vec<String> = Vec::new();
        for (sid, ps) in byseq.iter_mut() {
            ps.sort_unstable();
            let mut s = String::new();
            for g in [10_000u64, 100_000, 1_000_000] {
                let mut cl = clusters(ps, g);
                cl.sort_by(|x, y| y.2.cmp(&x.2));
                let top: Vec<String> = cl.iter().take(8).map(|c| format!("[{},{},{}]", c.0, c.1, c.2)).collect();
                let top5: u64 = cl.iter().take(5).map(|c| c.2).sum();
                s += &format!(
                    "\"gap{}\":{{\"clusters\":{},\"top5_share\":{:.3},\"top\":[{}]}},",
                    g, cl.len(), top5 as f64 / ps.len() as f64, top.join(",")
                );
            }
            let mut mb: Vec<u64> = ps.iter().map(|p| p / 1_000_000).collect();
            mb.dedup();
            let mut hist: Vec<(u64, u64)> = Vec::new();
            for p in ps.iter() {
                let b = p / 1_000_000;
                match hist.last_mut() {
                    Some(h) if h.0 == b => h.1 += 1,
                    _ => hist.push((b, 1)),
                }
            }
            let hs: Vec<String> = hist.iter().map(|h| format!("[{},{}]", h.0, h.1)).collect();
            seqs.push(format!(
                "{{\"seq\":\"{}\",\"first\":{},\"last\":{},\"distinct_ref_nodes\":{},\"pos\":{},{}\"per_mb\":[{}]}}",
                seqnames[*sid as usize], ps[0], ps[ps.len() - 1], ps.len(), q(&mut ps.clone()), s, hs.join(",")
            ));
        }
        writeln!(
            out,
            "{{\"graph\":\"{}\",\"kind\":\"component\",\"rank\":{},\"nodes\":{},\"attachment_links\":{},\"attached_allele_nodes\":{},\"distinct_ref_nodes\":{},\"seqs\":[{}]}}",
            label, ci, mem.len(), nlinks, attached, refnodes.len(), seqs.join(",")
        )
        .unwrap();
        if refnodes.is_empty() {
            continue;
        }

        // labels: multi-source BFS (hop count) over allele-allele links from
        // attached nodes; an attached node's label is the median (seq,pos) of
        // the reference nodes it links to. Sources sorted by (label,node).
        let mut src: Vec<(u32, u64, u32, u64)> = Vec::new(); // seq,pos,node,own width
        for &x in mem {
            let a = &att[aoff[x as usize] as usize..aoff[x as usize + 1] as usize];
            if a.is_empty() {
                continue;
            }
            let mut ps: Vec<(u32, u64)> = a.iter().map(|&r| (rseq[r as usize], rstart[r as usize])).collect();
            ps.sort_unstable();
            let m = ps[ps.len() / 2];
            let w = if ps[0].0 == ps[ps.len() - 1].0 { ps[ps.len() - 1].1 - ps[0].1 } else { u64::MAX };
            src.push((m.0, m.1, x, w));
        }
        src.sort_unstable();
        let mut queue: std::collections::VecDeque<u32> = std::collections::VecDeque::new();
        for &(s, p, x, _) in &src {
            lab_seq[x as usize] = s;
            lab_pos[x as usize] = p;
            queue.push_back(x);
        }
        while let Some(x) = queue.pop_front() {
            for &y in &adj[off[x as usize] as usize..off[x as usize + 1] as usize] {
                if lab_seq[y as usize] == NONE {
                    lab_seq[y as usize] = lab_seq[x as usize];
                    lab_pos[y as usize] = lab_pos[x as usize];
                    queue.push_back(y);
                }
            }
        }
        for (li, &x) in mem.iter().enumerate() {
            local[x as usize] = li as u32;
        }
        for &d in &ds {
            let wide_nodes = src.iter().filter(|s| s.3 > d).count();
            let mut lp: Vec<u32> = (0..mem.len() as u32).collect();
            let (mut internal, mut cut) = (0u64, 0u64);
            for &x in mem {
                for &y in &adj[off[x as usize] as usize..off[x as usize + 1] as usize] {
                    if y <= x {
                        continue;
                    }
                    internal += 1;
                    let far = lab_seq[x as usize] != lab_seq[y as usize]
                        || lab_pos[x as usize].abs_diff(lab_pos[y as usize]) > d;
                    if far {
                        cut += 1;
                    } else {
                        let (u, v) = (find(&mut lp, local[x as usize]), find(&mut lp, local[y as usize]));
                        if u != v {
                            lp[u as usize] = v;
                        }
                    }
                }
            }
            // pieces
            let mut pn: HashMap<u32, u64> = HashMap::new();
            let mut pspan: HashMap<(u32, u32), (u64, u64)> = HashMap::new();
            let mut pref: HashMap<u32, u64> = HashMap::new();
            for (li, &x) in mem.iter().enumerate() {
                let root = find(&mut lp, li as u32);
                *pn.entry(root).or_default() += 1;
                for &rn in &att[aoff[x as usize] as usize..aoff[x as usize + 1] as usize] {
                    *pref.entry(root).or_default() += 1;
                    let e = pspan.entry((root, rseq[rn as usize])).or_insert((u64::MAX, 0));
                    e.0 = e.0.min(rstart[rn as usize]);
                    e.1 = e.1.max(rend[rn as usize]);
                }
            }
            let mut span: HashMap<u32, (u64, u32, u64, u64)> = HashMap::new(); // max width, nseq, start, end
            for (&(root, _), &(s, e)) in &pspan {
                let v = span.entry(root).or_insert((0, 0, 0, 0));
                v.1 += 1;
                if e - s >= v.0 {
                    *v = (e - s, v.1, s, e);
                }
            }
            let mut sizes: Vec<u64> = pn.values().copied().collect();
            let mut spans_all: Vec<u64> = span.values().map(|v| v.0).collect();
            let unattached_pieces = pn.len() - span.len();
            let (mut draw1m, mut draw100k, mut big_nodes, mut small_wide_nodes, mut unatt_nodes) = (0u64, 0u64, 0u64, 0u64, 0u64);
            let mut big: Vec<(u64, u64, u64, u64, u64, u32)> = Vec::new();
            let mut small_wide_pieces = 0u64;
            for (&root, &nn) in &pn {
                match span.get(&root) {
                    None => unatt_nodes += nn,
                    Some(&(w, ns, s, e)) => {
                        if nn > min_comp {
                            big_nodes += nn;
                            big.push((nn, w, s, e, pref[&root], ns));
                        } else {
                            if w <= 1_000_000 && ns == 1 {
                                draw1m += nn;
                            } else {
                                small_wide_nodes += nn;
                                small_wide_pieces += 1;
                            }
                            if w <= 100_000 && ns == 1 {
                                draw100k += nn;
                            }
                        }
                    }
                }
            }
            big.sort_by(|x, y| y.cmp(x));
            let bigs: Vec<String> = big
                .iter()
                .map(|b| format!("{{\"nodes\":{},\"span\":{},\"first\":{},\"last\":{},\"attachment_links\":{},\"nseq\":{}}}", b.0, b.1, b.2, b.3, b.4, b.5))
                .collect();
            let tot = mem.len() as f64;
            writeln!(
                out,
                "{{\"graph\":\"{}\",\"kind\":\"cut\",\"rank\":{},\"nodes\":{},\"D\":{},\"internal_links\":{},\"cut_links\":{},\"attached_nodes_own_width_gt_D\":{},\"pieces\":{},\"unattached_pieces\":{},\"piece_nodes\":{},\"piece_span\":{},\"drawable_nodes_le10k_le1Mb\":{},\"frac_drawable_1Mb\":{:.4},\"drawable_nodes_le10k_le100kb\":{},\"frac_drawable_100kb\":{:.4},\"small_but_wide_pieces\":{},\"small_but_wide_nodes\":{},\"unattached_nodes\":{},\"giant_piece_nodes\":{},\"giant_pieces\":[{}]}}",
                label, ci, mem.len(), d, internal, cut, wide_nodes, pn.len(), unattached_pieces, q(&mut sizes), q(&mut spans_all),
                draw1m, draw1m as f64 / tot, draw100k, draw100k as f64 / tot, small_wide_pieces, small_wide_nodes, unatt_nodes, big_nodes, bigs.join(",")
            )
            .unwrap();
            out.flush().unwrap();
        }
    }
}

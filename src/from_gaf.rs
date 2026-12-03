// A minigraph rGFA has no W or P lines. This writes it out as a base-level GFA
// that `--walks` reads: integer node ids, blunt links, the reference's walks
// from its rank-0 segments, and each assembly's walks from its primary
// `minigraph -cxasm --vc` alignments back onto the graph. Ports the converter
// in jbrowse-components' build_celegans_pangenome.sh, rule for rule.

use std::cmp::Reverse;
use std::collections::{BTreeMap, HashMap};
use std::fs::File;
use std::io::{BufRead, Write};
use std::thread;

use flate2::Compression;
use indexmap::IndexMap;

use crate::gfa::{parse_u64, text};
use crate::units::Temp;
use crate::{open_input, parallel_bgzf};

const DRIFT: i64 = 1000;

#[derive(Clone, Copy)]
struct Step {
    reversed: bool,
    node: u64,
    length: i64,
}

struct Run {
    start: i64,
    steps: Vec<Step>,
}

impl Run {
    fn span(&self) -> i64 {
        self.steps.iter().map(|s| s.length).sum()
    }
}

#[derive(Default)]
struct Counts {
    unlike_the_contig: u64,
    placed_already_or_off: u64,
    w_lines: u64,
}

struct Out {
    writer: parallel_bgzf::Writer,
    temp: Temp,
    path: String,
    line: Vec<u8>,
}

impl Out {
    fn create(path: &str) -> Result<Out, String> {
        let temp = Temp::new(path);
        let file = File::create(&temp.0).map_err(|e| format!("{path}: {e}"))?;
        let threads = thread::available_parallelism().map_or(4, |n| n.get());
        Ok(Out {
            writer: parallel_bgzf::Writer::new(file, Compression::new(6), threads),
            temp,
            path: path.to_string(),
            line: Vec::new(),
        })
    }

    fn put(&mut self, fields: &[&[u8]]) -> Result<(), String> {
        self.line.clear();
        for field in fields {
            self.line.extend_from_slice(field);
            self.line.push(b'\t');
        }
        *self.line.last_mut().expect("a line has fields") = b'\n';
        self.writer
            .write(&self.line)
            .map(drop)
            .map_err(|e| format!("{}: {e}", self.path))
    }

    fn put_walk(
        &mut self,
        name: [&[u8]; 3],
        start: i64,
        end: i64,
        steps: &[Step],
    ) -> Result<(), String> {
        let mut walk = Vec::new();
        for step in steps {
            write!(
                walk,
                "{}{}",
                if step.reversed { '<' } else { '>' },
                step.node
            )
            .expect("writing to a Vec");
        }
        let (start, end) = (start.to_string(), end.to_string());
        self.put(&[
            b"W",
            name[0],
            name[1],
            name[2],
            start.as_bytes(),
            end.as_bytes(),
            &walk,
        ])
    }

    fn finish(self) -> Result<(), String> {
        let fail = |e: std::io::Error| format!("{}: {e}", self.path);
        self.writer.finish().map_err(fail)?;
        self.temp.rename(&self.path).map_err(fail)
    }
}

fn each_line(
    path: &str,
    mut handle: impl FnMut(&[&[u8]]) -> Result<(), String>,
) -> Result<(), String> {
    let mut input = open_input(path)?;
    let mut line = Vec::new();
    while input
        .read_until(b'\n', &mut line)
        .map_err(|e| format!("{path}: {e}"))?
        > 0
    {
        let body = line.strip_suffix(b"\n").unwrap_or(&line);
        let fields: Vec<&[u8]> = body.split(|&b| b == b'\t').collect();
        handle(&fields)?;
        line.clear();
    }
    Ok(())
}

fn tag<'a>(fields: &[&'a [u8]], key: &[u8]) -> Option<&'a [u8]> {
    fields
        .iter()
        .find(|f| f.starts_with(key))
        .map(|f| &f[key.len()..])
}

fn int(bytes: &[u8], what: &str) -> Result<i64, String> {
    i64::try_from(parse_u64(bytes, what)?)
        .map_err(|_| format!("{what}: {} is too large", text(bytes)))
}

fn columns(fields: &[&[u8]], n: usize, path: &str) -> Result<(), String> {
    if fields.len() < n {
        Err(format!(
            "{path}: a {} line has {} columns, not {n}",
            text(fields[0]),
            fields.len()
        ))
    } else {
        Ok(())
    }
}

fn pansn(name: &[u8]) -> Result<[&[u8]; 3], String> {
    let parts: Vec<&[u8]> = name.split(|&b| b == b'#').collect();
    <[&[u8]; 3]>::try_from(parts)
        .map_err(|_| format!("{}: not a PanSN name, sample#hap#seqid", text(name)))
}

// Each step of a path column, which `minigraph --vc` writes as [<>]s<digits>
fn path_steps(path: &[u8]) -> Option<Vec<(bool, &[u8])>> {
    let mut steps = Vec::new();
    let mut rest = path;
    while let Some((&orientation, after)) = rest.split_first()
        && matches!(orientation, b'<' | b'>')
        && let Some(after) = after.strip_prefix(b"s")
    {
        let digits = after.iter().take_while(|b| b.is_ascii_digit()).count();
        steps.push((orientation == b'<', &after[..digits]));
        rest = &after[digits..];
    }
    (rest.is_empty() && !steps.is_empty() && steps.iter().all(|(_, id)| !id.is_empty()))
        .then_some(steps)
}

// The path and query offsets after each operation, from (0, 0); operations
// outside MIDNX= are skipped with their counts
fn cigar_states(cigar: &[u8]) -> (Vec<i64>, Vec<i64>) {
    let (mut path, mut query) = (vec![0], vec![0]);
    let mut n: Option<i64> = None;
    for &b in cigar {
        if b.is_ascii_digit() {
            n = Some(n.unwrap_or(0) * 10 + i64::from(b - b'0'));
        } else {
            if let Some(n) = n {
                let advance = match b {
                    b'M' | b'=' | b'X' => Some((n, n)),
                    b'D' | b'N' => Some((n, 0)),
                    b'I' => Some((0, n)),
                    _ => None,
                };
                if let Some((on_path, on_query)) = advance {
                    path.push(path[path.len() - 1] + on_path);
                    query.push(query[query.len() - 1] + on_query);
                }
            }
            n = None;
        }
    }
    (path, query)
}

fn query_at(path: &[i64], query: &[i64], at: i64, after_insertions: bool) -> Result<i64, String> {
    let lo = path.partition_point(|&p| p < at);
    let hi = path.partition_point(|&p| p <= at) - 1;
    if path.get(lo) == Some(&at) {
        Ok(if after_insertions {
            query[hi]
        } else {
            query[lo]
        })
    } else {
        query
            .get(hi + 1)
            .map(|next| query[hi] + (at - path[hi]).min(next - query[hi]))
            .ok_or_else(|| format!("the CIGAR ends before path offset {at}"))
    }
}

// Each run of nodes the alignment places within DRIFT, at its contig start and
// in the contig's own orientation
fn placed_runs(
    f: &[&[u8]],
    lengths: &HashMap<u64, i64>,
    counts: &mut Counts,
) -> Result<Vec<Run>, String> {
    let (query_start, query_end) = (int(f[2], "query start")?, int(f[3], "query end")?);
    let (path_start, path_end) = (int(f[7], "path start")?, int(f[8], "path end")?);
    let cigar = tag(&f[12..], b"cg:Z:").ok_or("a primary alignment has no cg:Z: tag")?;
    let (path, query) = cigar_states(cigar);
    let mut runs = Vec::new();
    let mut run: Option<Run> = None;
    let mut run_end = 0;
    let mut c = 0;
    let steps = path_steps(f[5]).ok_or_else(|| {
        format!(
            "{}: path {} is not segment ids like >s1<s2; map with `minigraph -cxasm --vc`",
            text(f[0]),
            text(&f[5][..f[5].len().min(60)])
        )
    })?;
    for (reversed, id) in steps {
        let node = parse_u64(id, "a path step")?;
        let length = *lengths
            .get(&node)
            .ok_or_else(|| format!("s{node} is in a path but not the rGFA"))?;
        if c >= path_start && c + length <= path_end {
            let qa = query_at(&path, &query, c - path_start, true)?;
            let qb = query_at(&path, &query, c + length - path_start, false)?;
            if ((qb - qa) - length).abs() > DRIFT {
                counts.unlike_the_contig += 1;
                runs.extend(run.take());
            } else {
                if run.is_some() && (qa - run_end).abs() > DRIFT {
                    runs.extend(run.take());
                }
                if run.is_none() {
                    run_end = qa;
                }
                run.get_or_insert_with(|| Run {
                    start: qa,
                    steps: Vec::new(),
                })
                .steps
                .push(Step {
                    reversed,
                    node,
                    length,
                });
                run_end += length;
            }
        }
        c += length;
    }
    runs.extend(run);
    Ok(if f[4] == b"+" {
        runs.into_iter()
            .map(|r| Run {
                start: query_start + r.start,
                steps: r.steps,
            })
            .collect()
    } else {
        runs.into_iter()
            .map(|r| Run {
                start: query_end - (r.start + r.span()),
                steps: r
                    .steps
                    .iter()
                    .rev()
                    .map(|s| Step {
                        reversed: !s.reversed,
                        ..*s
                    })
                    .collect(),
            })
            .collect()
    })
}

// A contig's runs, longest first, each node left out where it overlaps one
// placed already or falls off the contig: contig start to (end, steps)
fn place(
    mut runs: Vec<Run>,
    contig_length: i64,
    counts: &mut Counts,
) -> BTreeMap<i64, (i64, Vec<Step>)> {
    runs.sort_by_cached_key(|r| Reverse(r.span()));
    let mut placed: BTreeMap<i64, (i64, Vec<Step>)> = BTreeMap::new();
    for run in runs {
        let mut new = Vec::new();
        let mut line: Option<(i64, Vec<Step>)> = None;
        let mut pos = run.start;
        for step in run.steps {
            let end = pos + step.length;
            let clash = placed
                .range(..=pos)
                .next_back()
                .is_some_and(|(_, &(before_end, _))| before_end > pos)
                || placed
                    .range(pos + 1..)
                    .next()
                    .is_some_and(|(&start, _)| start < end);
            if clash || pos < 0 || end > contig_length {
                counts.placed_already_or_off += 1;
                new.extend(line.take());
            } else {
                line.get_or_insert_with(|| (pos, Vec::new())).1.push(step);
            }
            pos = end;
        }
        new.extend(line);
        placed.extend(new.into_iter().map(|(start, steps)| {
            let end = start + steps.iter().map(|s| s.length).sum::<i64>();
            (start, (end, steps))
        }));
    }
    placed
}

fn write_graph(rgfa: &str, out: &mut Out) -> Result<HashMap<u64, i64>, String> {
    let mut lengths = HashMap::new();
    let mut rank0: IndexMap<Vec<u8>, Vec<(i64, u64)>> = IndexMap::new();
    out.put(&[b"H", b"VN:Z:1.1"])?;
    each_line(rgfa, |f| match f[0] {
        b"S" => {
            columns(f, 3, rgfa)?;
            let node = parse_u64(f[1].get(1..).unwrap_or_default(), "a segment id")?;
            let length = i64::try_from(f[2].len()).expect("a sequence fits in memory");
            lengths.insert(node, length);
            out.put(&[b"S", node.to_string().as_bytes(), f[2]])?;
            if tag(&f[3..], b"SR:i:") == Some(b"0") {
                let name =
                    tag(&f[3..], b"SN:Z:").ok_or_else(|| format!("s{node} has no SN:Z: tag"))?;
                let offset =
                    tag(&f[3..], b"SO:i:").ok_or_else(|| format!("s{node} has no SO:i: tag"))?;
                rank0
                    .entry(name.to_vec())
                    .or_default()
                    .push((int(offset, "an SO:i: tag")?, node));
            }
            Ok(())
        }
        b"L" => {
            columns(f, 5, rgfa)?;
            let id = |field: &[u8]| field.get(1..).unwrap_or_default().to_vec();
            out.put(&[b"L", &id(f[1]), f[2], &id(f[3]), f[4], b"0M"])
        }
        _ => Ok(()),
    })?;
    for (name, mut segments) in rank0 {
        segments.sort_unstable();
        let start = segments[0].0;
        let end = segments.iter().try_fold(start, |pos, &(offset, node)| {
            if offset == pos {
                Ok(pos + lengths[&node])
            } else {
                Err(format!(
                    "{}: a gap at {pos}, next segment at {offset}",
                    text(&name)
                ))
            }
        })?;
        let steps: Vec<Step> = segments
            .iter()
            .map(|&(_, node)| Step {
                reversed: false,
                node,
                length: lengths[&node],
            })
            .collect();
        out.put_walk(pansn(&name)?, start, end, &steps)?;
    }
    Ok(lengths)
}

fn write_walks(
    gaf: &str,
    lengths: &HashMap<u64, i64>,
    out: &mut Out,
    counts: &mut Counts,
) -> Result<(), String> {
    let mut contigs: IndexMap<Vec<u8>, (i64, Vec<Run>)> = IndexMap::new();
    each_line(gaf, |f| {
        if f.len() > 12 && tag(&f[12..], b"tp:A:") == Some(b"P") {
            let length = int(f[1], "a query length")?;
            let runs = placed_runs(f, lengths, counts).map_err(|e| format!("{gaf}: {e}"))?;
            let contig = contigs.entry(f[0].to_vec()).or_default();
            contig.0 = length;
            contig.1.extend(runs);
        }
        Ok(())
    })?;
    for (name, (length, runs)) in contigs {
        let name = pansn(&name)?;
        for (start, (end, steps)) in place(runs, length, counts) {
            out.put_walk(name, start, end, &steps)?;
            counts.w_lines += 1;
        }
    }
    Ok(())
}

pub fn run(rgfa: &str, gafs: &[String], out_path: &str) -> Result<(), String> {
    let mut out = Out::create(out_path)?;
    let lengths = write_graph(rgfa, &mut out)?;
    let mut counts = Counts::default();
    for gaf in gafs {
        write_walks(gaf, &lengths, &mut out, &mut counts)?;
    }
    out.finish()?;
    eprintln!("W lines: {}", counts.w_lines);
    for (what, n) in [
        (
            "nodes left out, length unlike the contig",
            counts.unlike_the_contig,
        ),
        (
            "nodes left out, placed already or off the contig",
            counts.placed_already_or_off,
        ),
    ] {
        if n > 0 {
            eprintln!("{what}: {n}");
        }
    }
    Ok(())
}

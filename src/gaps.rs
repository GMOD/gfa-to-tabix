// The runs of N in the assemblies, from a BED file, and the tab-separated lines
// it and from-gaf's inputs are read as

use std::collections::{BTreeMap, HashMap};
use std::io::BufRead;

use crate::gfa::{haplotype, parse_u64, text};
use crate::open_input;

pub fn each_line(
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
        let body = body.strip_suffix(b"\r").unwrap_or(body);
        let fields: Vec<&[u8]> = body.split(|&b| b == b'\t').collect();
        handle(&fields)?;
        line.clear();
    }
    Ok(())
}

pub fn int(bytes: &[u8], what: &str) -> Result<i64, String> {
    i64::try_from(parse_u64(bytes, what)?)
        .map_err(|_| format!("{what}: {} is too large", text(bytes)))
}

pub fn columns(fields: &[&[u8]], n: usize, path: &str) -> Result<(), String> {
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

// The shortest run of N that is a gap, as `seqtk gap -l 10` lists them
pub const LEAST_N: i64 = 10;

// By contig, its runs of N, from a BED file's first three columns
pub type Gaps = HashMap<Vec<u8>, Vec<(i64, i64)>>;

pub fn read_gaps(path: &str) -> Result<Gaps, String> {
    let gaps = read_gaps_or_none(path)?;
    if gaps.is_empty() {
        return Err(format!(
            "{path}: holds no run of N. Leave --gaps out if the assemblies have none"
        ));
    }
    Ok(gaps)
}

// As `read_gaps`, where an empty list says that the assemblies have no run of N
pub fn read_gaps_or_none(path: &str) -> Result<Gaps, String> {
    let mut gaps = Gaps::new();
    each_line(path, |f| {
        if f[0].is_empty() || f[0].starts_with(b"#") {
            return Ok(());
        }
        columns(f, 3, path)?;
        let named = |e: String| format!("{path}: {e}");
        let start = int(f[1], "a gap's start").map_err(named)?;
        let end = int(f[2], "a gap's end").map_err(named)?;
        if start < end {
            gaps.entry(f[0].to_vec()).or_default().push((start, end));
        }
        Ok(())
    })?;
    for runs in gaps.values_mut() {
        runs.sort_unstable();
        join_overlaps(runs);
    }
    Ok(gaps)
}

// Spans in order, with each that overlaps or touches the one before joined to it
pub fn join_overlaps(spans: &mut Vec<(i64, i64)>) {
    spans.dedup_by(|next, held| {
        let joins = next.0 <= held.1;
        if joins {
            held.1 = held.1.max(next.1);
        }
        joins
    });
}

// How many bases of a contig's [start, end) are in its runs of N
pub fn n_within(runs: &[(i64, i64)], start: i64, end: i64) -> i64 {
    let first = runs.partition_point(|run| run.1 <= start);
    runs[first..]
        .iter()
        .take_while(|run| run.0 < end)
        .map(|run| run.1.min(end) - run.0.max(start))
        .sum()
}

// Names on stderr the haplotypes of `contigs` that `gaps` has no contig of: ones
// with no run of N, or ones the BED file calls something else
pub fn warn_unlisted<'a>(path: &str, gaps: &Gaps, contigs: impl Iterator<Item = &'a [u8]>) {
    let mut listed = BTreeMap::new();
    for name in contigs {
        *listed.entry(haplotype(name)).or_insert(false) |= gaps.contains_key(name);
    }
    let without: Vec<String> = listed
        .into_iter()
        .filter(|&(_, listed)| !listed)
        .map(|(name, _)| text(name))
        .collect();
    if !without.is_empty() {
        eprintln!("{path} names no contig of {}", without.join(", "));
    }
}

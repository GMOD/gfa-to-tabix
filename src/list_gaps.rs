// gfa-to-tabix gaps: the runs of N in the paths of a graph whose segments state
// their bases, as the BED file `--gaps` reads

use std::collections::HashMap;
use std::fs::File;
use std::io::{self, BufWriter, Write};

use crate::gaps::{Gaps, LEAST_N, join_overlaps};
use crate::gfa::runs_of_n;
use crate::node_ids::NodeIds;
use crate::walks::{bp_of, no_segment, parse_steps, path_line, read_lines, segment, settle};

// A graph's segments as its S lines come, and the runs of N in the paths over them
#[derive(Default)]
struct Reading {
    nodes: NodeIds,
    lengths: Vec<u32>,
    // by segment that has any, where its runs start and end
    runs_of: HashMap<u32, Vec<(i64, i64)>>,
    handles: Vec<u32>,
    gaps: Gaps,
}

impl Reading {
    fn segment(&mut self, line: &[u8]) -> Result<(), String> {
        let segment = segment(line)?;
        if !self.nodes.add(segment.id, segment.bp == 0) {
            return Err(format!("segment {} has two S lines", segment.id));
        }
        if segment.bp > 0 {
            let runs = runs_of_n(segment.bases);
            if !runs.is_empty() {
                self.runs_of.insert(self.lengths.len() as u32, runs);
            }
            self.lengths.push(segment.bp);
        }
        Ok(())
    }

    // Some with what is wrong where the path visits a segment with no S line yet
    fn path(&mut self, line: &[u8]) -> Result<Option<String>, String> {
        let Some(path) = path_line(line)? else {
            return Ok(None);
        };
        if let Some(id) = parse_steps(&path, &self.nodes, &mut self.handles)? {
            return Ok(Some(no_segment(&path, id)));
        }
        let path = settle(path, bp_of(&self.handles, &self.lengths))?;
        let mut found = Vec::new();
        let mut at = path.start as i64;
        for handle in &self.handles {
            let bp = i64::from(self.lengths[(handle >> 1) as usize]);
            if let Some(runs) = self.runs_of.get(&(handle >> 1)) {
                found.extend(runs.iter().map(|&(start, end)| match handle & 1 {
                    0 => (at + start, at + end),
                    _ => (at + bp - end, at + bp - start),
                }));
            }
            at += bp;
        }
        if !found.is_empty() {
            self.gaps.entry(path.name).or_default().extend(found);
        }
        Ok(None)
    }
}

// By path, its runs of N. A path that comes before a segment it visits is read again
// once every segment is
pub fn of(gfa: &str) -> Result<Gaps, String> {
    let mut reading = Reading::default();
    let mut early: Vec<u64> = Vec::new();
    read_lines(gfa, |number, line| match line.first() {
        Some(b'S') if line.get(1) == Some(&b'\t') => reading.segment(line),
        Some(b'W' | b'P') if line.get(1) == Some(&b'\t') => match reading.path(line)? {
            Some(refusal) if gfa == "-" => Err(format!("{refusal} before the path")),
            Some(_) => {
                early.push(number);
                Ok(())
            }
            None => Ok(()),
        },
        _ => Ok(()),
    })?;
    if !early.is_empty() {
        let mut early = early.iter().peekable();
        read_lines(gfa, |number, line| match early.next_if(|&&n| n == number) {
            Some(_) => reading.path(line)?.map_or(Ok(()), Err),
            None => Ok(()),
        })?;
    }
    let mut gaps = reading.gaps;
    for runs in gaps.values_mut() {
        runs.sort_unstable();
        // a run can go on in the next segment, or in the contig's next line
        join_overlaps(runs);
        runs.retain(|run| run.1 - run.0 >= LEAST_N);
    }
    gaps.retain(|_, runs| !runs.is_empty());
    Ok(gaps)
}

pub fn run(gfa: &str, out: Option<&str>) -> Result<(), String> {
    let gaps = of(gfa)?;
    let mut contigs: Vec<_> = gaps.iter().collect();
    contigs.sort_unstable();
    let name = out.unwrap_or("stdout");
    let failed = |e: io::Error| format!("{name}: {e}");
    let mut output: Box<dyn Write> = match out {
        Some(path) => Box::new(BufWriter::new(File::create(path).map_err(failed)?)),
        None => Box::new(BufWriter::new(io::stdout().lock())),
    };
    for (contig, runs) in &contigs {
        for (start, end) in *runs {
            output.write_all(contig).map_err(failed)?;
            writeln!(output, "\t{start}\t{end}").map_err(failed)?;
        }
    }
    output.flush().map_err(failed)?;
    eprintln!(
        "{} runs of {LEAST_N} N or more in {} contigs",
        contigs.iter().map(|(_, runs)| runs.len()).sum::<usize>(),
        contigs.len()
    );
    Ok(())
}

// The bubble BED `gfatools bubble` writes, read out of a `vg deconstruct`
// snarl VCF instead, so a pggb or Minigraph-Cactus graph gets the bubble track
// that an rGFA gets from gfatools, which finds no bubbles on a plain GFA.
//
// Each VCF record has what a bubble needs: POS and REF give its span on the
// reference, LV its level in the snarl tree and AT one traversal per allele,
// the reference's first. Top level (LV=0) is the cut gfatools makes by
// reporting top-level bubbles only. A top-level snarl that is one only through
// alleles with a gap in their assembly gives way to the snarls inside it.
//
// Columns are those of gfatools, and only the ones MinigraphBubbleAdapter reads are
// meaningful: chrom, start, end, segments, walks, inversion, shortest, longest,
// both `.` where no length is known, the alleles of unknown length where there are
// any, `.` twice, then the
// comma-separated segment ids. gfatools has -1 in the three before the ids.

use std::collections::{HashMap, HashSet};
use std::io::BufRead;

use crate::bed::Writer;
use crate::gfa::{Graph, holds_gap};
use crate::intern::Interner;
use crate::place::Placed;

struct Bubble {
    chrom: String,
    start: u64,
    end: u64,
    segments: usize,
    walks: usize,
    inversion: bool,
    // the shortest and longest alleles whose length is known
    lengths: Option<(usize, usize)>,
    gapped: usize,
    ids: Vec<String>,
}

// The steps of a signed node path, `>2<4>5`: orientation and segment name
fn steps(path: &str) -> Vec<(char, &str)> {
    path.match_indices(['<', '>'])
        .filter_map(|(at, sign)| {
            let name = &path[at + 1..];
            let name = &name[..name.find(['<', '>']).unwrap_or(name.len())];
            let orientation = if sign == "<" { '<' } else { '>' };
            (!name.is_empty()).then_some((orientation, name))
        })
        .collect()
}

// Whether two names are of one contig, which either can state without its
// sample and haplotype, `chr1` for `GRCh38#0#chr1`
fn same_contig(a: &[u8], b: &[u8]) -> bool {
    let bare = |name: &[u8]| !name.contains(&b'#');
    let ends = |long: &[u8], short: &[u8]| {
        bare(short) && long.rsplit(|&b| b == b'#').next() == Some(short)
    };
    a == b || ends(a, b) || ends(b, a)
}

// A VCF's contig and 0-based position, moved to the whole contig where the name
// ends in odgi's `:start-end`
fn whole_contig(name: &str, at: u64) -> (&str, u64) {
    name.rsplit_once(':')
        .and_then(|(whole, range)| {
            let (start, end) = range.split_once('-')?;
            end.parse::<u64>().ok()?;
            Some((whole, at.checked_add(start.parse().ok()?)?))
        })
        .unwrap_or((name, at))
}

// The graph a snarl VCF should be of, which says whether the VCF's segment ids
// are its own. All else in a row comes from the VCF alone
pub struct Source<'a> {
    names: &'a Interner,
    // the pairs of segments a link joins, the lesser first
    joined: HashSet<(u32, u32)>,
    // by the reference's contigs, the stretch from the first segment to the last
    stretches: HashMap<&'a [u8], (u64, u64)>,
}

impl<'a> Source<'a> {
    pub fn new(graph: &'a Graph, placed: &'a Placed) -> Source<'a> {
        let mut stretches: HashMap<&[u8], (u64, u64)> = HashMap::new();
        for node in placed.nodes.iter().flatten().filter(|node| node.rank == 0) {
            let name = placed.sequences[node.sequence as usize].as_slice();
            let held = stretches.entry(name).or_insert((node.start, node.end));
            *held = (held.0.min(node.start), held.1.max(node.end));
        }
        Source {
            names: &graph.node_ids,
            joined: graph
                .links
                .iter()
                .map(|link| (link.source.min(link.target), link.source.max(link.target)))
                .collect(),
            stretches,
        }
    }

    // A record's contig and start as the index has them
    fn place<'b>(&'b self, contig: &'b str, at: u64) -> (&'b str, u64) {
        let (whole, moved) = whole_contig(contig, at);
        let named = |held: &&&[u8]| same_contig(held, whole.as_bytes());
        if self.stretches.contains_key(contig.as_bytes()) || whole == contig {
            (contig, at)
        } else {
            let held = self.stretches.get_key_value(whole.as_bytes());
            held.map(|(held, _)| held)
                .or_else(|| self.stretches.keys().find(named))
                .and_then(|held| std::str::from_utf8(held).ok())
                .map_or((contig, at), |held| (held, moved))
        }
    }

    // Whether the graph's reference holds a bubble and a base either side of it,
    // where the snarl's ends are. A VCF of a whole genome or chromosome has snarls that the
    // graph of a part lacks
    fn holds(&self, bubble: &Bubble) -> bool {
        self.stretches.iter().any(|(held, &(first, last))| {
            first < bubble.start && bubble.end < last && same_contig(held, bubble.chrom.as_bytes())
        })
    }

    // Why this graph has no such walk, where it has none
    fn lacks(&self, traversal: &[(char, &str)]) -> Option<String> {
        let segment = |name: &str| self.names.get(name.as_bytes());
        if let Some((_, name)) = traversal.iter().find(|(_, name)| segment(name).is_none()) {
            return Some(format!("has the segment {name}, which the graph lacks"));
        }
        traversal.windows(2).find_map(|pair| {
            let ((_, from), (_, to)) = (pair[0], pair[1]);
            let (a, b) = (segment(from)?, segment(to)?);
            (!self.joined.contains(&(a.min(b), a.max(b))))
                .then(|| format!("steps from {from} to {to}, which no link joins"))
        })
    }
}

fn info<'a>(field: &'a str, key: &str) -> Option<&'a str> {
    field.split(';').find_map(|part| {
        part.split_once('=')
            .filter(|(k, _)| *k == key)
            .map(|(_, v)| v)
    })
}

// A record's fields, and those of the others at its POS that `bcftools norm -m-`
// split from the same one, an allele each beside the reference's walk
struct Record {
    // LV, and for a nested snarl the ID of the one it is in, PS
    level: u32,
    parent: Option<String>,
    chrom: String,
    pos: String,
    id: String,
    reference: String,
    // but for those that hold a gap in an assembly, whose length is not known
    alleles: Vec<String>,
    gapped: usize,
    traversals: Vec<String>,
}

impl Record {
    fn absorb(&mut self, other: &mut Record) -> bool {
        let same = (&self.chrom, &self.pos, &self.reference, &self.traversals[0])
            == (
                &other.chrom,
                &other.pos,
                &other.reference,
                &other.traversals[0],
            );
        if same {
            self.alleles.append(&mut other.alleles);
            self.gapped += other.gapped;
            for traversal in other.traversals.drain(..) {
                if !self.traversals.contains(&traversal) {
                    self.traversals.push(traversal);
                }
            }
        }
        same
    }

    // Whether the reference would be alone here but for alleles with a gap, so
    // that nothing known varies between the snarl's ends as a whole
    fn only_gapped(&self) -> bool {
        self.gapped > 0 && self.alleles.iter().all(|a| a == ".")
    }

    fn bubble(&self, vcf: &str, source: Option<&Source>) -> Result<Bubble, String> {
        let pos: u64 = self
            .pos
            .parse()
            .ok()
            .filter(|&pos| pos > 0)
            .ok_or_else(|| format!("{vcf}: POS {:?} is not a positive number", self.pos))?;
        let (chrom, start) = match source {
            Some(source) => source.place(&self.chrom, pos - 1),
            None => (self.chrom.as_str(), pos - 1),
        };
        let traversals: Vec<Vec<(char, &str)>> = self.traversals.iter().map(|t| steps(t)).collect();
        let ends: Vec<&str> = match traversals[0][..] {
            [(_, first), .., (_, last)] => vec![first, last],
            _ => Vec::new(),
        };
        // An inversion is a segment that alleles read both ways, as gfatools has
        // it. A `<` alone says only which way round the segment is stored
        let read: HashSet<(char, &str)> = traversals.iter().flatten().copied().collect();
        let inversion = read
            .iter()
            .any(|&(way, id)| way == '<' && read.contains(&('>', id)) && !ends.contains(&id));
        let segments: HashSet<&str> = read.iter().map(|step| step.1).collect();
        // the reference's own is no better known than another's across a gap
        let reference_gapped = holds_gap(self.reference.as_bytes());
        let lengths = std::iter::once(&self.reference)
            .filter(|_| !reference_gapped)
            .chain(self.alleles.iter().filter(|a| *a != "."))
            .map(String::len);
        // The source segment is qualified by the reference start: pggb folds
        // repeats, so the reference path can walk one snarl more than once and
        // `vg deconstruct` reports it once per visit.
        let ids = ends
            .iter()
            .enumerate()
            .map(|(at, id)| match at {
                0 => format!("{id}@{start}"),
                _ => id.to_string(),
            })
            .collect();
        Ok(Bubble {
            chrom: chrom.to_string(),
            start,
            end: start + self.reference.len() as u64,
            segments: segments.len(),
            walks: traversals.len(),
            inversion,
            lengths: lengths.clone().min().zip(lengths.max()),
            gapped: self.gapped + usize::from(reference_gapped),
            ids,
        })
    }
}

// Bubbles as the records come, a POS at a time
struct Rows<'a> {
    vcf: &'a str,
    min_alleles: usize,
    source: Option<&'a Source<'a>>,
    bubbles: Vec<Bubble>,
    // those that only alleles with a gap make, each with whether a snarl inside it
    // has been taken in its place, and where each ID has them: a reference that
    // walks a snarl twice gives two of one ID
    gapped: Vec<(Bubble, bool)>,
    by_id: HashMap<String, Vec<usize>>,
    checked: usize,
    foreign: Option<String>,
}

impl Rows<'_> {
    // The records of one POS, which may list a snarl before the one it is in
    fn settle(&mut self, records: &mut Vec<Record>) -> Result<(), String> {
        records.sort_by_key(|record| record.level);
        for record in records.drain(..) {
            let inside = record.parent.as_ref().map(|id| self.by_id.get(id));
            if record.traversals.len() < self.min_alleles || inside.is_some_and(|at| at.is_none()) {
                continue;
            }
            let bubble = record.bubble(self.vcf, self.source)?;
            if let Some(at) = inside.flatten() {
                let holds = |outer: &Bubble| {
                    outer.chrom == bubble.chrom
                        && outer.start <= bubble.start
                        && bubble.end <= outer.end
                };
                let Some(&outer) = at.iter().find(|&&at| holds(&self.gapped[at].0)) else {
                    continue;
                };
                self.gapped[outer].1 = true;
            }
            if let Some(source) = self.source.filter(|source| source.holds(&bubble)) {
                self.checked += 1;
                self.foreign = self.foreign.take().or_else(|| {
                    let mut walks = record.traversals.iter().map(|t| steps(t));
                    let why = walks.find_map(|walk| source.lacks(&walk))?;
                    Some(format!("the snarl {} {why}", record.id))
                });
            }
            if record.only_gapped() {
                let at = self.gapped.len();
                self.by_id.entry(record.id).or_default().push(at);
                self.gapped.push((bubble, false));
            } else {
                self.bubbles.push(bubble);
            }
        }
        Ok(())
    }
}

pub fn run(
    vcf: &str,
    prefix: &str,
    min_alleles: usize,
    source: Option<&Source>,
) -> Result<(), String> {
    let (mut total, mut top, mut unread) = (0, 0, 0);
    let mut rows = Rows {
        vcf,
        min_alleles,
        source,
        bubbles: Vec::new(),
        gapped: Vec::new(),
        by_id: HashMap::new(),
        checked: 0,
        foreign: None,
    };
    let mut here: Vec<Record> = Vec::new();
    for line in crate::open_input(vcf)?.lines() {
        let line = line.map_err(|e| format!("{vcf}: {e}"))?;
        if line.starts_with('#') {
            continue;
        }
        total += 1;
        let f: Vec<&str> = line.split('\t').collect();
        if f.len() < 8 {
            return Err(format!("{vcf}: a record has {} columns, not 8", f.len()));
        }
        // vcfwave cuts a snarl into its small variants, each with ORIGIN, whose
        // spans are not the snarl's
        if info(f[7], "ORIGIN").is_some() {
            unread += 1;
            continue;
        }
        // a nested snarl's span sits inside its parent's, so drawing both would
        // double the node count and overlap the backbone walk
        let Some(level) = info(f[7], "LV").and_then(|level| level.parse().ok()) else {
            continue;
        };
        let parent = info(f[7], "PS").filter(|_| level > 0).map(str::to_string);
        if level == 0 {
            top += 1;
        } else if parent.is_none() {
            continue;
        }
        let traversals: Vec<String> = info(f[7], "AT")
            .unwrap_or("")
            .split(',')
            .filter(|t| !steps(t).is_empty())
            .map(str::to_string)
            .collect();
        if traversals.is_empty() {
            unread += usize::from(level == 0);
            continue;
        }
        let (gapped, alleles): (Vec<&str>, Vec<&str>) =
            f[4].split(',').partition(|a| holds_gap(a.as_bytes()));
        let mut record = Record {
            level,
            parent,
            chrom: f[0].to_string(),
            pos: f[1].to_string(),
            id: f[2].to_string(),
            reference: f[3].to_string(),
            alleles: alleles.into_iter().map(str::to_string).collect(),
            gapped: gapped.len(),
            traversals,
        };
        if here
            .first()
            .is_some_and(|held| (&held.chrom, &held.pos) != (&record.chrom, &record.pos))
        {
            rows.settle(&mut here)?;
        }
        if !here.iter_mut().any(|held| held.absorb(&mut record)) {
            here.push(record);
        }
    }
    rows.settle(&mut here)?;
    let Rows {
        mut bubbles,
        gapped,
        checked,
        foreign,
        ..
    } = rows;
    let opened = gapped.iter().filter(|(_, opened)| *opened).count();
    bubbles.extend(
        gapped
            .into_iter()
            .filter(|(_, opened)| !opened)
            .map(|(b, _)| b),
    );

    if total > 0 && top == 0 && unread == 0 {
        eprintln!(
            "note: no record has LV=0, so no bubble was written; `vg deconstruct -a` writes the LV tag"
        );
    }
    if unread > 0 {
        eprintln!(
            "note: {unread} records give no bubble: they have no walks in AT, which `vg deconstruct \
             -a` writes without -u, or are pieces vcfwave cut a snarl into, whole in the VCF it \
             was given"
        );
    }
    if let Some(why) = foreign {
        eprintln!(
            "note: {why}, so the VCF is not of just this graph and the bubbles are written without \
             segment ids. Where vg numbered the segments anew, `vg deconstruct -O` on this \
             graph's GBZ writes its names"
        );
        for bubble in &mut bubbles {
            bubble.ids.clear();
        }
    } else if source.is_some() && checked == 0 && !bubbles.is_empty() {
        eprintln!(
            "note: no snarl is at a place on the graph's reference, so no segment id was checked \
             against the graph; do the VCF's contigs have the graph's names?"
        );
    }

    // top-level bubbles do not overlap; a snarl VCF may list overlapping records
    bubbles.sort_by(|a, b| {
        (a.chrom.as_bytes(), a.start, a.end).cmp(&(b.chrom.as_bytes(), b.start, b.end))
    });
    let mut kept: Vec<Bubble> = Vec::new();
    let mut dropped = 0;
    for bubble in bubbles {
        match kept.last() {
            Some(prev) if prev.chrom == bubble.chrom && bubble.start < prev.end => dropped += 1,
            _ => kept.push(bubble),
        }
    }

    let out = format!("{prefix}.bubbles.bed.gz");
    let mut writer = Writer::create(&out)?;
    let or_dot = |known: Option<usize>| known.map_or(".".to_string(), |n| n.to_string());
    for b in &kept {
        let line = format!(
            "{}\t{}\t{}\t{}\t{}\t{}\t{}\t{}\t{}\t.\t.\t{}\n",
            b.chrom,
            b.start,
            b.end,
            b.segments,
            b.walks,
            u8::from(b.inversion),
            or_dot(b.lengths.map(|(shortest, _)| shortest)),
            or_dot(b.lengths.map(|(_, longest)| longest)),
            or_dot(Some(b.gapped).filter(|&n| n > 0)),
            b.ids.join(",")
        );
        writer.push(b.chrom.as_bytes(), b.start, b.end, line.as_bytes())?;
    }
    let index = writer.finish()?;
    eprintln!(
        "{total} records, {top} top level, {} bubbles -> {out} (+ .{index}){}",
        kept.len(),
        if dropped > 0 {
            format!(", {dropped} dropped as overlapping")
        } else {
            String::new()
        }
    );
    if opened > 0 {
        eprintln!(
            "note: {opened} bubbles came only from alleles with a gap in them, so the bubbles inside \
             are written in their place"
        );
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{same_contig, whole_contig};

    #[test]
    fn a_contig_is_the_same_with_its_sample_left_out_and_not_with_another() {
        let same = |a: &str, b: &str| same_contig(a.as_bytes(), b.as_bytes());
        assert!(same("GRCh38#0#chr1", "GRCh38#0#chr1"));
        assert!(same("GRCh38#0#chr1", "chr1"));
        assert!(same("chr1", "GRCh38#0#chr1"));
        assert!(!same("GRCh38#0#chr1", "CHM13#0#chr1"));
        assert!(!same("GRCh38#0#chr1", "GRCh38#0#chr11"));
        assert!(!same("chr1", "chr11"));
    }

    #[test]
    fn a_range_after_a_contigs_name_moves_the_position() {
        assert_eq!(whole_contig("x#0#c:20-72", 19), ("x#0#c", 39));
        assert_eq!(whole_contig("x#0#c", 19), ("x#0#c", 19));
        assert_eq!(whole_contig("HLA:A-1", 19), ("HLA:A-1", 19));
    }
}

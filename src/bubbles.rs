// The bubble BED `gfatools bubble` writes, read out of a `vg deconstruct`
// snarl VCF instead, so a pggb or Minigraph-Cactus graph gets the bubble track
// that an rGFA gets from gfatools, which finds no bubbles on a plain GFA.
// Ports jbrowse-components' snarls_to_bubble_bed.py.
//
// Each VCF record has what a bubble needs: ID `>source>sink` gives the
// snarl's boundary segments, POS and REF its span on the reference, LV its
// level in the snarl tree and AT one traversal per allele. Top level (LV=0) is
// the cut gfatools makes by reporting top-level bubbles only.
//
// Columns are those of gfatools, and only the ones MinigraphBubbleAdapter reads are
// meaningful: chrom, start, end, segments, walks, inversion, shortest, longest,
// three `.`, then the comma-separated segment ids.

use std::collections::{HashMap, HashSet};
use std::io::BufRead;

use crate::bed::Writer;
use crate::gfa::{Graph, Link};
use crate::intern::Interner;
use crate::place::Placed;

struct Bubble {
    chrom: String,
    start: u64,
    end: u64,
    segments: usize,
    walks: usize,
    inversion: bool,
    shortest: usize,
    longest: usize,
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

// The snarl's boundary segments, from an ID like `>1>4`. vcfwave writes one
// record as several, `>1>4_1` and `>1>4_2`, and bcftools joins IDs with `;`, so
// a name no traversal has is read without its `_1`
fn boundary<'a>(id: &'a str, segments: &HashSet<&str>) -> Vec<&'a str> {
    steps(id.split(';').next().unwrap_or(id))
        .into_iter()
        .map(|(_, name)| match name.rsplit_once('_') {
            Some((whole, part))
                if !segments.contains(name)
                    && !part.is_empty()
                    && part.bytes().all(|b| b.is_ascii_digit()) =>
            {
                whole
            }
            _ => name,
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

// The graph a snarl VCF should be of, as the index holds it: with the segments
// `place::flip` turned to read forward
pub struct Source<'a> {
    names: &'a Interner,
    flipped: &'a [bool],
    links: HashSet<(u32, bool, u32, bool)>,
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
            flipped: &placed.flipped,
            links: graph.links.iter().map(Link::key).collect(),
            stretches,
        }
    }

    // Whether the graph's reference covers a place. A VCF of a whole genome or
    // chromosome has places that the graph of a part lacks
    fn covers(&self, contig: &str, at: u64) -> bool {
        let (contig, at) = whole_contig(contig, at);
        self.stretches.iter().any(|(held, &(start, end))| {
            (start..end).contains(&at) && same_contig(held, contig.as_bytes())
        })
    }

    // Whether the index reads a step reversed
    fn reversed(&self, (orientation, name): (char, &str)) -> bool {
        let segment = self.names.get(name.as_bytes());
        (orientation == '<') != segment.is_some_and(|segment| self.flipped[segment as usize])
    }

    // Why this graph has no such walk, where it has none
    fn lacks(&self, traversal: &[(char, &str)]) -> Option<String> {
        let segment = |name: &str| self.names.get(name.as_bytes());
        if let Some((_, name)) = traversal.iter().find(|(_, name)| segment(name).is_none()) {
            return Some(format!("has the segment {name}, which the graph lacks"));
        }
        traversal.windows(2).find_map(|pair| {
            let link = Link {
                source: segment(pair[0].1)?,
                source_reversed: self.reversed(pair[0]),
                target: segment(pair[1].1)?,
                target_reversed: self.reversed(pair[1]),
            };
            let ((a, from), (b, to)) = (pair[0], pair[1]);
            (!self.links.contains(&link.key()))
                .then(|| format!("steps {a}{from}{b}{to}, which no link joins"))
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

// `source` checks each record its reference covers against the graph. Without it
// no segment counts as turned to read forward
pub fn run(
    vcf: &str,
    prefix: &str,
    min_alleles: usize,
    source: Option<&Source>,
) -> Result<(), String> {
    let (mut total, mut top, mut checked) = (0, 0, 0);
    let mut bubbles: Vec<Bubble> = Vec::new();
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
        // a nested snarl's span sits inside its parent's, so drawing both would
        // double the node count and overlap the backbone walk
        if info(f[7], "LV") != Some("0") {
            continue;
        }
        top += 1;
        let traversals: Vec<&str> = info(f[7], "AT")
            .unwrap_or("")
            .split(',')
            .filter(|t| !t.is_empty())
            .collect();
        if traversals.len() < min_alleles {
            continue;
        }
        let pos: u64 = f[1]
            .parse()
            .ok()
            .filter(|&pos| pos > 0)
            .ok_or_else(|| format!("{vcf}: POS {:?} is not a positive number", f[1]))?;
        let traversals: Vec<Vec<(char, &str)>> = traversals.into_iter().map(steps).collect();
        let segments: HashSet<&str> = traversals.iter().flatten().map(|step| step.1).collect();
        let boundary = boundary(f[2], &segments);
        if let Some(source) = source.filter(|source| source.covers(f[0], pos - 1)) {
            checked += 1;
            if let Some(why) = traversals.iter().find_map(|t| source.lacks(t)) {
                return Err(format!(
                    "{vcf}: the snarl {} {why}, so the VCF's segments are not this graph's. vg \
                     numbers them anew where a name is no integer or a segment is long; `vg \
                     deconstruct -O` on the graph's GBZ writes the graph's own names",
                    f[2]
                ));
            }
        }
        // a reverse step on an interior segment reads that piece backwards; a
        // snarl written `<5<2` is the same snarl approached from the other end,
        // so the boundaries are excluded
        let inversion = traversals.iter().flatten().any(|&step| {
            let reversed = source.map_or(step.0 == '<', |source| source.reversed(step));
            reversed && !boundary.contains(&step.1)
        });
        let lengths: Vec<usize> = std::iter::once(f[3].len())
            .chain(f[4].split(',').filter(|a| *a != ".").map(str::len))
            .collect();
        let start = pos - 1;
        // The source segment is qualified by the reference start: pggb folds
        // repeats, so the reference path can walk one snarl more than once and
        // `vg deconstruct` reports it once per visit.
        let mut ids: Vec<String> = boundary.iter().map(|s| s.to_string()).collect();
        if let Some(first) = ids.first_mut() {
            *first = format!("{first}@{start}");
        }
        bubbles.push(Bubble {
            chrom: f[0].to_string(),
            start,
            end: start + f[3].len() as u64,
            segments: segments.len(),
            walks: traversals.len(),
            inversion,
            shortest: lengths.iter().copied().min().unwrap_or(0),
            longest: lengths.iter().copied().max().unwrap_or(0),
            ids,
        });
    }

    if total > 0 && top == 0 {
        eprintln!(
            "note: no record has LV=0, so no bubble was written; `vg deconstruct -a` writes the LV tag"
        );
    }

    if source.is_some() && checked == 0 && !bubbles.is_empty() {
        eprintln!(
            "note: no snarl is at a place on the graph's reference, so none was checked against \
             the graph; do the VCF's contigs have the graph's names?"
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
    for b in &kept {
        let line = format!(
            "{}\t{}\t{}\t{}\t{}\t{}\t{}\t{}\t.\t.\t.\t{}\n",
            b.chrom,
            b.start,
            b.end,
            b.segments,
            b.walks,
            u8::from(b.inversion),
            b.shortest,
            b.longest,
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

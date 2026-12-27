// gfa-to-tabix events: a walk file's events file (docs/events-format.md,
// ADR 0019), read from the walk file alone. Per reference sequence, in the
// walk file's container (units.rs): a `coarse` unit of its `cover` rows and
// its `event` rows of 100 kb or more, then a `fine` unit of its other `event`
// rows where it has any.

use std::collections::{BTreeMap, HashSet};
use std::fs::File;
use std::thread;

use crate::units::UnitFile;
use crate::walk_file::{
    Entry, Reference, Table, WalkFile, cols, in_order, number, read_unit, strand, tokens,
};

// The least size of an event the file holds
const FLOOR: u64 = 1000;

// The least size of an event in a sequence's `coarse` unit; smaller ones
// are in its `fine` unit
const COARSE: u64 = 100_000;

// An event, the way round with the lesser leavePos, `+` first on a tie;
// strands are b'+' or b'-', which sort that way
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
struct Key {
    leave: u64,
    leave_strand: u8,
    rejoin: u64,
    rejoin_strand: u8,
    own: u64,
    missing: u64,
}

fn flip(strand: u8) -> u8 {
    if strand == b'+' { b'-' } else { b'+' }
}

impl Key {
    fn new(leave: u64, ls: u8, rejoin: u64, rs: u8, own: u64, missing: u64) -> Key {
        let (leave, leave_strand, rejoin, rejoin_strand) =
            (leave, ls, rejoin, rs).min((rejoin, flip(rs), leave, flip(ls)));
        Key {
            leave,
            leave_strand,
            rejoin,
            rejoin_strand,
            own,
            missing,
        }
    }
}

// What the events need of one tile: which haplotypes have a walk or abridged
// row in it or its detail units, and each kept event its routes give, with
// a haplotype and how many times it takes the event
#[derive(Default)]
struct TileEvents {
    present: Vec<u32>,
    events: Vec<(Key, u32, u32)>,
}

// A departure record's columns the events need
struct Record {
    path: Vec<u8>,
    hap_start: u64,
    own: u64,
    missing: u64,
    leave: u64,
    leave_strand: u8,
    rejoin: u64,
    rejoin_strand: u8,
}

enum Done {
    Tile(TileEvents),
    Bin(Vec<Record>),
}

struct Sequence<'a> {
    walks: &'a WalkFile,
    name: &'a str,
    holes: &'a [(u64, u64)],
}

impl Sequence<'_> {
    fn what(&self) -> String {
        format!("{}: {}", self.walks.path, self.name)
    }

    fn holes_inside(&self, from: u64, to: u64) -> u64 {
        self.holes
            .iter()
            .map(|&(a, b)| b.min(to).saturating_sub(a.max(from)))
            .sum()
    }

    // The larger of ownBp - missingBp and the span less the holes in it
    fn size(&self, key: &Key) -> u64 {
        let span = key.rejoin - key.leave - self.holes_inside(key.leave, key.rejoin);
        key.own.saturating_sub(key.missing).max(span)
    }

    // An event is kept where its size is FLOOR or more, or its strands differ
    fn kept(&self, key: &Key) -> bool {
        key.leave_strand != key.rejoin_strand || self.size(key) >= FLOOR
    }

    // A tile and its detail units
    fn tile(
        &self,
        file: &mut File,
        tile: &Entry,
        details: &[&Entry],
    ) -> Result<TileEvents, String> {
        let what = format!("{} tile {}", self.what(), tile.name);
        let rows = self.walks.unit(file, self.name, tile)?;
        let reference = Reference::read(&rows, &what)?;
        let mut present = HashSet::new();
        let mut counts: BTreeMap<(Key, u32), u32> = BTreeMap::new();
        self.routes(&rows, &reference, &mut present, &mut counts, &what)?;
        for detail in details {
            let rows = self.walks.unit(file, self.name, detail)?;
            let what = format!("{what} detail {}", detail.name);
            self.routes(&rows, &reference, &mut present, &mut counts, &what)?;
        }
        let mut present: Vec<u32> = present.into_iter().collect();
        present.sort_unstable();
        Ok(TileEvents {
            present,
            events: counts.into_iter().map(|((k, h), n)| (k, h, n)).collect(),
        })
    }

    // A tile's or detail unit's rows: the haplotypes of its walk and abridged
    // rows, and the kept events of the routes its walk rows take, each time
    // they take one
    fn routes(
        &self,
        rows: &[u8],
        reference: &Reference,
        present: &mut HashSet<u32>,
        counts: &mut BTreeMap<(Key, u32), u32>,
        what: &str,
    ) -> Result<(), String> {
        // each route's event, where it is one the file keeps
        let routes: Vec<Option<Key>> = reference
            .routes(rows, what)?
            .iter()
            .map(|route| {
                let (entry, exit) = (route.entry?, route.exit?);
                let strand = |along| if along { b'+' } else { b'-' };
                let key = Key::new(
                    reference.after(entry),
                    strand(entry.along),
                    reference.before(exit),
                    strand(exit.along),
                    route.own,
                    0,
                );
                self.kept(&key).then_some(key)
            })
            .collect();
        for line in rows.split(|&b| b == b'\n') {
            let c = cols(line);
            if c.len() < 4 {
                continue;
            }
            match c[3] {
                b"walk" if c.len() > 10 => {
                    let hap = self.walks.haplotype(self.name, c[4])?;
                    present.insert(hap);
                    let mut id = 0i64;
                    for t in tokens(c[10], what)? {
                        id += t.div_euclid(2);
                        let route = routes.get(id as usize).ok_or_else(|| {
                            format!("{what}: a walk row takes route {id}, which is not listed")
                        })?;
                        if let Some(key) = route {
                            *counts.entry((*key, hap)).or_default() += 1;
                        }
                    }
                }
                b"abridged" if c.len() > 4 => {
                    present.insert(self.walks.haplotype(self.name, c[4])?);
                }
                _ => {}
            }
        }
        Ok(())
    }

    fn bin(&self, file: &mut File, bin: &Entry) -> Result<Vec<Record>, String> {
        let rows = self.walks.unit(file, self.name, bin)?;
        let what = format!("{} departures {}", self.what(), bin.start);
        let mut records = Vec::new();
        for line in rows.split(|&b| b == b'\n') {
            let c = cols(line);
            // one across a gap in the assembly is no event
            if c.len() < 13
                || c[3] != b"departure"
                || c.iter().skip(15).any(|tag| tag.starts_with(b"nBp:i:"))
            {
                continue;
            }
            records.push(Record {
                path: c[4].to_vec(),
                hap_start: number(c[5], &what)?,
                own: number(c[6], &what)?,
                missing: number(c[7], &what)?,
                leave: number(c[8], &what)?,
                leave_strand: strand(c[9], &what)?,
                rejoin: number(c[11], &what)?,
                rejoin_strand: strand(c[12], &what)?,
            });
        }
        Ok(records)
    }
}

fn haps_text(haps: &BTreeMap<u32, u32>) -> String {
    if haps.is_empty() {
        return ".".to_string();
    }
    let items: Vec<String> = haps
        .iter()
        .map(|(h, k)| {
            if *k > 1 {
                format!("{h}*{k}")
            } else {
                h.to_string()
            }
        })
        .collect();
    items.join(",")
}

// The `events` unit's rows of one sequence: its cover rows, then its event
// rows in order of start, end and text
fn sequence_rows(
    walks: &WalkFile,
    name: &str,
    table: &[u8],
    threads: usize,
) -> Result<Rows, String> {
    let table = Table::read(walks, name, table)?;
    let length = table.length;
    let tiles = table.of_kind("tile");
    let details = table.details();
    let bins = table.of_kind("departures");
    let sequence = Sequence {
        walks,
        name,
        holes: walks.holes.get(name).map_or(&[], Vec::as_slice),
    };
    // tiles first, then departure bins, each a task
    let done = in_order(&walks.path, tiles.len() + bins.len(), threads, |file, k| {
        if k < tiles.len() {
            let own = details
                .get(tiles[k].name.as_str())
                .map_or(&[][..], Vec::as_slice);
            sequence.tile(file, tiles[k], own).map(Done::Tile)
        } else {
            sequence.bin(file, bins[k - tiles.len()]).map(Done::Bin)
        }
    })?;
    let mut cover: Vec<(u64, u64, Vec<u32>)> = Vec::new();
    let mut events: BTreeMap<Key, BTreeMap<u32, u32>> = BTreeMap::new();
    let mut seen: HashSet<(Vec<u8>, u64, u64, u64)> = HashSet::new();
    for (k, result) in done.into_iter().enumerate() {
        match result {
            Done::Tile(t) => {
                let tile = tiles[k];
                match cover.last_mut() {
                    Some(last) if last.2 == t.present => last.1 = tile.end,
                    _ => cover.push((tile.start, tile.end, t.present)),
                }
                for (key, hap, n) in t.events {
                    *events.entry(key).or_default().entry(hap).or_default() += n;
                }
            }
            Done::Bin(records) => {
                for d in records {
                    let Record {
                        path,
                        hap_start,
                        own,
                        missing,
                        leave,
                        leave_strand,
                        rejoin,
                        rejoin_strand,
                    } = d;
                    let hap = walks.haplotype(name, &path)?;
                    if !seen.insert((path, hap_start, leave, rejoin)) {
                        continue;
                    }
                    let key = Key::new(leave, leave_strand, rejoin, rejoin_strand, own, missing);
                    if sequence.kept(&key) {
                        *events.entry(key).or_default().entry(hap).or_default() += 1;
                    }
                }
            }
        }
    }
    let mut coarse = Vec::new();
    for (start, end, haps) in &cover {
        let haps: BTreeMap<u32, u32> = haps.iter().map(|&h| (h, 1)).collect();
        coarse.extend_from_slice(
            format!("{name}\t{start}\t{end}\tcover\t{}\n", haps_text(&haps)).as_bytes(),
        );
    }
    let mut rows: Vec<(u64, u64, Vec<u8>, bool)> = events
        .iter()
        .map(|(key, haps)| {
            let start = key.leave.saturating_sub(1);
            let end = (key.rejoin + 1).min(length);
            let line = format!(
                "{name}\t{start}\t{end}\tevent\t{}\t{}\t{}\t{}\t{}\t{}\t{}\n",
                key.leave,
                key.leave_strand as char,
                key.rejoin,
                key.rejoin_strand as char,
                key.own,
                key.missing,
                haps_text(haps)
            );
            (start, end, line.into_bytes(), sequence.size(key) >= COARSE)
        })
        .collect();
    rows.sort_unstable();
    let mut fine = Vec::new();
    let mut coarse_events = 0;
    for (_, _, line, large) in &rows {
        if *large {
            coarse.extend_from_slice(line);
            coarse_events += 1;
        } else {
            fine.extend_from_slice(line);
        }
    }
    Ok(Rows {
        length,
        coarse,
        fine,
        covers: cover.len(),
        coarse_events,
        fine_events: rows.len() - coarse_events,
    })
}

// A sequence's two units' rows
struct Rows {
    length: u64,
    // cover rows, then event rows of COARSE or more
    coarse: Vec<u8>,
    // event rows under COARSE, none for no unit
    fine: Vec<u8>,
    covers: usize,
    coarse_events: usize,
    fine_events: usize,
}

pub fn run(walks: &str, prefix: &str) -> Result<(), String> {
    let walks = WalkFile::open(
        walks,
        "An events file is written only for a walk file whose reference passes every node once \
         (ADR 0019)",
    )?;
    let threads = thread::available_parallelism().map_or(4, |n| n.get());
    let path = format!("{prefix}.events.gz");
    let header = format!("#events\twalks:Z:{}\n", walks.hash);
    let mut out = UnitFile::create(&path, header.as_bytes(), threads)?;
    let mut file = File::open(&walks.path).map_err(|e| format!("{}: {e}", walks.path))?;
    let (mut covers, mut coarse, mut fine) = (0, 0, 0);
    for (name, offset, length) in &walks.sequences {
        let table = read_unit(&mut file, &walks.path, *offset, *length)?;
        let rows = sequence_rows(&walks, name, &table, threads)?;
        let bp = rows.length;
        out.begin(name.as_bytes(), (0, bp), "coarse", ".")?;
        out.write(&rows.coarse)?;
        out.end()?;
        if !rows.fine.is_empty() {
            out.begin(name.as_bytes(), (0, bp), "fine", ".")?;
            out.write(&rows.fine)?;
            out.end()?;
        }
        out.table(name.as_bytes(), bp)?;
        covers += rows.covers;
        coarse += rows.coarse_events;
        fine += rows.fine_events;
    }
    out.finish()?;
    eprintln!(
        "{} sequences, {covers} cover rows, {coarse} event rows of 100 kb or more in coarse \
         units, {fine} under 100 kb in fine units -> {path} (+ .idx), walks:Z:{}",
        walks.sequences.len(),
        walks.hash
    );
    Ok(())
}

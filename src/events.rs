// gfa-to-tabix events: a walk file's events file (docs/events-format.md,
// ADR 0019), read from the walk file alone. Per reference sequence, in the
// walk file's container (units.rs): a `coarse` unit of its `cover` rows and
// its `event` rows of 100 kb or more, then a `fine` unit of its other `event`
// rows where it has any.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::thread;

use flate2::read::MultiGzDecoder;

use crate::gfa::fnv1a64;
use crate::units::UnitFile;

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

// What the walk file's directory and header give
struct Walks {
    path: String,
    // FNV-1a 64 of the directory's bytes, as 16 hex digits
    hash: String,
    // the walk file's sequences in file order, each with its table
    sequences: Vec<(String, u64, u64)>,
    // each #haplotype line's name, by its number from 0
    haplotypes: HashMap<Vec<u8>, u32>,
    // each sequence's #hole lines
    holes: HashMap<String, Vec<(u64, u64)>>,
}

fn read_unit(file: &mut File, path: &str, offset: u64, length: u64) -> Result<Vec<u8>, String> {
    let io = |e: std::io::Error| format!("{path}: {e}");
    let mut packed = vec![0; length as usize];
    file.seek(SeekFrom::Start(offset)).map_err(io)?;
    file.read_exact(&mut packed).map_err(io)?;
    let mut text = Vec::new();
    MultiGzDecoder::new(packed.as_slice())
        .read_to_end(&mut text)
        .map_err(io)?;
    Ok(text)
}

fn number(field: &[u8], what: &str) -> Result<u64, String> {
    std::str::from_utf8(field)
        .ok()
        .and_then(|t| t.parse().ok())
        .ok_or_else(|| {
            format!(
                "{what}: {:?} is not a number",
                String::from_utf8_lossy(field)
            )
        })
}

fn tags<'a>(line: &'a str, name: &str) -> Option<&'a str> {
    line.split('\t').skip(1).find_map(|t| t.strip_prefix(name))
}

// Refuses a `#walks` line that does not state format:i:8 and revisited:i:0
fn stated(path: &str, place: &str, line: &str) -> Result<(), String> {
    if !line.starts_with("#walks\t") || tags(line, "format:i:") != Some("8") {
        return Err(format!(
            "{path}: not a walk file of format 8: its {place} does not state format:i:8"
        ));
    }
    if tags(line, "revisited:i:") != Some("0") {
        return Err(format!(
            "{path}: its {place} does not state revisited:i:0. An events file is written only for a \
             walk file whose reference passes every node once (ADR 0019)"
        ));
    }
    Ok(())
}

impl Walks {
    fn open(path: &str) -> Result<Walks, String> {
        let index = format!("{path}.idx");
        let directory = fs::read(&index).map_err(|e| format!("{index}: {e}"))?;
        let hash = format!("{:016x}", fnv1a64(&directory));
        let text = String::from_utf8(directory).map_err(|_| format!("{index}: not text"))?;
        let mut lines = text.lines();
        stated(
            path,
            "directory's first line",
            lines.next().unwrap_or_default(),
        )?;
        let mut header = None;
        let mut sequences = Vec::new();
        for line in lines {
            let fields: Vec<&str> = line.split('\t').collect();
            if fields[0] == "#header" && fields.len() == 3 {
                header = Some((
                    number(fields[1].as_bytes(), &index)?,
                    number(fields[2].as_bytes(), &index)?,
                ));
            } else if !fields[0].starts_with('#') {
                if fields.len() != 3 {
                    return Err(format!("{index}: {line:?} is not seq offset length"));
                }
                sequences.push((
                    fields[0].to_string(),
                    number(fields[1].as_bytes(), &index)?,
                    number(fields[2].as_bytes(), &index)?,
                ));
            }
        }
        let (offset, length) = header.ok_or_else(|| format!("{index}: no #header line"))?;
        let mut file = File::open(path).map_err(|e| format!("{path}: {e}"))?;
        let header = read_unit(&mut file, path, offset, length)?;
        let header = String::from_utf8(header).map_err(|_| format!("{path}: header not text"))?;
        stated(path, "header", header.lines().next().unwrap_or_default())?;
        let mut haplotypes = HashMap::new();
        let mut holes: HashMap<String, Vec<(u64, u64)>> = HashMap::new();
        for line in header.lines() {
            let fields: Vec<&str> = line.split('\t').collect();
            match fields[0] {
                "#haplotype" => {
                    let next = haplotypes.len() as u32;
                    haplotypes.insert(fields[1].as_bytes().to_vec(), next);
                }
                "#hole" => holes.entry(fields[1].to_string()).or_default().push((
                    number(fields[2].as_bytes(), path)?,
                    number(fields[3].as_bytes(), path)?,
                )),
                _ => {}
            }
        }
        Ok(Walks {
            path: path.to_string(),
            hash,
            sequences,
            haplotypes,
            holes,
        })
    }

    // The number of the #haplotype line a path is listed under: its name up
    // to the second `#`, with one `#` up to that, with none the whole name
    fn haplotype(&self, seq: &str, path: &[u8]) -> Result<u32, String> {
        let mut marks = memchr::memchr_iter(b'#', path);
        let under = match (marks.next(), marks.next()) {
            (Some(_), Some(second)) => &path[..second],
            (Some(first), None) => &path[..first],
            _ => path,
        };
        self.haplotypes.get(under).copied().ok_or_else(|| {
            format!(
                "{}: {seq}: path {} is listed under no #haplotype line",
                self.path,
                String::from_utf8_lossy(path)
            )
        })
    }
}

// A unit the table lists: its extent, name and bytes
struct Entry {
    start: u64,
    end: u64,
    kind: String,
    name: String,
    offset: u64,
    length: u64,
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
    walks: &'a Walks,
    name: &'a str,
    holes: &'a [(u64, u64)],
}

fn cols(line: &[u8]) -> Vec<&[u8]> {
    line.split(|&b| b == b'\t').collect()
}

fn strand(field: &[u8], what: &str) -> Result<u8, String> {
    match field {
        b"+" => Ok(b'+'),
        b"-" => Ok(b'-'),
        _ => Err(format!(
            "{what}: {:?} is not a strand",
            String::from_utf8_lossy(field)
        )),
    }
}

// The tokens of a list, `.` for none
fn tokens(field: &[u8], what: &str) -> Result<Vec<i64>, String> {
    if field == b"." {
        return Ok(Vec::new());
    }
    field
        .split(|&b| b == b',')
        .map(|t| {
            std::str::from_utf8(t)
                .ok()
                .and_then(|t| t.parse().ok())
                .ok_or_else(|| format!("{what}: token {:?}", String::from_utf8_lossy(t)))
        })
        .collect()
}

// Delta tokens to handles, chained from `previous`, which it moves on
fn handles(field: &[u8], previous: &mut i64, what: &str) -> Result<Vec<u64>, String> {
    Ok(tokens(field, what)?
        .into_iter()
        .map(|t| {
            *previous += t.div_euclid(2);
            (2 * *previous + t.rem_euclid(2)) as u64
        })
        .collect())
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

    // Checks a unit's #unit line against its table entry and returns its rows
    fn unit(&self, file: &mut File, entry: &Entry) -> Result<Vec<u8>, String> {
        let mut text = read_unit(file, &self.walks.path, entry.offset, entry.length)?;
        let line = format!(
            "#unit\t{}\t{}\t{}\t{}\t{}\n",
            self.name, entry.start, entry.end, entry.kind, entry.name
        );
        if !text.starts_with(line.as_bytes()) || !text.ends_with(b"\n") {
            return Err(format!(
                "{}: the unit at {} does not start {:?} or does not end in a newline",
                self.walks.path,
                entry.offset,
                line.trim_end()
            ));
        }
        text.drain(..line.len()).for_each(drop);
        Ok(text)
    }

    // A tile and its detail units
    fn tile(
        &self,
        file: &mut File,
        tile: &Entry,
        details: &[&Entry],
    ) -> Result<TileEvents, String> {
        let what = format!("{} tile {}", self.what(), tile.name);
        let rows = self.unit(file, tile)?;
        // R: each position's handle, length and offset
        let mut refs: Vec<(u64, &[u8], &[u8])> = Vec::new();
        for line in rows.split(|&b| b == b'\n') {
            let c = cols(line);
            if c.len() > 10 && c[3] == b"ref" {
                refs.push((number(c[6], &what)?, c[9], c[10]));
            }
        }
        refs.sort_by_key(|r| r.0);
        let mut r: Vec<(u64, u64, u64)> = Vec::new();
        let mut place: HashMap<u64, usize> = HashMap::new();
        for (offset, steps, lengths) in refs {
            let mut at = offset;
            let steps = handles(steps, &mut 0, &what)?;
            let lengths = tokens(lengths, &what)?;
            if steps.len() != lengths.len() {
                return Err(format!(
                    "{what}: a ref row's steps and lengths differ in number"
                ));
            }
            for (h, l) in steps.into_iter().zip(lengths) {
                place.entry(h >> 1).or_insert(r.len());
                r.push((h, l as u64, at));
                at += l as u64;
            }
        }
        let mut present = HashSet::new();
        let mut counts: BTreeMap<(Key, u32), u32> = BTreeMap::new();
        self.routes(&rows, &r, &place, &mut present, &mut counts, &what)?;
        for detail in details {
            let rows = self.unit(file, detail)?;
            let what = format!("{what} detail {}", detail.name);
            self.routes(&rows, &r, &place, &mut present, &mut counts, &what)?;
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
        r: &[(u64, u64, u64)],
        place: &HashMap<u64, usize>,
        present: &mut HashSet<u32>,
        counts: &mut BTreeMap<(Key, u32), u32>,
        what: &str,
    ) -> Result<(), String> {
        let mut lengths: HashMap<u64, u64> = HashMap::new();
        let mut routes: Vec<Option<Key>> = Vec::new();
        let mut previous = 0i64;
        let on_r = |h: u64| -> Result<(u64, u64, u64), String> {
            place
                .get(&(h >> 1))
                .map(|&i| r[i])
                .ok_or_else(|| format!("{what}: a route's end {h} is not on R"))
        };
        for line in rows.split(|&b| b == b'\n') {
            let c = cols(line);
            if c.len() < 4 {
                continue;
            }
            match c[3] {
                b"nodes" if c.len() > 5 => {
                    let mut id = 0i64;
                    for (d, l) in tokens(c[4], what)?.into_iter().zip(tokens(c[5], what)?) {
                        id += d;
                        lengths.insert(id as u64, l as u64);
                    }
                }
                b"route" if c.len() > 6 => {
                    let entry = handles(c[4], &mut previous, what)?;
                    let interior = handles(c[5], &mut previous, what)?;
                    let exit = handles(c[6], &mut previous, what)?;
                    let key = match (entry.first(), exit.first()) {
                        (Some(&e), Some(&x)) => {
                            let (ha, la, oa) = on_r(e)?;
                            let (hb, lb, ob) = on_r(x)?;
                            let own = interior
                                .iter()
                                .map(|h| {
                                    lengths.get(&(h >> 1)).copied().ok_or_else(|| {
                                        format!("{what}: node {} has no length", h >> 1)
                                    })
                                })
                                .sum::<Result<u64, String>>()?;
                            let (leave, ls) = if ha == e { (oa + la, b'+') } else { (oa, b'-') };
                            let (rejoin, rs) = if hb == x { (ob, b'+') } else { (ob + lb, b'-') };
                            let key = Key::new(leave, ls, rejoin, rs, own, 0);
                            self.kept(&key).then_some(key)
                        }
                        _ => None,
                    };
                    routes.push(key);
                }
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
        let rows = self.unit(file, bin)?;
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
fn sequence_rows(walks: &Walks, name: &str, table: &[u8], threads: usize) -> Result<Rows, String> {
    let what = format!("{}: {name}'s table", walks.path);
    let mut lines = table.split(|&b| b == b'\n').filter(|l| !l.is_empty());
    let head = cols(lines.next().unwrap_or_default());
    if head.len() != 6 || head[0] != b"#unit" || head[1] != name.as_bytes() || head[4] != b"table" {
        return Err(format!("{what}: does not start with its #unit line"));
    }
    let length = number(head[3], &what)?;
    let mut entries = Vec::new();
    for line in lines {
        let c = cols(line);
        if c.len() != 8 || c[0] != b"#entry" {
            return Err(format!(
                "{what}: {:?} is not an #entry line",
                String::from_utf8_lossy(line)
            ));
        }
        entries.push(Entry {
            start: number(c[2], &what)?,
            end: number(c[3], &what)?,
            kind: String::from_utf8_lossy(c[4]).into_owned(),
            name: String::from_utf8_lossy(c[5]).into_owned(),
            offset: number(c[6], &what)?,
            length: number(c[7], &what)?,
        });
    }
    let tiles: Vec<&Entry> = entries.iter().filter(|e| e.kind == "tile").collect();
    let mut details: HashMap<&str, Vec<&Entry>> = HashMap::new();
    for e in entries.iter().filter(|e| e.kind == "detail") {
        let tile = e.name.split(':').next().unwrap_or_default();
        details.entry(tile).or_default().push(e);
    }
    let bins: Vec<&Entry> = entries.iter().filter(|e| e.kind == "departures").collect();
    let sequence = Sequence {
        walks,
        name,
        holes: walks.holes.get(name).map_or(&[], Vec::as_slice),
    };
    // tiles first, then departure bins, each a task; results in task order
    let tasks = tiles.len() + bins.len();
    let next = AtomicUsize::new(0);
    let done: Vec<Mutex<Option<Result<Done, String>>>> =
        (0..tasks).map(|_| Mutex::new(None)).collect();
    thread::scope(|scope| {
        for _ in 0..threads.min(tasks).max(1) {
            scope.spawn(|| {
                let mut file = match File::open(&walks.path) {
                    Ok(file) => file,
                    Err(e) => {
                        let k = next.fetch_add(1, Ordering::Relaxed);
                        if k < tasks {
                            *done[k].lock().unwrap() = Some(Err(format!("{}: {e}", walks.path)));
                        }
                        return;
                    }
                };
                loop {
                    let k = next.fetch_add(1, Ordering::Relaxed);
                    if k >= tasks {
                        break;
                    }
                    let result = if k < tiles.len() {
                        let tile = tiles[k];
                        let own = details
                            .get(tile.name.as_str())
                            .map_or(&[][..], Vec::as_slice);
                        sequence.tile(&mut file, tile, own).map(Done::Tile)
                    } else {
                        sequence
                            .bin(&mut file, bins[k - tiles.len()])
                            .map(Done::Bin)
                    };
                    *done[k].lock().unwrap() = Some(result);
                }
            });
        }
    });
    let mut cover: Vec<(u64, u64, Vec<u32>)> = Vec::new();
    let mut events: BTreeMap<Key, BTreeMap<u32, u32>> = BTreeMap::new();
    let mut seen: HashSet<(Vec<u8>, u64, u64, u64)> = HashSet::new();
    for (k, slot) in done.into_iter().enumerate() {
        let result = slot
            .into_inner()
            .unwrap()
            .ok_or_else(|| format!("{what}: a unit was not read"))??;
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
    let walks = Walks::open(walks)?;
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

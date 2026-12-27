// A finished walk file read back (docs/walks-format.md): its directory, header and
// tables, a unit's rows, and a tile's reference and routes, for the subcommands
// that write another file from one alone.

use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::thread;

use flate2::read::MultiGzDecoder;

use crate::gfa::fnv1a64;

// What the walk file's directory and header give
pub struct WalkFile {
    pub path: String,
    // FNV-1a 64 of the directory's bytes, as 16 hex digits
    pub hash: String,
    // the walk file's sequences in file order, each with its table
    pub sequences: Vec<(String, u64, u64)>,
    // each #haplotype line's name, by its number from 0
    pub haplotypes: HashMap<Vec<u8>, u32>,
    // each sequence's #hole lines
    pub holes: HashMap<String, Vec<(u64, u64)>>,
    pub reference: String,
    // how many runs of N its lines end at, and how many lines it left out, where stated
    pub runs_of_n: Option<u64>,
    pub left_out: Option<u64>,
}

pub fn read_unit(file: &mut File, path: &str, offset: u64, length: u64) -> Result<Vec<u8>, String> {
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

pub fn number(field: &[u8], what: &str) -> Result<u64, String> {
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

pub fn tags<'a>(line: &'a str, name: &str) -> Option<&'a str> {
    line.split('\t').skip(1).find_map(|t| t.strip_prefix(name))
}

// Refuses a `#walks` line that does not state format:i:8 and revisited:i:0
fn stated(path: &str, place: &str, line: &str, why: &str) -> Result<(), String> {
    if !line.starts_with("#walks\t") || tags(line, "format:i:") != Some("8") {
        return Err(format!(
            "{path}: not a walk file of format 8: its {place} does not state format:i:8"
        ));
    }
    if tags(line, "revisited:i:") != Some("0") {
        return Err(format!(
            "{path}: its {place} does not state revisited:i:0. {why}"
        ));
    }
    Ok(())
}

impl WalkFile {
    // `why` ends the refusal of a file whose reference passes a node twice
    pub fn open(path: &str, why: &str) -> Result<WalkFile, String> {
        let index = format!("{path}.idx");
        let directory = fs::read(&index).map_err(|e| format!("{index}: {e}"))?;
        let hash = format!("{:016x}", fnv1a64(&directory));
        let text = String::from_utf8(directory).map_err(|_| format!("{index}: not text"))?;
        let mut lines = text.lines();
        stated(
            path,
            "directory's first line",
            lines.next().unwrap_or_default(),
            why,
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
        stated(
            path,
            "header",
            header.lines().next().unwrap_or_default(),
            why,
        )?;
        let first = header.lines().next().unwrap_or_default();
        let stated = |tag| {
            tags(first, tag)
                .map(|n| number(n.as_bytes(), path))
                .transpose()
        };
        let (runs_of_n, left_out) = (stated("nRuns:i:")?, stated("leftout:i:")?);
        let mut reference = String::new();
        let mut haplotypes = HashMap::new();
        let mut holes: HashMap<String, Vec<(u64, u64)>> = HashMap::new();
        for line in header.lines() {
            let fields: Vec<&str> = line.split('\t').collect();
            match fields[..] {
                ["#reference", name, ..] => reference = name.to_string(),
                ["#haplotype", name, ..] => {
                    let next = haplotypes.len() as u32;
                    haplotypes.insert(name.as_bytes().to_vec(), next);
                }
                ["#hole", name, start, end, ..] => {
                    holes.entry(name.to_string()).or_default().push((
                        number(start.as_bytes(), path)?,
                        number(end.as_bytes(), path)?,
                    ));
                }
                ["#reference" | "#haplotype" | "#hole", ..] => {
                    return Err(format!("{path}: its header line {line:?} is cut short"));
                }
                _ => {}
            }
        }
        Ok(WalkFile {
            path: path.to_string(),
            hash,
            sequences,
            haplotypes,
            holes,
            reference,
            runs_of_n,
            left_out,
        })
    }

    // The number of the #haplotype line a path is listed under: its name up
    // to the second `#`, with one `#` up to that, with none the whole name
    pub fn haplotype(&self, seq: &str, path: &[u8]) -> Result<u32, String> {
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

    // Checks a unit's #unit line against its table entry and returns its rows
    pub fn unit(&self, file: &mut File, sequence: &str, entry: &Entry) -> Result<Vec<u8>, String> {
        let mut text = read_unit(file, &self.path, entry.offset, entry.length)?;
        let line = format!(
            "#unit\t{}\t{}\t{}\t{}\t{}\n",
            sequence, entry.start, entry.end, entry.kind, entry.name
        );
        if !text.starts_with(line.as_bytes()) || !text.ends_with(b"\n") {
            return Err(format!(
                "{}: the unit at {} does not start {:?} or does not end in a newline",
                self.path,
                entry.offset,
                line.trim_end()
            ));
        }
        text.drain(..line.len()).for_each(drop);
        Ok(text)
    }
}

// A unit the table lists: its extent, name and bytes
pub struct Entry {
    pub start: u64,
    pub end: u64,
    pub kind: String,
    pub name: String,
    pub offset: u64,
    pub length: u64,
}

// A sequence's table: its length and units, in file order
pub struct Table {
    pub length: u64,
    pub entries: Vec<Entry>,
}

impl Table {
    pub fn read(walks: &WalkFile, name: &str, table: &[u8]) -> Result<Table, String> {
        let what = format!("{}: {name}'s table", walks.path);
        let mut lines = table.split(|&b| b == b'\n').filter(|l| !l.is_empty());
        let head = cols(lines.next().unwrap_or_default());
        if head.len() != 6
            || head[0] != b"#unit"
            || head[1] != name.as_bytes()
            || head[4] != b"table"
        {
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
        Ok(Table { length, entries })
    }

    pub fn of_kind(&self, kind: &str) -> Vec<&Entry> {
        self.entries.iter().filter(|e| e.kind == kind).collect()
    }

    // The detail units of each tile, by the tile's name
    pub fn details(&self) -> HashMap<&str, Vec<&Entry>> {
        let mut details: HashMap<&str, Vec<&Entry>> = HashMap::new();
        for e in self.of_kind("detail") {
            let tile = e.name.split(':').next().unwrap_or_default();
            details.entry(tile).or_default().push(e);
        }
        details
    }
}

pub fn cols(line: &[u8]) -> Vec<&[u8]> {
    line.split(|&b| b == b'\t').collect()
}

pub fn strand(field: &[u8], what: &str) -> Result<u8, String> {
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
pub fn tokens(field: &[u8], what: &str) -> Result<Vec<i64>, String> {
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
pub fn handles(field: &[u8], previous: &mut i64, what: &str) -> Result<Vec<u64>, String> {
    Ok(tokens(field, what)?
        .into_iter()
        .map(|t| {
            *previous += t.div_euclid(2);
            (2 * *previous + t.rem_euclid(2)) as u64
        })
        .collect())
}

// A step on the reference of a tile: which of its positions, and whether the walk
// takes that node the way the reference does
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Place {
    pub at: usize,
    pub along: bool,
}

// A route off the reference: the steps it leaves and rejoins by, where it has
// them, and the bp between
pub struct Route {
    pub entry: Option<Place>,
    pub exit: Option<Place>,
    pub own: u64,
    // the bp of each step that is
    pub steps: Vec<u64>,
}

// R, a tile's stretch of the reference: each position's handle, length and offset
pub struct Reference {
    pub positions: Vec<(u64, u64, u64)>,
    place: HashMap<u64, usize>,
}

impl Reference {
    pub fn read(rows: &[u8], what: &str) -> Result<Reference, String> {
        let mut refs: Vec<(u64, &[u8], &[u8])> = Vec::new();
        for line in rows.split(|&b| b == b'\n') {
            let c = cols(line);
            if c.len() > 10 && c[3] == b"ref" {
                refs.push((number(c[6], what)?, c[9], c[10]));
            }
        }
        refs.sort_by_key(|r| r.0);
        let mut r: Vec<(u64, u64, u64)> = Vec::new();
        let mut place: HashMap<u64, usize> = HashMap::new();
        for (offset, steps, lengths) in refs {
            let mut at = offset;
            let steps = handles(steps, &mut 0, what)?;
            let lengths = tokens(lengths, what)?;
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
        Ok(Reference {
            positions: r,
            place,
        })
    }

    pub fn place(&self, handle: u64, what: &str) -> Result<Place, String> {
        self.place
            .get(&(handle >> 1))
            .map(|&at| Place {
                at,
                along: self.positions[at].0 == handle,
            })
            .ok_or_else(|| format!("{what}: a route's end {handle} is not on R"))
    }

    // The boundary a walk leaves the reference at past a step on `place`
    pub fn after(&self, place: Place) -> u64 {
        let (_, length, start) = self.positions[place.at];
        if place.along { start + length } else { start }
    }

    // The boundary it comes on to the reference at before one
    pub fn before(&self, place: Place) -> u64 {
        let (_, length, start) = self.positions[place.at];
        if place.along { start } else { start + length }
    }

    // The routes a tile's or detail unit's rows list, in order
    pub fn routes(&self, rows: &[u8], what: &str) -> Result<Vec<Route>, String> {
        let mut lengths: HashMap<u64, u64> = HashMap::new();
        let mut routes = Vec::new();
        let mut previous = 0i64;
        for line in rows.split(|&b| b == b'\n') {
            let c = cols(line);
            if c.len() > 5 && c[3] == b"nodes" {
                let mut id = 0i64;
                for (d, l) in tokens(c[4], what)?.into_iter().zip(tokens(c[5], what)?) {
                    id += d;
                    lengths.insert(id as u64, l as u64);
                }
            } else if c.len() > 6 && c[3] == b"route" {
                let entry = handles(c[4], &mut previous, what)?;
                let interior = handles(c[5], &mut previous, what)?;
                let exit = handles(c[6], &mut previous, what)?;
                let end = |steps: &[u64]| steps.first().map(|&h| self.place(h, what)).transpose();
                let steps = interior
                    .iter()
                    .map(|h| {
                        lengths
                            .get(&(h >> 1))
                            .copied()
                            .ok_or_else(|| format!("{what}: node {} has no length", h >> 1))
                    })
                    .collect::<Result<Vec<u64>, String>>()?;
                routes.push(Route {
                    entry: end(&entry)?,
                    exit: end(&exit)?,
                    own: steps.iter().sum(),
                    steps,
                });
            }
        }
        Ok(routes)
    }
}

// Runs `task` on each number under `tasks` over the threads, each with a handle of
// its own on the file; the results in order
pub fn in_order<T: Send>(
    path: &str,
    tasks: usize,
    threads: usize,
    task: impl Fn(&mut File, usize) -> Result<T, String> + Sync,
) -> Result<Vec<T>, String> {
    let next = AtomicUsize::new(0);
    let done: Vec<Mutex<Option<Result<T, String>>>> =
        (0..tasks).map(|_| Mutex::new(None)).collect();
    thread::scope(|scope| {
        for _ in 0..threads.min(tasks).max(1) {
            scope.spawn(|| {
                let mut file = File::open(path).map_err(|e| format!("{path}: {e}"));
                loop {
                    let k = next.fetch_add(1, Ordering::Relaxed);
                    if k >= tasks {
                        break;
                    }
                    let result = match &mut file {
                        Ok(file) => task(file, k),
                        Err(e) => Err(e.clone()),
                    };
                    *done[k].lock().unwrap() = Some(result);
                }
            });
        }
    });
    done.into_iter()
        .map(|slot| {
            slot.into_inner()
                .unwrap()
                .unwrap_or_else(|| Err(format!("{path}: a unit was not read")))
        })
        .collect()
}

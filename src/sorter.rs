// An external sort for rows keyed by an integer, with the row's text as the
// tiebreak. Rows collect in memory until a budget fills, then a background
// thread sorts them and writes a compressed run file; `merge` streams the runs
// back in order, all at once or a row at a time.

use std::cmp::{Ordering, Reverse};
use std::collections::BinaryHeap;
use std::fs::{self, File};
use std::io::{self, BufReader, BufWriter, Read, Write};
use std::mem;
use std::path::{Path, PathBuf};
use std::thread::{self, JoinHandle};

use flate2::Compression;
use flate2::read::ZlibDecoder;
use flate2::write::ZlibEncoder;

#[derive(Default)]
struct Batch {
    text: Vec<u8>,
    // (key, offset into text, length)
    rows: Vec<(u32, u32, u32)>,
}

pub struct Sorter {
    dir: PathBuf,
    name: &'static str,
    budget: usize,
    batch: Batch,
    runs: Vec<(PathBuf, u64)>,
    spilling: Option<JoinHandle<Result<(), String>>>,
}

fn io_error(path: &Path) -> impl Fn(io::Error) -> String + '_ {
    move |e| format!("{}: {e}", path.display())
}

fn write_run(path: &Path, batch: Batch) -> Result<(), String> {
    let Batch { text, mut rows } = batch;
    let row_text = |&(_, offset, length): &(u32, u32, u32)| {
        &text[offset as usize..offset as usize + length as usize]
    };
    rows.sort_unstable_by(|a, b| a.0.cmp(&b.0).then_with(|| row_text(a).cmp(row_text(b))));
    let fail = io_error(path);
    let file = File::create(path).map_err(&fail)?;
    let mut out = BufWriter::with_capacity(1 << 20, ZlibEncoder::new(file, Compression::fast()));
    for row in &rows {
        out.write_all(&row.0.to_le_bytes()).map_err(&fail)?;
        out.write_all(&row.2.to_le_bytes()).map_err(&fail)?;
        out.write_all(row_text(row)).map_err(&fail)?;
    }
    out.into_inner()
        .map_err(|e| fail(e.into_error()))?
        .finish()
        .map(drop)
        .map_err(&fail)
}

fn damaged(e: io::Error) -> io::Error {
    io::Error::other(format!("writer integrity: the sort run is damaged: {e}"))
}

struct Run {
    reader: BufReader<ZlibDecoder<BufReader<File>>>,
    read: u64,
    written: u64,
}

impl Run {
    // Reads the next row into `text`; false at the end of the run.
    fn next(&mut self, key: &mut u32, text: &mut Vec<u8>) -> io::Result<bool> {
        if self.read == self.written {
            match self.reader.read(&mut [0u8; 1]).map_err(damaged)? {
                0 => Ok(false),
                _ => Err(io::Error::other(format!(
                    "writer integrity: the sort run holds more than the {} rows written to it",
                    self.written
                ))),
            }
        } else {
            let short = |e: io::Error| match e.kind() {
                io::ErrorKind::UnexpectedEof => io::Error::other(format!(
                    "writer integrity: the sort run ends inside row {} of the {} written to it",
                    self.read + 1,
                    self.written
                )),
                _ => damaged(e),
            };
            let mut word = [0u8; 4];
            self.reader.read_exact(&mut word).map_err(short)?;
            let next = u32::from_le_bytes(word);
            if next < *key {
                Err(io::Error::other(format!(
                    "writer integrity: the sort run reads key {next} after key {}",
                    *key
                )))
            } else {
                *key = next;
                self.reader.read_exact(&mut word).map_err(short)?;
                text.resize(u32::from_le_bytes(word) as usize, 0);
                self.reader.read_exact(text).map_err(short)?;
                self.read += 1;
                Ok(true)
            }
        }
    }
}

struct Head {
    key: u32,
    text: Vec<u8>,
    run: usize,
}

impl PartialEq for Head {
    fn eq(&self, other: &Self) -> bool {
        self.cmp(other) == Ordering::Equal
    }
}

impl Eq for Head {}

impl PartialOrd for Head {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

impl Ord for Head {
    fn cmp(&self, other: &Self) -> Ordering {
        (self.key, &self.text, self.run).cmp(&(other.key, &other.text, other.run))
    }
}

impl Sorter {
    // Run files go in `dir` as `name.0`, `name.1`, ...
    pub fn new(dir: &Path, name: &'static str, budget: usize) -> Sorter {
        Sorter {
            dir: dir.to_path_buf(),
            name,
            budget: budget.min(u32::MAX as usize),
            batch: Batch::default(),
            runs: Vec::new(),
            spilling: None,
        }
    }

    // `fill` appends the row's text.
    pub fn push(&mut self, key: u32, fill: impl FnOnce(&mut Vec<u8>)) -> Result<(), String> {
        let offset = self.batch.text.len();
        fill(&mut self.batch.text);
        let length = self.batch.text.len() - offset;
        self.batch.rows.push((key, offset as u32, length as u32));
        if self.batch.text.len() + 12 * self.batch.rows.len() >= self.budget {
            self.spill()?;
        }
        Ok(())
    }

    fn wait(&mut self) -> Result<(), String> {
        match self.spilling.take() {
            Some(handle) => handle
                .join()
                .map_err(|_| format!("sorting {} rows panicked", self.name))?,
            None => Ok(()),
        }
    }

    fn spill(&mut self) -> Result<(), String> {
        self.wait()?;
        if self.batch.rows.is_empty() {
            return Ok(());
        }
        let batch = mem::take(&mut self.batch);
        let path = self.dir.join(format!("{}.{}", self.name, self.runs.len()));
        self.runs.push((path.clone(), batch.rows.len() as u64));
        self.spilling = Some(thread::spawn(move || write_run(&path, batch)));
        Ok(())
    }

    // Streams every row in (key, text) order to `emit`, then deletes the runs.
    pub fn merge(
        self,
        mut emit: impl FnMut(u32, &[u8]) -> Result<(), String>,
    ) -> Result<(), String> {
        let mut merged = self.merged()?;
        while let Some((key, text)) = merged.peek() {
            emit(key, text)?;
            merged.advance()?;
        }
        Ok(())
    }

    // The rows in (key, text) order, read one at a time
    pub fn merged(mut self) -> Result<Merged, String> {
        self.spill()?;
        self.wait()?;
        let (paths, written): (Vec<PathBuf>, Vec<u64>) =
            mem::take(&mut self.runs).into_iter().unzip();
        let mut runs = Vec::with_capacity(paths.len());
        let mut heap = BinaryHeap::with_capacity(paths.len());
        for ((index, path), written) in paths.iter().enumerate().zip(written) {
            let file = File::open(path).map_err(io_error(path))?;
            let mut run = Run {
                reader: BufReader::with_capacity(
                    1 << 16,
                    ZlibDecoder::new(BufReader::with_capacity(1 << 16, file)),
                ),
                read: 0,
                written,
            };
            let mut head = Head {
                key: 0,
                text: Vec::new(),
                run: index,
            };
            if run
                .next(&mut head.key, &mut head.text)
                .map_err(io_error(path))?
            {
                heap.push(Reverse(head));
            }
            runs.push(run);
        }
        Ok(Merged { paths, runs, heap })
    }
}

pub struct Merged {
    paths: Vec<PathBuf>,
    runs: Vec<Run>,
    heap: BinaryHeap<Reverse<Head>>,
}

impl Merged {
    // The next row, None after the last
    pub fn peek(&self) -> Option<(u32, &[u8])> {
        self.heap
            .peek()
            .map(|Reverse(head)| (head.key, head.text.as_slice()))
    }

    pub fn advance(&mut self) -> Result<(), String> {
        if let Some(Reverse(mut head)) = self.heap.pop() {
            let path = &self.paths[head.run];
            if self.runs[head.run]
                .next(&mut head.key, &mut head.text)
                .map_err(io_error(path))?
            {
                self.heap.push(Reverse(head));
            }
        }
        Ok(())
    }
}

impl Drop for Merged {
    fn drop(&mut self) {
        for path in &self.paths {
            let _ = fs::remove_file(path);
        }
    }
}

impl Drop for Sorter {
    fn drop(&mut self) {
        let _ = self.wait();
        for (path, _) in &self.runs {
            let _ = fs::remove_file(path);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::Sorter;
    use std::fs;
    use std::io::Write;
    use std::path::PathBuf;

    use flate2::Compression;
    use flate2::write::ZlibEncoder;

    struct Scratch(PathBuf);

    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn spilled(name: &str) -> (Scratch, Sorter) {
        let dir = std::env::temp_dir().join(format!("gtt-sorter-{name}-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let mut sorter = Sorter::new(&dir, "rows", 64);
        for key in [5u32, 1, 9, 3, 7, 2, 8, 4, 6, 0] {
            sorter
                .push(key, |out| {
                    out.extend_from_slice(format!("row {key} ").repeat(4).as_bytes())
                })
                .unwrap();
        }
        sorter.spill().unwrap();
        sorter.wait().unwrap();
        (Scratch(dir), sorter)
    }

    fn merge(sorter: Sorter) -> Result<Vec<u32>, String> {
        let mut keys = Vec::new();
        sorter.merge(|key, _| {
            keys.push(key);
            Ok(())
        })?;
        Ok(keys)
    }

    fn change_first_run(sorter: &Sorter, change: impl FnOnce(&mut Vec<u8>)) {
        let path = &sorter.runs[0].0;
        let mut bytes = fs::read(path).unwrap();
        change(&mut bytes);
        fs::write(path, bytes).unwrap();
    }

    #[test]
    fn rows_come_back_in_key_order() {
        let (_dir, sorter) = spilled("order");
        assert_eq!(merge(sorter).unwrap(), (0..10).collect::<Vec<_>>());
    }

    #[test]
    fn a_changed_byte_in_a_run_stops_the_merge() {
        let (_dir, sorter) = spilled("byte");
        change_first_run(&sorter, |bytes| {
            let middle = bytes.len() / 2;
            bytes[middle] ^= 0x10;
        });
        let error = merge(sorter).unwrap_err();
        assert!(error.contains("writer integrity"), "{error}");
    }

    #[test]
    fn a_run_cut_in_half_stops_the_merge() {
        let (_dir, sorter) = spilled("half");
        change_first_run(&sorter, |bytes| bytes.truncate(bytes.len() / 2));
        let error = merge(sorter).unwrap_err();
        assert!(error.contains("writer integrity"), "{error}");
    }

    #[test]
    fn a_run_without_its_checksum_stops_the_merge() {
        let (_dir, sorter) = spilled("trailer");
        change_first_run(&sorter, |bytes| bytes.truncate(bytes.len() - 4));
        let error = merge(sorter).unwrap_err();
        assert!(error.contains("writer integrity"), "{error}");
    }

    #[test]
    fn a_run_with_fewer_rows_stops_the_merge() {
        let (_dir, sorter) = spilled("fewer");
        change_first_run(&sorter, |bytes| {
            let mut encoder = ZlibEncoder::new(Vec::new(), Compression::fast());
            encoder.write_all(&1u32.to_le_bytes()).unwrap();
            encoder.write_all(&0u32.to_le_bytes()).unwrap();
            *bytes = encoder.finish().unwrap();
        });
        let error = merge(sorter).unwrap_err();
        assert!(error.contains("ends inside row 2 of the 2"), "{error}");
    }

    #[test]
    fn a_run_out_of_key_order_stops_the_merge() {
        let (_dir, sorter) = spilled("unsorted");
        change_first_run(&sorter, |bytes| {
            let mut encoder = ZlibEncoder::new(Vec::new(), Compression::fast());
            for key in [5u32, 1] {
                encoder.write_all(&key.to_le_bytes()).unwrap();
                encoder.write_all(&0u32.to_le_bytes()).unwrap();
            }
            *bytes = encoder.finish().unwrap();
        });
        let error = merge(sorter).unwrap_err();
        assert!(error.contains("reads key 1 after key 5"), "{error}");
    }
}

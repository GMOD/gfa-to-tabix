// Which of a walk's changes an events file's `lines` unit keeps (docs/events-format.md,
// ADR 0027): those that a fold at `floor` bp or more can draw, or needs to tell which way
// the walk goes. A run is as much of a walk as reads one way, each stretch further on
// than the last. Changes of a run with under APART bp read between them are a group, kept
// or folded away whole. One is folded away where it is small, lies near no end of a run,
// and lies inside no other run of its strand.

// The bp of reference under which graph-fold joins two changes into one, its
// APART_BP (broken-changes.ts). Another value there needs another file
pub const APART: i64 = 50;

// A stretch of the reference a walk reads: its nodes from..to, and the walk's own
// bp before it, 0 on a walk's first, whose own bp are the walk's `lead`
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Stretch {
    pub from: u32,
    pub to: u32,
    pub reverse: bool,
    pub own: i64,
}

#[derive(Clone, PartialEq, Eq, Debug, Default)]
pub struct Walk {
    pub lead: i64,
    pub stretches: Vec<Stretch>,
    pub tail: i64,
}

// The reference a change from stretch `a` to `b` of one run skips, as nodes from..to
pub fn skipped(a: &Stretch, b: &Stretch) -> (u32, u32) {
    if a.reverse {
        (b.to, a.from)
    } else {
        (a.to, b.from)
    }
}

// Whether `b` reads on the way `a` does, from where it ends or further on
fn follows(a: &Stretch, b: &Stretch) -> bool {
    a.reverse == b.reverse
        && if a.reverse {
            b.to <= a.from
        } else {
            b.from >= a.to
        }
}

// Where a walk's runs start and end, as bp of the reference
struct Runs {
    // each start and end
    marks: Vec<i64>,
    // the starts of the runs of each strand, and the ends
    starts: [Vec<i64>; 2],
    ends: [Vec<i64>; 2],
}

impl Runs {
    fn near(&self, left: i64, right: i64) -> bool {
        let k = self.marks.partition_point(|&m| m <= left - APART);
        self.marks.get(k).is_some_and(|&m| m < right + APART)
    }

    // Whether a run of the strand besides the one it is in lies over some of left..right, or
    // has it inside where it is a point. What starts before `right` and does not end by `left`
    // does, and the run itself is one of those. A fold can trim a repeat at any place in it,
    // and counts the bp on either side
    fn shared(&self, reverse: bool, left: i64, right: i64) -> bool {
        let strand = usize::from(reverse);
        self.starts[strand].partition_point(|&start| start < right)
            - self.ends[strand].partition_point(|&end| end <= left)
            > 1
    }
}

// For each stretch of a walk whether the change before it is kept, true for the first.
// `offsets` are the bp before each reference node and after the last
pub fn kept(stretches: &[Stretch], offsets: &[i64], floor: i64) -> Vec<bool> {
    let bp = |node: u32| offsets[node as usize];
    let mut runs = Vec::new();
    let mut from = 0;
    for k in 1..=stretches.len() {
        if k == stretches.len() || !follows(&stretches[k - 1], &stretches[k]) {
            runs.push(from..k);
            from = k;
        }
    }
    let mut at = Runs {
        marks: Vec::with_capacity(2 * runs.len()),
        starts: [Vec::new(), Vec::new()],
        ends: [Vec::new(), Vec::new()],
    };
    for run in &runs {
        let (first, last) = (&stretches[run.start], &stretches[run.end - 1]);
        let (start, end) = if first.reverse {
            (bp(last.from), bp(first.to))
        } else {
            (bp(first.from), bp(last.to))
        };
        at.marks.extend([start, end]);
        at.starts[usize::from(first.reverse)].push(start);
        at.ends[usize::from(first.reverse)].push(end);
    }
    at.marks.sort_unstable();
    for held in at.starts.iter_mut().chain(&mut at.ends) {
        held.sort_unstable();
    }
    let mut kept = vec![true; stretches.len()];
    for run in runs {
        let mut first = run.start + 1;
        while first < run.end {
            let (mut own, mut skips) = (0, 0);
            let (mut left, mut right) = (i64::MAX, i64::MIN);
            let mut next = first;
            loop {
                let (from, to) = skipped(&stretches[next - 1], &stretches[next]);
                own += stretches[next].own;
                skips += bp(to) - bp(from);
                (left, right) = (left.min(bp(from)), right.max(bp(to)));
                next += 1;
                if next == run.end
                    || bp(stretches[next - 1].to) - bp(stretches[next - 1].from) >= APART
                {
                    break;
                }
            }
            let keep = own >= floor
                || skips >= floor
                || at.near(left, right)
                || at.shared(stretches[first].reverse, left, right);
            kept[first..next].fill(keep);
            first = next;
        }
    }
    kept
}

#[cfg(test)]
mod tests {
    use super::{Stretch, kept};

    // Which changes are kept of a walk's stretches, `from>to` or `to<from` in bp with the
    // walk's own bp between two as `+n`
    fn changes(text: &str) -> String {
        let mut own = 0;
        let mut stretches = Vec::new();
        for word in text.split(' ') {
            if let Some(bp) = word.strip_prefix('+') {
                own = bp.parse().unwrap();
                continue;
            }
            let (a, b) = word.split_once(['<', '>']).unwrap();
            let (a, b): (u32, u32) = (a.parse().unwrap(), b.parse().unwrap());
            stretches.push(Stretch {
                from: a.min(b),
                to: a.max(b),
                reverse: word.contains('<'),
                own,
            });
            own = 0;
        }
        // a node a bp
        let offsets: Vec<i64> = (0..100_000).collect();
        kept(&stretches, &offsets, 1000)[1..]
            .iter()
            .map(|&k| if k { 'k' } else { '.' })
            .collect()
    }

    #[test]
    fn a_change_of_the_floor_or_more_is_kept() {
        assert_eq!(changes("0>5000 5999>9000 +999 9000>20000"), "..");
        assert_eq!(changes("0>5000 6000>9000 +1000 9000>20000"), "kk");
        // 600 added and 600 skipped are neither 1,000 added nor skipped
        assert_eq!(changes("0>5000 +600 5600>20000"), ".");
    }

    #[test]
    fn changes_under_50_bp_apart_are_kept_or_folded_together() {
        assert_eq!(changes("0>5000 5500>5549 6049>20000"), "kk");
        assert_eq!(changes("0>5000 5500>5550 6050>20000"), "..");
        assert_eq!(changes("0>5000 5001>5030 6030>6060 6061>20000"), "kkk");
        assert_eq!(changes("20000<6061 6060<6030 5030<5001 5000<0"), "kkk");
        // one adds and one skips, and neither comes to the floor
        assert_eq!(changes("0>5000 +600 5000>5010 5610>20000"), "..");
    }

    #[test]
    fn a_change_under_50_bp_from_an_end_of_a_run_is_kept() {
        assert_eq!(changes("0>49 50>19950 19951>20001"), "k.");
        assert_eq!(changes("0>50 51>19950 19951>20001"), "..");
        assert_eq!(changes("0>50 51>19950 19952>20001"), ".k");
        // the end of another run, whichever its strand
        assert_eq!(changes("0>9000 9001>20000 9500<9050"), "kk");
        assert_eq!(changes("0>9000 9001>20000 9500<9051"), ".k");
    }

    #[test]
    fn a_change_inside_another_run_of_its_strand_is_kept() {
        assert_eq!(changes("0>9000 9100>20000 5000>15000"), "kk");
        assert_eq!(changes("0>9000 9100>20000 15000<5000"), ".k");
        // a point, inside the other run and not
        assert_eq!(changes("0>9000 +5 9000>20000 5000>15000"), "kk");
        assert_eq!(changes("0>9000 +5 9000>20000 15000<5000"), ".k");
        assert_eq!(changes("0>9000 +5 9000>20000 9050>15000"), ".k");
        assert_eq!(changes("0>9000 +5 9000>20000 5000>8950"), ".k");
    }

    #[test]
    fn a_turn_and_a_jump_back_are_kept() {
        assert_eq!(changes("0>9000 9000<8999 9000>20000"), "kk");
        assert_eq!(changes("0>9000 8999>20000"), "k");
    }

    // A change on each of many runs, which took a look at every run for each: seconds here
    #[test]
    fn many_turns_take_no_longer_each() {
        let mut offsets = vec![0];
        let mut stretches = Vec::new();
        for k in 0..200_000 {
            for length in [200, 10, 200, 30] {
                offsets.push(offsets.last().unwrap() + length);
            }
            let at = 4 * k;
            for (from, reverse) in [(at, false), (at + 2, false), (at + 3, true)] {
                stretches.push(Stretch {
                    from,
                    to: from + 1,
                    reverse,
                    own: 0,
                });
            }
        }
        let started = std::time::Instant::now();
        assert_eq!(kept(&stretches, &offsets, 1000).len(), 600_000);
        assert!(started.elapsed().as_secs() < 20);
    }
}

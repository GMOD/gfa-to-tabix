// Which of a walk's changes an events file's `lines` unit keeps (docs/events-format.md,
// ADR 0027): those that a fold at `floor` bp or more can draw, or needs to tell which way
// the walk goes. A walk here is every row of a contig that a reader can join into one, as
// a fold is of what it joins. A run is as much of a row as reads one way, each stretch
// further on than the last. Changes of a run with under APART bp read between them are a group, kept
// or folded away whole. One is folded away where it is small, lies near no end of a run and
// inside no other run of its strand, and is not the one beside a place where a fold can cut
// its run.

use std::collections::BTreeSet;
use std::ops::Bound::{Excluded, Included};
use std::ops::Range;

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

// As much of a row as reads one way: its place among the walk's stretches, and its two
// ends as bp of the reference
struct Run {
    of: Range<usize>,
    reverse: bool,
    start: i64,
    end: i64,
}

impl Run {
    // where the walk comes on to it, and where it goes off it
    fn begins(&self) -> i64 {
        if self.reverse { self.end } else { self.start }
    }

    fn stops(&self) -> i64 {
        if self.reverse { self.start } else { self.end }
    }
}

fn runs_of(stretches: &[Stretch], rows: &[usize], offsets: &[i64]) -> Vec<Run> {
    let bp = |node: u32| offsets[node as usize];
    let mut runs = Vec::new();
    let mut from = 0;
    for k in 1..=stretches.len() {
        if k == stretches.len()
            || rows.binary_search(&k).is_ok()
            || !follows(&stretches[k - 1], &stretches[k])
        {
            let (first, last) = (&stretches[from], &stretches[k - 1]);
            runs.push(Run {
                of: from..k,
                reverse: first.reverse,
                start: bp(first.from.min(last.from)),
                end: bp(first.to.max(last.to)),
            });
            from = k;
        }
    }
    runs
}

// Changes of a run in a row, as the stretches each comes before, the reference they reach
// over, and whether they are kept
struct Group {
    of: Range<usize>,
    left: i64,
    right: i64,
    kept: bool,
}

// A run's groups in the walk's order, each kept where it adds or skips `floor` or more
fn groups_of(run: &Run, stretches: &[Stretch], offsets: &[i64], floor: i64) -> Vec<Group> {
    let bp = |node: u32| offsets[node as usize];
    let mut groups = Vec::new();
    let mut first = run.of.start + 1;
    while first < run.of.end {
        let (mut own, mut skips) = (0, 0);
        let (mut left, mut right) = (i64::MAX, i64::MIN);
        let mut next = first;
        loop {
            let (from, to) = skipped(&stretches[next - 1], &stretches[next]);
            own += stretches[next].own;
            skips += bp(to) - bp(from);
            (left, right) = (left.min(bp(from)), right.max(bp(to)));
            next += 1;
            if next == run.of.end
                || bp(stretches[next - 1].to) - bp(stretches[next - 1].from) >= APART
            {
                break;
            }
        }
        groups.push(Group {
            of: first..next,
            left,
            right,
            kept: own >= floor || skips >= floor,
        });
        first = next;
    }
    groups
}

// Keeps, of a run's groups, the last one before each of `places` inside it, or with `after`
// the first one after it, in the walk's order
fn keep_beside(run: &Run, groups: &mut [Group], places: &BTreeSet<i64>, after: bool) {
    // the way the run goes, so that a place further on is a greater one
    let sign = if run.reverse { -1 } else { 1 };
    let within = |from: i64, to: i64| match sign {
        1 => places.range(from..to).next().is_some(),
        _ => places
            .range((Excluded(-to), Included(-from)))
            .next()
            .is_some(),
    };
    // where the walk enters each group and leaves it
    let enters = |g: &Group| if run.reverse { -g.right } else { g.left };
    let leaves = |g: &Group| if run.reverse { -g.left } else { g.right };
    for k in 0..groups.len() {
        let beside = if after {
            let from = if k == 0 {
                sign * run.begins() + 1
            } else {
                leaves(&groups[k - 1])
            };
            within(from, leaves(&groups[k]).max(from + 1))
        } else {
            let to = match groups.get(k + 1) {
                Some(next) => enters(next),
                None => sign * run.stops() - 1,
            };
            within(enters(&groups[k]) + 1, to + 1)
        };
        groups[k].kept |= beside;
    }
}

// For each stretch of a walk whether the change before it is kept, true for the first of a
// row. The walk is one row's stretches after another's, each row from its place in `rows`.
// Whether a reader joins two rows depends on the bp it folds at, so each row's ends count as
// ends of runs. That keeps what a fold of any number of them joined needs. `offsets` are the bp before each reference node and after the last
pub fn kept(stretches: &[Stretch], rows: &[usize], offsets: &[i64], floor: i64) -> Vec<bool> {
    let runs = runs_of(stretches, rows, offsets);
    let sorted = |of: &dyn Fn(&Run) -> bool, at: fn(&Run) -> i64| {
        let mut held: Vec<i64> = runs.iter().filter(|run| of(run)).map(at).collect();
        held.sort_unstable();
        held
    };
    let mut marks = sorted(&|_| true, |run| run.start);
    marks.extend(runs.iter().map(|run| run.end));
    marks.sort_unstable();
    // whether a run starts or ends less than APART bp from left..right
    let near = |left: i64, right: i64| {
        let k = marks.partition_point(|&m| m <= left - APART);
        marks.get(k).is_some_and(|&m| m < right + APART)
    };
    let ends = [false, true].map(|reverse| {
        let own = move |run: &Run| run.reverse == reverse;
        [sorted(&own, |run| run.start), sorted(&own, |run| run.end)]
    });
    // Whether a run of the strand besides the one it is in lies over some of left..right, or
    // has it inside where it is a point. What starts before `right` and does not end by `left`
    // does, and the run itself is one of those. A fold compares what two such runs read
    let shared = |reverse: bool, left: i64, right: i64| {
        let [starts, ends] = &ends[usize::from(reverse)];
        starts.partition_point(|&start| start < right) - ends.partition_point(|&end| end <= left)
            > 1
    };
    let mut groups: Vec<Vec<Group>> = Vec::with_capacity(runs.len());
    // Where a walk jumps back on one strand, a fold passes the reference between the place it
    // jumps to and the place it jumped from once. It cuts off that part of the later run, or
    // of the earlier one where it reads the walk from its end. The runs need not be side by
    // side, since it drops short ones between. A stretch that is cut has to have nothing folded
    // away in the part that goes, as its sums are of the whole
    let mut stops = [BTreeSet::new(), BTreeSet::new()];
    for run in &runs {
        let stops = &mut stops[usize::from(run.reverse)];
        let mut own = groups_of(run, stretches, offsets, floor);
        for group in &mut own {
            group.kept |=
                near(group.left, group.right) || shared(run.reverse, group.left, group.right);
        }
        keep_beside(run, &mut own, stops, false);
        stops.insert(run.stops());
        groups.push(own);
    }
    let mut begins = [BTreeSet::new(), BTreeSet::new()];
    let mut kept = vec![true; stretches.len()];
    for (run, own) in runs.iter().zip(&mut groups).rev() {
        let begins = &mut begins[usize::from(run.reverse)];
        keep_beside(run, own, begins, true);
        begins.insert(run.begins());
        for group in own {
            kept[group.of.clone()].fill(group.kept);
        }
    }
    kept
}

#[cfg(test)]
mod tests {
    use super::{Stretch, kept};

    // Which changes are kept of a walk's stretches, `from>to` or `to<from` in bp with the
    // walk's own bp between two as `+n`, and `|` between two rows
    fn changes(text: &str) -> String {
        let mut own = 0;
        let mut stretches = Vec::new();
        let mut rows = vec![0];
        for word in text.split(' ') {
            if word == "|" {
                rows.push(stretches.len());
                continue;
            }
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
        let kept = kept(&stretches, &rows, &offsets, 1000);
        (1..stretches.len())
            .map(|k| match (rows.contains(&k), kept[k]) {
                (true, true) => '|',
                (_, true) => 'k',
                _ => '.',
            })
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
        assert_eq!(changes("5000>8950 0>9000 +5 9000>20000"), "k.");
    }

    #[test]
    fn a_group_beside_a_place_where_a_fold_cuts_is_kept() {
        // it jumps back past where it began, and a fold cuts the second run at 14400
        let early = "14000>14400 11000>12000 +900 12000>12600 +900 12600>13200 +900 13200>22000";
        assert_eq!(changes(early), "k..k");
        // the same from its end
        let late = "22000<13200 +900 13200<12600 +900 12600<12000 +900 12000<11000 14400<14000";
        assert_eq!(changes(late), "k..k");
        // the first run is cut where the second begins, and has a group after that
        let long = "0>5000 +9 5000>9000 +9 9000>9900 +9 9900>20000 5100>5400";
        assert_eq!(changes(long), ".k.k");
        // past a run between on the other strand, and past two
        assert_eq!(
            changes("14000>14400 300<200 11000>12000 +9 12000>13200 +9 13200>22000"),
            "kk.k"
        );
        let two =
            "15000>15400 14000>14400 11000>12000 +9 12000>14700 +9 14700>14900 +9 14900>22000";
        assert_eq!(changes(two), "kkk.k");
        // a run of the other strand cuts nothing
        assert_eq!(changes("0>5000 +9 5000>9000 9500<8800 9500<9400"), ".kk");
    }

    #[test]
    fn a_turn_and_a_jump_back_are_kept() {
        assert_eq!(changes("0>9000 9000<8999 9000>20000"), "kk");
        assert_eq!(changes("0>9000 8999>20000"), "k");
    }

    #[test]
    fn a_change_that_another_row_of_the_walk_reads_over_is_kept() {
        assert_eq!(changes("0>9000 9100>20000"), ".");
        assert_eq!(changes("0>9000 9100>20000 | 5000>15000"), "k|");
        assert_eq!(changes("5000>15000 | 0>9000 9100>20000"), "|k");
        assert_eq!(changes("0>9000 9100>20000 | 15000<5000"), ".|");
        // near the end of a row, and of the one after
        assert_eq!(changes("0>9000 9001>20000 | 9040>9050"), "k|");
        assert_eq!(changes("0>9000 9001>9040 | 9040>20000"), "k|");
        // a row that goes on where the last stopped is a run of its own
        assert_eq!(
            changes("0>9000 9001>12000 | 12000>15000 15001>20000"),
            ".|."
        );
        // a fold cuts the second row at 14400, and its last change before that is kept
        assert_eq!(
            changes("14000>14400 | 11000>12000 +900 12000>12600 +900 12600>13200 +900 13200>22000"),
            "|..k"
        );
        assert_eq!(
            changes("0>5000 +9 5000>9000 +9 9000>9900 +9 9900>20000 | 5100>5400"),
            ".k.|"
        );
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
        assert_eq!(kept(&stretches, &[0], &offsets, 1000).len(), 600_000);
        assert!(started.elapsed().as_secs() < 20);
    }
}

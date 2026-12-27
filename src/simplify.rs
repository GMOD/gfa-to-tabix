// The rule a coarse walk file is made by (docs/adr/0026): a walk without its small,
// isolated changes, which folds at BELOW or more to what the walk itself folds to.
// A gap is a place in one run of the walk where it leaves the reference and comes
// back; gaps with under APART bp read between them are a group. A group is taken
// out where it is small, lies near no end of a run, and skips no reference another
// run of its strand reads. What is taken out between two run ends comes to no bp, so
// that every run starts and ends where it did on the walk: a group taken out is
// left a pad, a made-up change of the bp its neighbours are off by.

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

impl Walk {
    pub fn bp(&self, offsets: &[i64]) -> i64 {
        let read = |s: &Stretch| s.own + span(offsets, s.from, s.to);
        self.lead + self.stretches.iter().map(read).sum::<i64>() + self.tail
    }
}

fn span(offsets: &[i64], from: u32, to: u32) -> i64 {
    offsets[to as usize] - offsets[from as usize]
}

// One place a run leaves the reference at `left` and rejoins it at `right`, in
// reference order, after `matched` bp read
struct Gap {
    left: u32,
    right: u32,
    own: i64,
    skipped: i64,
    matched: i64,
}

// Gaps in a row, by their place in the run, and what is done with them
struct Group {
    first: usize,
    last: usize,
    left: u32,
    right: u32,
    net: i64,
    kept: bool,
    // the reference the made-up change skips and the bp it adds
    pad: Option<(u32, u32, i64)>,
}

struct Run {
    reverse: bool,
    start: u32,
    end: u32,
    // its stretches in walk order, as a range of the walk's
    stretches: std::ops::Range<usize>,
    gaps: Vec<Gap>,
}

fn runs_of(walk: &Walk, offsets: &[i64]) -> Vec<Run> {
    let s = &walk.stretches;
    let mut runs = Vec::new();
    let mut from = 0;
    while from < s.len() {
        let mut to = from + 1;
        while to < s.len()
            && s[to].reverse == s[from].reverse
            && if s[from].reverse {
                s[to].to <= s[to - 1].from
            } else {
                s[to].from >= s[to - 1].to
            }
        {
            to += 1;
        }
        let reverse = s[from].reverse;
        // the stretch before each gap along the reference, and the one after
        let gap = |before: &Stretch, after: &Stretch, own: i64| Gap {
            left: before.to,
            right: after.from,
            own,
            skipped: span(offsets, before.to, after.from),
            matched: span(offsets, before.from, before.to),
        };
        let pairs = s[from..to].windows(2);
        let gaps: Vec<Gap> = if reverse {
            pairs.rev().map(|p| gap(&p[1], &p[0], p[1].own)).collect()
        } else {
            pairs.map(|p| gap(&p[0], &p[1], p[1].own)).collect()
        };
        let (low, high) = if reverse {
            (to - 1, from)
        } else {
            (from, to - 1)
        };
        runs.push(Run {
            reverse,
            start: s[low].from,
            end: s[high].to,
            stretches: from..to,
            gaps,
        });
        from = to;
    }
    runs
}

struct Rule<'a> {
    offsets: &'a [i64],
    below: i64,
    runs: &'a [Run],
    // every run's start and end, in order
    marks: Vec<u32>,
    // the starts of the runs of each strand, and the ends, each in order
    starts: [Vec<u32>; 2],
    ends: [Vec<u32>; 2],
}

impl Rule<'_> {
    // Whether a run starts or ends within APART bp of the group
    fn near(&self, group: &Group) -> bool {
        let bp = |node: u32| self.offsets[node as usize];
        let k = self
            .marks
            .partition_point(|&m| bp(m) <= bp(group.left) - APART);
        self.marks
            .get(k)
            .is_some_and(|&m| bp(m) < bp(group.right) + APART)
    }

    // Whether another run of the same strand lies over the reference the group skips
    fn shared(&self, run: usize, group: &Group) -> bool {
        let own = &self.runs[run];
        let strand = usize::from(own.reverse);
        // those that end by its left start before its right, so what starts before its
        // right and does not end by its left lies over it
        let over = || {
            self.starts[strand].partition_point(|&start| start < group.right)
                - self.ends[strand].partition_point(|&end| end <= group.left)
        };
        let itself = usize::from(own.start < group.right && own.end > group.left);
        group.left < group.right && over() > itself
    }

    fn groups(&self, run: usize) -> Vec<Group> {
        let gaps = &self.runs[run].gaps;
        let mut groups: Vec<Group> = Vec::new();
        for (k, gap) in gaps.iter().enumerate() {
            match groups.last_mut() {
                Some(group) if gap.matched < APART => {
                    group.last = k;
                    group.right = gap.right;
                }
                _ => groups.push(Group {
                    first: k,
                    last: k,
                    left: gap.left,
                    right: gap.right,
                    net: 0,
                    kept: false,
                    pad: None,
                }),
            }
        }
        for group in &mut groups {
            let gaps = &gaps[group.first..=group.last];
            let own: i64 = gaps.iter().map(|g| g.own).sum();
            let skipped: i64 = gaps.iter().map(|g| g.skipped).sum();
            group.net = own - skipped;
            group.kept = own >= self.below
                || skipped >= self.below
                || self.near(group)
                || self.shared(run, group);
        }
        groups
    }

    // The made-up change that adds `net` bp to a group's place, or takes them out,
    // where one under `below` fits
    fn pad(&self, group: &Group, net: i64) -> Option<(u32, u32, i64)> {
        if net > 0 {
            return Some((group.left, group.left, net));
        }
        let nodes = &self.offsets[group.left as usize..=group.right as usize];
        let short = nodes.partition_point(|&bp| bp - nodes[0] < -net);
        let skipped = nodes.get(short)? - nodes[0];
        (skipped < self.below).then_some((group.left, group.left + short as u32, skipped + net))
    }

    // Makes the bp taken out since the last mark or pad, `net` in the groups
    // `open`, come to none: a pad in the last group that takes one, or else the last
    // group that is off the same way kept after all, until they do
    fn settle(&self, groups: &mut [Group], open: &mut Vec<usize>, net: &mut i64) {
        while *net != 0 {
            let place = open
                .iter()
                .rev()
                .find_map(|&k| self.pad(&groups[k], *net).map(|pad| (k, pad)));
            if let Some((k, pad)) = place {
                groups[k].pad = Some(pad);
                break;
            }
            let last = open
                .iter()
                .rposition(|&k| groups[k].net.signum() == net.signum())
                .expect("a sum has the sign of one of its terms");
            let k = open.remove(last);
            groups[k].kept = true;
            *net -= groups[k].net;
        }
        *net = 0;
        open.clear();
    }

    fn balance(&self, run: usize, groups: &mut [Group]) {
        let mut open = Vec::new();
        let mut net = 0;
        let mut before = self.runs[run].start;
        for k in 0..groups.len() {
            let left = groups[k].left;
            let mark = self.marks.partition_point(|&m| m <= before);
            if self.marks.get(mark).is_some_and(|&m| m <= left) {
                self.settle(groups, &mut open, &mut net);
            }
            if !groups[k].kept {
                if (net + groups[k].net).abs() >= self.below {
                    self.settle(groups, &mut open, &mut net);
                }
                net += groups[k].net;
                open.push(k);
            }
            before = left;
        }
        self.settle(groups, &mut open, &mut net);
    }
}

// What the rule did to some walks
#[derive(Clone, Copy, Default, PartialEq, Eq, Debug)]
pub struct Counts {
    pub stretches: u64,
    pub left: u64,
    pub pads: u64,
}

// The walk without its changes under `below` that stand alone. `offsets` are the bp
// before each reference node and after the last
pub fn simplify(walk: &Walk, offsets: &[i64], below: i64, counts: &mut Counts) -> Walk {
    let runs = runs_of(walk, offsets);
    let mut marks: Vec<u32> = runs.iter().flat_map(|r| [r.start, r.end]).collect();
    marks.sort_unstable();
    marks.dedup();
    let sorted = |at: fn(&Run) -> u32| {
        [false, true].map(|reverse| {
            let of = runs.iter().filter(|run| run.reverse == reverse);
            let mut held: Vec<u32> = of.map(at).collect();
            held.sort_unstable();
            held
        })
    };
    let (starts, ends) = (sorted(|run| run.start), sorted(|run| run.end));
    let rule = Rule {
        offsets,
        below,
        runs: &runs,
        marks,
        starts,
        ends,
    };
    let mut out = Walk {
        lead: walk.lead,
        stretches: Vec::new(),
        tail: walk.tail,
    };
    for (k, run) in runs.iter().enumerate() {
        let mut groups = rule.groups(k);
        rule.balance(k, &mut groups);
        // the changes left, along the reference
        let mut changes: Vec<(u32, u32, i64)> = Vec::new();
        for group in &groups {
            if group.kept {
                let gaps = &run.gaps[group.first..=group.last];
                changes.extend(gaps.iter().map(|g| (g.left, g.right, g.own)));
            } else if let Some(pad) = group.pad {
                counts.pads += 1;
                changes.push(pad);
            }
        }
        let mut own = walk.stretches[run.stretches.start].own;
        let mut push = |from: u32, to: u32, before: i64| {
            let stretch = Stretch {
                from,
                to,
                reverse: run.reverse,
                own: before,
            };
            match out.stretches.last_mut() {
                Some(last)
                    if before == 0
                        && last.reverse == run.reverse
                        && (if run.reverse {
                            to == last.from
                        } else {
                            from == last.to
                        }) =>
                {
                    last.from = last.from.min(from);
                    last.to = last.to.max(to);
                }
                _ => out.stretches.push(stretch),
            }
        };
        if run.reverse {
            let mut end = run.end;
            for &(left, right, bp) in changes.iter().rev() {
                push(right, end, own);
                (end, own) = (left, bp);
            }
            push(run.start, end, own);
        } else {
            let mut start = run.start;
            for &(left, right, bp) in &changes {
                push(start, left, own);
                (start, own) = (right, bp);
            }
            push(start, run.end, own);
        }
    }
    counts.stretches += walk.stretches.len() as u64;
    counts.left += out.stretches.len() as u64;
    out
}

#[cfg(test)]
mod tests {
    use super::{Counts, Stretch, Walk, simplify};

    // `lead;from>to:own from<to:own;tail`, `<` a stretch read in reverse
    fn walk(text: &str) -> Walk {
        let parts: Vec<&str> = text.split(';').collect();
        let stretch = |t: &str| {
            let reverse = t.contains('<');
            let (from, rest) = t.split_once(['<', '>']).unwrap();
            let (to, own) = rest.split_once(':').unwrap();
            Stretch {
                from: from.parse().unwrap(),
                to: to.parse().unwrap(),
                reverse,
                own: own.parse().unwrap(),
            }
        };
        Walk {
            lead: parts[0].parse().unwrap(),
            stretches: parts[1]
                .split(' ')
                .filter(|t| *t != ".")
                .map(stretch)
                .collect(),
            tail: parts[2].parse().unwrap(),
        }
    }

    // tests/data/coarse-rule.tsv, or the file COARSE_RULE names, as
    // scripts/coarse-rule/cases.mjs writes it
    #[test]
    fn the_rule_gives_what_its_script_gives() {
        let path = std::env::var("COARSE_RULE").unwrap_or("tests/data/coarse-rule.tsv".into());
        let (mut rows, mut pads, mut changed) = (0, 0, 0);
        for line in std::fs::read_to_string(path).unwrap().lines() {
            let f: Vec<&str> = line.split('\t').collect();
            let mut offsets = vec![0];
            for length in f[1].split(',') {
                offsets.push(offsets.last().unwrap() + length.parse::<i64>().unwrap());
            }
            let (given, wanted) = (walk(f[2]), walk(f[3]));
            let mut counts = Counts::default();
            let out = simplify(&given, &offsets, 1000, &mut counts);
            assert_eq!(out, wanted, "{}: {} on {}", f[0], f[2], f[1]);
            assert_eq!(out.bp(&offsets), given.bp(&offsets), "{}", f[0]);
            rows += 1;
            pads += counts.pads;
            changed += u32::from(out != given);
        }
        // the file holds walks enough that each step of the rule does something
        assert!(rows > 300 && pads > 100 && changed > 100);
    }

    // Two skips of 500 and 460 bp with 40 read between them. To take out 960 bp, a made-up
    // change has to skip to the end of the second, 1,000 bp on, and one of that many could be
    // drawn. A node of 459 there leaves it 999, and it is made
    #[test]
    fn a_made_up_change_skips_less_than_the_floor() {
        let given = walk("0;0>1:0 2>3:0 4>5:0;0");
        for (last, wanted) in [(460, "0;0>1:0 2>3:0 4>5:0;0"), (459, "0;0>1:0 4>5:40;0")] {
            let mut offsets = vec![0];
            for length in [5000, 500, 40, last, 5000] {
                offsets.push(offsets.last().unwrap() + length);
            }
            let out = simplify(&given, &offsets, 1000, &mut Counts::default());
            assert_eq!(out, walk(wanted), "{last}");
        }
    }

    // A change on each of many runs, which took a look at every run for each: seconds here
    #[test]
    fn many_turns_take_no_longer_each() {
        let n = 200_000;
        let mut offsets = vec![0];
        let mut given = walk("0;.;0");
        for k in 0..n {
            for length in [200, 10, 200, 30] {
                offsets.push(offsets.last().unwrap() + length);
            }
            let at = 4 * k;
            for (from, reverse) in [(at, false), (at + 2, false), (at + 3, true)] {
                given.stretches.push(Stretch {
                    from,
                    to: from + 1,
                    reverse,
                    own: 0,
                });
            }
        }
        let started = std::time::Instant::now();
        let out = simplify(&given, &offsets, 1000, &mut Counts::default());
        assert_eq!(out.bp(&offsets), given.bp(&offsets));
        assert!(started.elapsed().as_secs() < 20);
    }
}

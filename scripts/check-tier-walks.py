#!/usr/bin/env python3
"""Holds a coarse tier to the walk file a track pairs it with: a change drawn up
close is drawn zoomed out.

check-tier-walks.py <tier.graph.bed.gz> <events.gz> --below BP [--gaps gaps.tsv]
    [--most-missing SHARE] [--out missing.tsv]

The events file is what `gfa-to-tabix events` writes from the walk file. A change is
an event row on one strand of --below or more, by its own bp or the reference between
its ends, with no bp the graph lacks; rows whose ends lie within 1 kb and whose own bp
within 5% are one change. The tier has it where a route of its links leaves and rejoins
the reference near the change's ends and is about as long: each within half its size,
from 2 kb up to 50 kb. A change over reference at least half N, by the runs of N in
--gaps (assembly-gaps/), is not counted, since fold --drop-n-skips leaves it out.

The tolerance is wide, so that a change the tier draws a little differently is no
loss: a check of 44 rows found 4 held by another allele of a like size. Strand switches
and jumps back are not counted.

It exits 1 when more than --most-missing (default 0.06) of the changes two or more
haplotypes carry are missing, or of all changes. It reads the walks alone, where
check-tier-source.py holds a tier to the graph it was folded from: a tier folded from
another graph than its walk file's passes that check and fails this one.
"""

import argparse
import bisect
import collections
import gzip
import sys

MOST_STEPS = 20_000


def rows(path):
    opened = gzip.open(path, "rt") if path.endswith(".gz") else open(path)
    with opened as text:
        for line in text:
            if line[0] != "#":
                yield line.rstrip("\n").split("\t")


class Tier:
    """A segment end is (segment, whether it is the end rather than the start)"""

    def __init__(self, path):
        self.segments, links = {}, []
        for c in rows(path):
            if c[3] == "N":
                at = c[6:9] if len(c) > 8 else c[:3]
                self.segments[c[4]] = (at[0], int(at[1]), int(at[2]), int(c[5]))
            else:
                links.append(((c[4][:-1], c[4][-1] == "+"), (c[5][:-1], c[5][-1] == "-")))
        # in the file's order, so a run searches as the last one did
        self.links = collections.defaultdict(dict)
        for a, b in links:
            if a[0] in self.segments and b[0] in self.segments:
                self.links[a][b] = self.links[b][a] = True
        self.ends = collections.defaultdict(list)
        for name, (sequence, start, end, rank) in self.segments.items():
            if rank == 0:
                self.ends[sequence] += [(start, False, name), (end, True, name)]
        for ends in self.ends.values():
            ends.sort()

    def near(self, sequence, at, is_end, within):
        ends = self.ends[sequence]
        for i in range(bisect.bisect_left(ends, (at - within,)), len(ends)):
            if ends[i][0] > at + within:
                break
            if ends[i][1] == is_end:
                yield ends[i][2], is_end

    def has(self, sequence, leave, rejoin, own):
        size = max(own, abs(rejoin - leave))
        within = min(max(2000, size / 2), 50_000)
        goals = set(self.near(sequence, rejoin, False, within))
        ahead = [(0, end) for end in self.near(sequence, leave, True, within)]
        seen, steps, grain = set(), 0, max(size // 50, 1)
        while goals and ahead and steps < MOST_STEPS:
            bp, end = ahead.pop()
            steps += 1
            for entered in self.links.get(end, ()):
                name = entered[0]
                _, start, stop, rank = self.segments[name]
                if rank == 0:
                    here = self.segments[end[0]]
                    straight = bp == 0 and here[3] == 0 and here[1 + end[1]] == (stop if entered[1] else start)
                    if entered in goals and abs(bp - own) <= within and not straight:
                        return True
                    continue
                on = (name, not entered[1]), (bp + stop - start) // grain
                if bp + stop - start <= own + within and on not in seen:
                    seen.add(on)
                    ahead.append((bp + stop - start, on[0]))
        return False


def changes_of(path, below, sequences):
    """[leave, rejoin, own bp, haplotypes] by sequence, near-identical rows as one"""
    found = collections.defaultdict(dict)
    for c in rows(path):
        if c[3] != "event" or c[5] != "+" or c[7] != "+" or c[9] != "0" or c[0] not in sequences:
            continue
        leave, rejoin, own = int(c[4]), int(c[6]), int(c[8])
        if max(own, abs(rejoin - leave)) >= below:
            haplotypes = found[c[0]].setdefault((leave, rejoin, own), set())
            haplotypes.update(h.split("*")[0] for h in c[10].split(","))
    for sequence, events in found.items():
        merged = []
        for (leave, rejoin, own), haplotypes in sorted(events.items()):
            size = max(own, abs(rejoin - leave))
            for held in reversed(merged[-60:]):
                if (abs(held[0] - leave) <= 1000 and abs(held[1] - rejoin) <= 1000
                        and abs(held[2] - own) <= 0.05 * max(size, held[2], abs(held[1] - held[0]))):
                    held[3] |= haplotypes
                    break
            else:
                merged.append([leave, rejoin, own, set(haplotypes)])
        yield sequence, merged


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("tier")
    parser.add_argument("events")
    parser.add_argument("--below", type=int, required=True)
    parser.add_argument("--gaps")
    parser.add_argument("--most-missing", type=float, default=0.06)
    parser.add_argument("--out")
    args = parser.parse_args()
    gaps = collections.defaultdict(list)
    for c in rows(args.gaps) if args.gaps else ():
        gaps[c[0]].append((int(c[1]), int(c[2])))

    def is_gap(sequence, low, high):
        n = sum(max(0, min(high, b) - max(low, a)) for a, b in gaps[sequence.split("#")[-1]])
        return high > low and 2 * n >= high - low

    tier = Tier(args.tier)
    counted, missing, over_gaps = collections.Counter(), collections.Counter(), 0
    listed = []
    for sequence, changes in changes_of(args.events, args.below, tier.ends.keys()):
        for leave, rejoin, own, haplotypes in changes:
            if is_gap(sequence, *sorted((leave, rejoin))):
                over_gaps += 1
                continue
            groups = ["all changes"] + ["changes in 2 or more haplotypes"] * (len(haplotypes) > 1)
            counted.update(groups)
            if not tier.has(sequence, leave, rejoin, own):
                missing.update(groups)
                listed.append((sequence, leave, rejoin, own, len(haplotypes)))
    if args.out:
        with open(args.out, "w") as out:
            out.write("#sequence\tleavePos\trejoinPos\townBp\thaplotypes\n")
            out.writelines("\t".join(map(str, row)) + "\n" for row in listed)
    if not counted:
        sys.exit("no change of --below or more on a sequence of the tier: wrong events file?")
    failed = False
    for group, n in counted.items():
        share = missing[group] / n
        failed |= share > args.most_missing
        print(f"{'FAIL' if share > args.most_missing else 'ok  '} {group}: {missing[group]} of {n} missing ({share:.1%})")
    print(f"{over_gaps} over reference at least half N not counted")
    sys.exit(failed)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Holds a new coarse tier to the one it replaces, by the haplotypes' walks alone: a deletion that the old one shows and
the new one lacks has to be one that no haplotype carries.

check-tier-losses.py <old tier.graph.bed.gz> <new tier.graph.bed.gz> <events.gz> --below BP
    [--gaps gaps.tsv] [--add list.tsv] [--walks walks.gz] [--let-go FILE] [--out lost.tsv]

It knows nothing of what fold keeps or lets go, where check-tier-source.py holds a tier to fold's own rules, and so
passes what those rules get wrong. The events file is what `gfa-to-tabix events` writes from the walk file.

A deletion is a way of a tier's links from the end of a reference segment to the start of one further on, straight or
through alleles, with --below or more of reference less than sequence of its own. The end before and the start after are
one link whichever way a haplotype reads it, so one read backwards inside an inversion is the same deletion. Two are the
same where both ends lie within 1 kb. For each that the new tier lacks it looks for an event with those ends, on either
strand, that has --below or more less than it passes and no bp the graph lacks:

  carried   it has carriers: the new tier has lost a true deletion, and this exits 1
  over N    it has, and at least half of the reference there is N, by --gaps (assembly-gaps/), or the graph lacks some of
            what they have there, so how much is deleted is not known
  under     it has, but less than --below without the N there, which fold --drop-n-skips goes by
  listed    it has, and the new tier has it as a change of the list, --add, whose published end is up to 5 kb from
            where the carriers land
  no walk   no haplotype goes so: alleles of several, joined, or a haplotype's with a gap in its assembly there

--walks names the carriers, by the walk file's header, and --let-go, what check-tier-source.py --let-go wrote, gives
fold's reason beside a loss, where it has one. --out lists every loss: what it is, where, bp of its own, how many carry
it, and who.
"""

import argparse
import bisect
import collections
import gzip
import heapq
import importlib.util
import itertools
import re
import sys
from pathlib import Path

NEAR = 1000
NEAR_LISTED = 5000

spec = importlib.util.spec_from_file_location("check_tier_walks", Path(__file__).with_name("check-tier-walks.py"))
check_tier_walks = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_tier_walks)


def deletions(path, below):
    """The deletions a tier shows: by sequence, end and start, the least sequence of its own on a way between them"""
    tier, found = check_tier_walks.Tier(path), {}
    at = lambda end: tier.segments[end[0]][1 + end[1]]
    for sequence, ends in tier.ends.items():
        for _, is_end, name in ends:
            if not is_end:
                continue
            leaves = at((name, True))
            heap, seen = [(0, (name, True))], set()
            while heap:
                own, end = heapq.heappop(heap)
                if end in seen:
                    continue
                seen.add(end)
                for entered in tier.links.get(end, ()):
                    other, start, stop, rank = tier.segments[entered[0]]
                    if rank:
                        heapq.heappush(heap, (own + stop - start, (entered[0], not entered[1])))
                    elif other == sequence and not entered[1] and at(entered) - leaves - own >= below:
                        where = sequence, leaves, at(entered)
                        found[where] = min(own, found.get(where, own))
    return found


class Near:
    """Finds what has both ends within NEAR of two places"""

    def __init__(self, items):
        self.of = collections.defaultdict(list)
        for (sequence, *ends), what in items:
            self.of[sequence].append((*ends, what))
        for on in self.of.values():
            on.sort(key=lambda item: item[:2])

    def __call__(self, sequence, low, high):
        on = self.of.get(sequence, ())
        for item in itertools.islice(on, bisect.bisect_left(on, (low - NEAR,)), None):
            if item[0] > low + NEAR:
                break
            if abs(item[1] - high) <= NEAR:
                yield item[2]


def events_of(path, below):
    """What each event of --below or more less than it passes has: its carriers, and whether the graph lacks bp of it"""
    for c in check_tier_walks.rows(path):
        if c[3] != "event" or c[5] != c[7]:
            continue
        leaves, lands, own, missing = int(c[4]), int(c[6]), int(c[8]), int(c[9])
        skipped = lands - leaves if c[5] == "+" else leaves - lands
        if skipped - own >= below:
            haplotypes = {h.split("*")[0] for h in c[10].split(",")}
            yield (c[0], min(leaves, lands), max(leaves, lands)), (haplotypes, missing > 0)


def read_gaps(path):
    gaps = collections.defaultdict(list)
    for line in open(path):
        if line.strip() and line[0] != "#":
            sequence, start, stop = line.split()[:3]
            gaps[sequence].append((int(start), int(stop)))
    return gaps


def names_of(path):
    """The haplotypes of a walk file, in the order its header gives them"""
    names = []
    with gzip.open(path, "rt") as rows:
        for row in rows:
            if row[0] != "#" or row.startswith("#unit"):
                break
            if row.startswith("#haplotype"):
                names.append(row.rstrip("\n").split("\t")[1])
    return names


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for name in ("old", "new", "events"):
        parser.add_argument(name)
    parser.add_argument("--below", type=int, required=True)
    for name in ("--gaps", "--add", "--walks", "--let-go", "--out"):
        parser.add_argument(name)
    args = parser.parse_args()
    old, new = deletions(args.old, args.below), deletions(args.new, args.below)
    held = Near((where, own) for where, own in new.items())
    carried = Near(events_of(args.events, args.below))
    gaps = read_gaps(args.gaps) if args.gaps else {}
    listed = [(c[0], int(c[1]), int(c[2])) for c in check_tier_walks.rows(args.add) if c[3] == "skip"] if args.add else []
    names = names_of(args.walks) if args.walks else []
    reasons = collections.defaultdict(list)
    for line in open(args.let_go) if args.let_go else ():
        for sequence, low, high in re.findall(r"([^\s:']+):(\d+)-(\d+)", line):
            reasons[sequence, low, high].append(line.split(": ")[-1].strip())

    losses = []
    for (sequence, low, high), own in sorted(old.items()):
        if any(True for _ in held(sequence, low, high)):
            continue
        found = list(carried(sequence, low, high))
        carriers = set().union(*(haplotypes for haplotypes, lacks in found if not lacks))
        in_n = sum(max(0, min(high, b) - max(low, a)) for a, b in gaps.get(sequence.split("#")[-1], ()))
        off = [sorted((abs(low - a), abs(high - b))) for of, a, b in listed if of == sequence and (of, a, b) in new]
        if not found:
            kind = "no walk"
        elif not carriers or 2 * in_n >= high - low:
            kind = "over N"
        elif high - low - in_n - own < args.below:
            kind = "under"
        elif any(one <= NEAR and other <= NEAR_LISTED for one, other in off):
            kind = "listed"
        else:
            kind = "carried"
        who = sorted((names[int(h)] if names else h for h in carriers), key=str)
        why = next(iter(reasons.get((sequence, str(low), str(high)), ())), "")
        losses.append((kind, sequence, low, high, own, len(carriers), ",".join(who), why))
    if args.out:
        with open(args.out, "w") as out:
            out.writelines("\t".join(map(str, loss)) + "\n" for loss in losses)
    count = collections.Counter(loss[0] for loss in losses)
    print(f"{'FAIL' if count['carried'] else 'ok  '} deletions of {args.below} bp or more: {len(old)} in the old tier, "
          f"{len(new)} in the new; lost with carriers {count['carried']}, over N {count['over N']}, under {args.below} bp "
          f"without its N {count['under']}, there with a published end {count['listed']}, that no walk has {count['no walk']}")
    for kind, says in (("carried", "lost"), ("under", "under the threshold"), ("listed", "listed")):
        for _, sequence, low, high, own, carriers, who, why in [loss for loss in losses if loss[0] == kind][:20]:
            print(f"  {says}: {sequence}:{low}-{high}, {high - low} bp for {own}, in {carriers}: {who[:90]} {why}".rstrip())
    sys.exit(bool(count["carried"]))


if __name__ == "__main__":
    main()

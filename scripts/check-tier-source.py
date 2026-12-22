#!/usr/bin/env python3
"""Holds a coarse tier to the graph it was folded from: tier = fold(graph + list).

check-tier-source.py <tier.graph.bed.gz> <graph.gfa[.gz]> --below BP
    [--index <contig-layout index of the graph>] [--add <list.tsv>]
    [--drop-n-skips] [--jobs N]

An rGFA is read whole. A plain GFA's coordinates come from its paths, so for one
give the graph's own index in the contig layout, which is read a chromosome (what
follows a sequence name's last #) at a time, N at once.

It shares no code with src/fold.rs or src/edits.rs. A link is compared by the
(sequence, rank, coordinate, side) of its two ends, so segments the fold merged
compare without their ids. It fails on:
  invented  a tier segment the graph's segments do not tile, a tier link in neither
            the graph nor the list, a skip under --below
  missing   reference, or an allele or skip of --below or more, that the graph has
            and the tier lacks; a listed link the tier lacks
  gaps      with --drop-n-skips, a kept skip over reference at least half N
  crowded   reference under a tenth of --below beside a listed end that none of the
            graph's own changes shares, where it most likely repeats one of them
  the list  a line without a source, or one the graph holds already
"""

import argparse
import bisect
import collections
import gc
import gzip
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor

SEGMENTS = r"""$1=="S"{l=length($3);sn=so=sr="";for(i=4;i<=NF;i++){t=substr($i,1,5);v=substr($i,6)
if(t=="LN:i:"&&$3=="*")l=v;else if(t=="SN:Z:")sn=v;else if(t=="SO:i:")so=v;else if(t=="SR:i:")sr=v}
print "S",$2,l,sn,so,sr} $1=="L"{print "L",$2,$3,$4,$5}"""
N_BASES = r'$1=="S"{n=gsub(/[Nn]/,"",$3);if(n)print $2,n}'


def awk(program, path):
    """The lines an awk program prints over a GFA, as lists of columns"""
    reader = "zcat" if path.endswith(".gz") else "cat"
    command = f'{reader} "$0" | awk -F"\\t" -v OFS="\\t" "$1"'
    with subprocess.Popen(["bash", "-o", "pipefail", "-c", command, path, program],
                          stdout=subprocess.PIPE, text=True) as run:
        for line in run.stdout:
            yield line.rstrip("\n").split("\t")
    if run.returncode:
        sys.exit(f"{path}: awk failed")


def end(node, strand, leaving):
    """(sequence, rank, coordinate, side) of the end a link leaves or enters by"""
    sequence, rank, start, stop = node
    return (sequence, rank, stop, "E") if (strand == "+") == leaving else (sequence, rank, start, "S")


def link(a, a_strand, b, b_strand):
    ends = end(a, a_strand, True), end(b, b_strand, False)
    return min(ends, ends[::-1])


def index_link(c):
    a = (c[6], int(c[9]), int(c[7]), int(c[8]))
    b = (c[10], int(c[13]), int(c[11]), int(c[12]))
    return link(a, c[4][-1], b, c[5][-1])


def index_node(c):
    """A node row states its own coordinate only where that is not where it is filed"""
    at = c[6:9] if len(c) > 8 else c[:3]
    return at[0], int(c[5]), int(at[1]), int(at[2])


def joins(k):
    """Whether a link reads one sequence straight on"""
    return k[0][:3] == k[1][:3] and k[0][3] != k[1][3]


def jumps(k):
    return 0 if k[0][:2] != k[1][:2] or joins(k) else abs(k[0][2] - k[1][2])


def turns(k):
    return k[0][3] == k[1][3]


def read_list(path):
    changes, problems = [], []
    for at, row in enumerate(open(path), 1):
        if row.strip() and not row.startswith("#"):
            c = row.rstrip("\n").split("\t")
            if len(c) < 6 or not c[5].strip():
                problems.append(f"list line {at}: names no source")
            changes.append((at, c[0], int(c[1]), int(c[2]), c[3]))
    return changes, problems


def listed_links(sequence, start, stop, kind):
    left, right = (sequence, 0, 0, start), (sequence, 0, stop, 0)
    inside = (sequence, 0, start, stop)
    if kind == "skip":
        return [link(left, "+", right, "+")]
    return [link(left, "+", inside, "-"), link(inside, "-", right, "+")]


def source_of(args, chromosome):
    """The graph's segments by id and its links"""
    segments, links = {}, set()
    if chromosome is None:
        named = []
        for c in awk(SEGMENTS, args.gfa):
            if c[0] == "S":
                segments[c[1]] = (c[3], int(c[5]), int(c[4]), int(c[4]) + int(c[2]))
            else:
                named.append(c[1:])
        for a, a_strand, b, b_strand in named:
            links.add(link(segments[a], a_strand, segments[b], b_strand))
        return segments, links
    names = [n for n in sequences_of(args.index) if n.split("#")[-1] == chromosome]
    with subprocess.Popen(["tabix", args.index, *names], stdout=subprocess.PIPE, text=True) as run:
        for row in run.stdout:
            c = row.rstrip("\n").split("\t", 14)
            if c[3] == "N":
                segments[c[4]] = index_node(c)
            elif c[6].split("#")[-1] == c[10].split("#")[-1] == chromosome:
                links.add(index_link(c))
    if run.returncode:
        sys.exit(f"{args.index}: tabix failed")
    return segments, links


def sequences_of(index):
    return subprocess.run(["tabix", "-l", index], check=True, capture_output=True, text=True).stdout.split()


def alleles_of(segments, links):
    """Runs of segments joined end to start along one sequence at one rank, each
    [start, stop], and the run each segment end lies on"""
    joined = {k[0][:3] for k in links if joins(k)}
    along = collections.defaultdict(list)
    for sequence, rank, start, stop in segments.values():
        along[sequence, rank].append((start, stop))
    runs, run_at = [], {}
    for key, spans in along.items():
        run = None
        for start, stop in sorted(spans):
            if run and run[1] == start and (*key, start) in joined:
                run[1] = stop
            else:
                run = [start, stop]
                runs.append((key, run))
            run_at[(*key, start, "S")] = run_at[(*key, stop, "E")] = run
    return runs, run_at


def check(args, n_bases, chromosome):
    gc.disable()
    changes, _ = read_list(args.add) if args.add else ([], [])
    here = [c for c in changes if chromosome in (None, c[1].split("#")[-1])]
    segments, links = source_of(args, chromosome)
    runs, run_at = alleles_of(segments, links)
    problems = collections.defaultdict(list)

    # the reference an allele hangs from, which it can replace more of than it is long
    hooks = collections.defaultdict(dict)
    for k in links:
        for a, b in (k, k[::-1]):
            if a[1] and not b[1]:
                spans = hooks[id(run_at[a])]
                low, high = spans.get(b[0], (b[2], b[2]))
                spans[b[0]] = (min(low, b[2]), max(high, b[2]))

    def size(run):
        spans = hooks.get(id(run), {})
        replaced = [high - low for low, high in spans.values()] if len(spans) == 1 else []
        return max([run[1] - run[0], *replaced])

    reference = collections.defaultdict(list)
    for name, (sequence, rank, start, stop) in segments.items():
        if rank == 0:
            reference[sequence].append((start, stop, n_bases.get(name, 0)))
    n_before = {}
    for sequence, spans in reference.items():
        spans.sort()
        sums = [0]
        for _, _, n in spans:
            sums.append(sums[-1] + n)
        n_before[sequence] = [start for start, _, _ in spans], sums

    def gap(k):
        """Whether a link skips reference at least half N"""
        if not args.drop_n_skips or k[0][1] != 0 or not jumps(k) or turns(k):
            return False
        low, high = sorted(k, key=lambda e: e[2])
        if (low[3], high[3]) != ("E", "S"):
            return False
        starts, sums = n_before[low[0]]
        n = sums[bisect.bisect_left(starts, high[2])] - sums[bisect.bisect_left(starts, low[2])]
        return 2 * n >= high[2] - low[2]

    added, listed_ends = set(), collections.defaultdict(set)
    for at, sequence, start, stop, kind in here:
        for k in listed_links(sequence, start, stop, kind):
            if k in links:
                problems["the list"].append(f"line {at}: the graph holds {k}")
            added.add(k)
        listed_ends[sequence] |= {start, stop}

    tier, tier_links = {}, set()
    for row in gzip.open(args.tier, "rt"):
        if row[0] == "#":
            continue
        c = row.rstrip("\n").split("\t")
        if c[3] == "N":
            node = index_node(c)
            if chromosome in (None, node[0].split("#")[-1]):
                tier[c[4]] = node
        elif chromosome is None or c[6].split("#")[-1] == c[10].split("#")[-1] == chromosome:
            tier_links.add(index_link(c))

    shared = {e[:3] for k in tier_links - added if not joins(k) for e in k}
    held = collections.defaultdict(list)
    for name, node in tier.items():
        sequence, rank, start, stop = node
        cuts = listed_ends[sequence] if rank == 0 else ()
        of, _, at = name.rpartition(".")
        whole = segments.get(name)
        cut = segments.get(of) if at == str(start) and start in cuts else None
        starts = whole and whole[:3] == node[:3] or cut and cut[:2] == node[:2] and cut[2] < start < cut[3]
        run = run_at.get((sequence, rank, start, "S"))
        ends = run and run is run_at.get((sequence, rank, stop, "E"))
        if not starts or not (ends or rank == 0 and (start in cuts or stop in cuts)):
            problems["invented"].append(f"segment {name} {sequence}:{start}-{stop}")
        alone = [at for at in {start, stop} & set(cuts) if (sequence, 0, at) not in shared]
        if rank == 0 and stop - start < args.below / 10 and alone:
            problems["crowded"].append(f"{stop - start} bp of reference at {sequence}:{start}-{stop}")
        held[sequence, rank].append((start, stop))
    for k in tier_links - links - added:
        if not (joins(k) and k[0][1] == 0 and k[0][2] in listed_ends[k[0][0]]):
            problems["invented"].append(f"link {k}")
    for k in tier_links:
        if k[0][1] == 0 and 0 < jumps(k) < args.below:
            problems["invented"].append(f"skip of {jumps(k)} bp {k}")
        if gap(k):
            problems["gaps"].append(f"skip over N {k}")
    for k in added - tier_links:
        problems["missing"].append(f"listed link {k}")
    for k in links - tier_links:
        if k[0][1] == 0 and jumps(k) >= args.below and not gap(k):
            problems["missing"].append(f"skip {k}")
    for (sequence, rank), spans in held.items():
        spans.sort()
        for (_, stop), (start, _) in zip(spans, spans[1:]):
            if rank == 0 and start < stop:
                problems["invented"].append(f"reference twice at {sequence}:{start}-{stop}")
    for (sequence, rank), run in runs:
        start, stop = run
        if rank and size(run) < args.below:
            continue
        spans = held.get((sequence, rank), [])
        first = max(0, bisect.bisect_left(spans, (start, 0)) - 1)
        last = bisect.bisect_left(spans, (stop, 0))
        covered = sum(max(0, min(stop, b) - max(start, a)) for a, b in spans[first:last])
        if covered < stop - start:
            what = "allele" if rank else "reference"
            problems["missing"].append(f"{what} {sequence}:{start}-{stop}, {size(run)} bp")
    counts = f"{len(segments)} segments, {len(links)} links, {len(here)} listed"
    return chromosome, counts, dict(problems)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("tier")
    parser.add_argument("gfa")
    parser.add_argument("--below", type=int, required=True)
    parser.add_argument("--index")
    parser.add_argument("--add")
    parser.add_argument("--drop-n-skips", action="store_true")
    parser.add_argument("--jobs", type=int, default=4)
    args = parser.parse_args()
    n_bases = {name: int(n) for name, n in awk(N_BASES, args.gfa)} if args.drop_n_skips else {}
    changes, unsourced = read_list(args.add) if args.add else ([], [])
    failed = bool(unsourced)
    for problem in unsourced:
        print(f"FAIL the list: {problem}")
    if args.index:
        chromosomes = sorted({n.split("#")[-1] for n in sequences_of(args.index)})
        unknown = [c for c in changes if c[1] not in sequences_of(args.index)]
        with ProcessPoolExecutor(args.jobs) as pool:
            results = list(pool.map(check, *zip(*[(args, n_bases, c) for c in chromosomes])))
    else:
        unknown, results = [], [check(args, n_bases, None)]
    for at, sequence, *_ in unknown:
        failed = True
        print(f"FAIL the list: line {at}: the graph has no sequence {sequence}")
    for chromosome, counts, problems in results:
        failed |= bool(problems)
        print(f"{'FAIL' if problems else 'ok  '} {chromosome or 'whole graph'}: {counts}")
        for kind, found in problems.items():
            print(f"  {kind}: {len(found)}; " + "; ".join(map(str, sorted(found)[:3])))
    sys.exit(failed)


if __name__ == "__main__":
    main()

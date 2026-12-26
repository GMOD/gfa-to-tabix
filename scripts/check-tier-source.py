#!/usr/bin/env python3
"""Holds a coarse tier to the graph it was folded from: tier = fold(graph + list).

check-tier-source.py <tier.graph.bed.gz> <graph.gfa[.gz]> --below BP
    [--index <contig-layout index of the graph>] [--add <list.tsv>]
    [--drop-n-skips] [--straight-turns] [--let-go <file>] [--jobs N]

An rGFA is read whole. A plain GFA's coordinates come from its paths, so for one
give the graph's own index in the contig layout. It is read a group of sequences at a
time, N at once. A group is every sequence that links of the graph or the tier join,
directly or through others. No check looks past a group, so what is found is what
reading the graph whole finds. A Minigraph-Cactus graph has a group for each
chromosome of its reference, whatever its assemblies call theirs. A group takes
about 1.8 GB for each million segments.

It shares no code with src/fold.rs or src/edits.rs. A link is compared by the
(sequence, rank, coordinate, side) of its two ends, so segments the fold merged
compare without their ids. A segment of no length off the reference shares its ends
with its neighbours, so a graph with some can fail here though its tier is right. It
fails on:
  invented  a tier segment the graph's segments do not tile, one id for two tier
            segments, a tier link in neither the graph nor the list, a skip under
            --below
  missing   reference, or an allele or skip of --below or more, that the graph has
            and the tier lacks; two places on the reference that a route of --below
            or more joins through segments the tier lacks, and that no route of the
            tier's joins; a listed link the tier lacks; a link between two places the
            tier holds, unless it skips under --below along one sequence and the tier
            brings the two that near each other without it; the outermost place an
            allele of --below or more leads on from to the reference, each way along
            it
  gaps      with --drop-n-skips, where a gap is a run of 10 N or more along one sequence,
            in however many segments: a kept skip over reference at least half gaps; a kept
            segment off the reference that holds some of one, or a link, not the
            reference's own, at a reference base in one; and a way through segments off the
            reference that says nothing, where a link of it is on no change of --below or
            more. A way says nothing where it passes more reference than it has sequence and
            at least half of that reference is gaps, or where it runs through a link which W
            lines take only on a detour with a gap on it. An index doesn't say which
            segments it turned round, so where that alone settles it either is right. What
            the tier lacks is not missing where no change runs through it, and N counts for
            nothing in the reference an allele, a route or a skip passes. --let-go lists each
            such link, allele and route, with the way that is the reason
  turns     with --straight-turns. A turn joins two ends of the reference, or two starts,
            --below or more apart, and is an inversion's where a W line takes it and another
            and reads --below or more between them backwards. Of those left alone by one
            haplotype's W lines, or with no W lines, where an end-to-end one at p and q and
            a start-to-start one at r and s have p <= r < q <= s. It fails on a turn in the
            tier that is no inversion's, on one of an inversion that the tier has none within
            --below of at both places, and on alleles that lead round one with less sequence
            than lies between its places, which says nothing either
  crowded   reference under a tenth of --below beside a listed end that none of the
            graph's own changes shares, where it most likely repeats one of them
  the list  a line without a source, or one the graph holds already
"""

import argparse
import bisect
import collections
import gc
import gzip
import heapq
import itertools
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ProcessPoolExecutor
from functools import partial
from pathlib import Path

SEGMENTS = r"""$1=="S"{l=length($3);sn=so=sr="";for(i=4;i<=NF;i++){t=substr($i,1,5);v=substr($i,6)
if(t=="LN:i:"&&$3=="*")l=v;else if(t=="SN:Z:")sn=v;else if(t=="SO:i:")so=v;else if(t=="SR:i:")sr=v}
print "S",$2,l,sn,so,sr} $1=="L"{print "L",$2,$3,$4,$5}"""
N_RUNS = r"""$1=="S"{at=0;while(match($3,/[Nn]+/)){print $2,at+RSTART-1,at+RSTART+RLENGTH-1
at+=RSTART+RLENGTH-1;$3=substr($3,RSTART+RLENGTH)}}"""
# These read the steps of W lines, one a row with its way, + or -, which a row that starts with W parts.
#
# WALKED is given where the reference's segments are, each with its sequence, start, end, and whether the reference's own
# walk reads it backwards, and then the segments off it that hold a gap. It prints
# - "beside a b" for neighbours on a detour from the reference that has a gap, once
# - "walk" and its haplotype for each walk, and "part" where a walk goes on along another sequence, or the other way by a
#   detour with a gap
# - "turn" where it goes on the other way: the side it leaves and lands by, the sequence, where it leaves and where it
#   lands, and the bp of reference read each way by then
WALKED = r"""BEGIN{FS="\t"} FILENAME==ARGV[1]{at[$1]=$2" "$3" "$4" "$5;next} FILENAME==ARGV[2]{gap[$1];next}
function done(i){if(g)for(i=0;i<n;i++)if(!(pair[i] in told)){told[pair[i]];print "beside",pair[i]} n=g=0}
/^W\t/{done();print "walk",$2"#"$3;before=last="";read[0]=read[1]=0;next}
{way=substr($0,1,1)=="-";id=substr($0,2);if(before!="")pair[n++]=before" "id;before=id} id in gap{g=1;next} !(id in at){next}
{split(at[id],a," ");way=way!=a[4];if(last!=""&&(last!=a[1]||way!=was&&g))print "part";else if(last!=""&&way!=was)print "turn",was?"S":"E",last,left,way?a[3]:a[2],read[0],read[1]
read[way]+=a[3]-a[2];last=a[1];was=way;left=way?a[2]:a[3];done()} END{done()}"""
# Of pairs that the third file names, those that some detour with no gap has
TAKEN = r"""BEGIN{FS="\t"} FILENAME==ARGV[1]{on[$1];next} FILENAME==ARGV[2]{gap[$1];next} FILENAME==ARGV[3]{asked[$1];next}
function done(i){if(!g)for(i=0;i<n;i++)if(!(pair[i] in told)){told[pair[i]];print pair[i]} n=g=0} /^W\t/{done();before="";next}
{id=substr($0,2);if(before!=""){k=before" "id;if(k in asked)pair[n++]=k} before=id;if(id in gap)g=1;if(id in on)done()} END{done()}"""
# the W lines of the sequences a file names
OF = r"""BEGIN{FS="\t"} FILENAME!="-"{of[$1];next} ($2"#"$3"#"$4) in of"""
# the sequences each row of an index names: the one it is filed on, a link's two, a node's own
NAMED = r"""{s=$1;if($4=="L")s=s FS $7 FS $11;else if(NF>8)s=s FS $7} !(s in seen){seen[s];print s}"""


def awk(program, path, *sequences):
    """The lines an awk program prints over a GFA, or over an index's rows on some
    sequences, as lists of columns"""
    reader = "tabix" if sequences else "zcat" if path.endswith(".gz") else "cat"
    command = f'{reader} "$0" "${{@:2}}" | awk -F"\\t" -v OFS="\\t" "$1"'
    with subprocess.Popen(["bash", "-o", "pipefail", "-c", command, path, program, *sequences],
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


def source_of(args, sequences):
    """The segments by id and the links of the graph, or of some sequences of its index"""
    segments, links = {}, set()
    if sequences is None:
        named = []
        for c in awk(SEGMENTS, args.gfa):
            if c[0] == "S":
                segments[c[1]] = (c[3], int(c[5]), int(c[4]), int(c[4]) + int(c[2]))
            else:
                named.append(c[1:])
        for a, a_strand, b, b_strand in named:
            links.add(link(segments[a], a_strand, segments[b], b_strand))
    elif sequences:
        with subprocess.Popen(["tabix", args.index, *sequences], stdout=subprocess.PIPE, text=True) as run:
            for row in run.stdout:
                c = row.rstrip("\n").split("\t", 14)
                if c[3] == "N":
                    segments[c[4]] = index_node(c)
                else:
                    links.add(index_link(c))
        if run.returncode:
            sys.exit(f"{args.index}: tabix failed")
    return segments, links


def sequences_of(index):
    return subprocess.run(["tabix", "-l", index], check=True, capture_output=True, text=True).stdout.split()


def root(parent, n):
    """The one that stands for all that n is joined to"""
    while n in parent:
        above = parent[n]
        if above in parent:
            parent[n] = parent[above]
        n = above
    return n


def unite(parent, m, n):
    m, n = root(parent, m), root(parent, n)
    if m != n:
        parent[m] = n


def named_together(index, sequences):
    return list(awk(NAMED, index, *sequences))


def groups_of(args, pool, sequences, changes, tier, tier_links):
    """The groups of sequences that links join: of each, those in the graph's index, and
    what the list and the tier have on it. One that the graph lacks is in a group too"""
    parts = [sequences[n :: args.jobs] for n in range(min(args.jobs, len(sequences)))]
    parent = {}
    for first, *others in itertools.chain(*pool.map(partial(named_together, args.index), parts)):
        for other in others:
            unite(parent, first, other)
    for a, b in tier_links:
        unite(parent, a[0], b[0])
    groups = collections.defaultdict(lambda: ([], [], {}, set()))
    for sequence in sequences:
        groups[root(parent, sequence)][0].append(sequence)
    for change in changes:
        groups[root(parent, change[1])][1].append(change)
    for name, node in tier.items():
        groups[root(parent, node[0])][2][name] = node
    for k in tier_links:
        groups[root(parent, k[0][0])][3].add(k)
    return list(groups.values())


def gaps_on(segments, n_runs, turned):
    """By sequence, where its runs of 10 N or more start and end, a segment's own read from its other end if turned"""
    along = collections.defaultdict(list)
    for name, spans in n_runs.items():
        if name in segments:
            sequence, _, start, stop = segments[name]
            along[sequence] += [(stop - b, stop - a) if turned else (start + a, start + b) for a, b in spans]
    gaps = {}
    for sequence, spans in along.items():
        joined = []
        for low, high in sorted(spans):
            if joined and joined[-1][1] == low:
                joined[-1][1] = high
            else:
                joined.append([low, high])
        gaps[sequence] = [run for run in joined if run[1] - run[0] >= 10]
    return gaps


def in_gaps(gaps, sequence, low, high):
    """How many bases of a sequence's low to high are in its gaps"""
    runs = gaps.get(sequence, ())
    at = bisect.bisect_right(runs, low, key=lambda run: run[1])
    total = 0
    while at < len(runs) and runs[at][0] < high:
        total += min(runs[at][1], high) - max(runs[at][0], low)
        at += 1
    return total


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


def routes_missing(segments, links, is_held, is_drawn, below, skipped, beside):
    """Pairs of reference ends that a segment the tier lacks and its shortest way
    back from each side join by --below or more, and that no route of the tier's
    links joins so, each with whether a link on it is beside a gap. Ties between
    ways go by name, as the fold's do"""
    lacking = {n for n, s in segments.items() if s[1] and not is_held(s)}
    at = {}
    for name in lacking:
        sequence, rank, start, stop = segments[name]
        at[sequence, rank, start, "S"] = at[sequence, rank, stop, "E"] = name
    # Of the groups links join these in, few are long enough, or land far enough
    # apart, to hold such a route: the search is left to those, since a base-level
    # graph has tens of millions of segments
    parent = {}
    for a, b in links:
        m, n = at.get(a), at.get(b)
        if m is not None and n is not None:
            unite(parent, m, n)
    bases, spans = collections.Counter(), {}
    for name in lacking:
        bases[root(parent, name)] += segments[name][3] - segments[name][2]
    for k in links:
        for a, b in (k, k[::-1]):
            if b[1] == 0 and a in at:
                key = root(parent, at[a]), b[0]
                low, high = spans.get(key, (b[2], b[2]))
                spans[key] = min(low, b[2]), max(high, b[2])
    wide = {n for n, bp in bases.items() if bp >= below}
    wide |= {n for (n, _), (low, high) in spans.items() if high - low >= below}
    searched = {n for n in lacking if root(parent, n) in wide}
    del parent, bases, spans
    # what else those routes and the tier's own meet: the reference they land on
    # and the alleles the tier holds
    touched = {e for k in links for a, e in (k, k[::-1]) if at.get(a) in searched or a[1] and a not in at}
    for name, (sequence, rank, start, stop) in segments.items():
        if name not in lacking:
            for e in ((sequence, rank, start, "S"), (sequence, rank, stop, "E")):
                if rank or e in touched:
                    at[e] = name
    length = {n: segments[n][3] - segments[n][2] for n in searched}
    # by the end left: the end entered and its segment
    leads, held_leads = collections.defaultdict(list), collections.defaultdict(list)
    for k in links:
        for a, b in (k, k[::-1]):
            m, n = at.get(a), at.get(b)
            if m in searched:
                leads[m, a[3]].append((n, b))
            elif m not in lacking and n not in lacking and (a[1] or b[1]) and is_drawn(k):
                held_leads[a].append((n, b))
    other = {"S": "E", "E": "S"}
    # (bp, landing's name, its side backwards for S before E, next segment, side), landing, next
    ways, heap = {}, []

    def offer(state, bp, landing, following):
        key = (bp, at[landing], landing[3] == "E", *((following[0], following[1] == "E") if following else ("", False)))
        if state not in ways or key < ways[state][0]:
            ways[state] = key, landing, following
            heapq.heappush(heap, (key, state))

    for state, ends in leads.items():
        for n, end_of in ends:
            if n not in searched:
                offer(state, 0, end_of, None)
    while heap:
        key, state = heapq.heappop(heap)
        if ways[state][0] != key:
            continue
        name, side = state
        for n, end_of in leads.get((name, other[side]), ()):
            if n in searched:
                offer((n, end_of[3]), key[0] + length[name], ways[state][1], state)

    def size(bp, a, b):
        return skipped(bp, a, b) if a[0] == b[0] else bp

    def end_of(name, side):
        sequence, rank, start, stop = segments[name]
        return (sequence, rank, start, "S") if side == "S" else (sequence, rank, stop, "E")

    def holds(a, b):
        """Whether some route along the tier's links joins a to b"""
        stack, steps = [(a, 0, ())], 0
        while stack and steps < 200_000:
            leaving, bp, seen = stack.pop()
            for n, entered in held_leads.get(leaving, ()):
                steps += 1
                if entered == b and size(bp, a, b) >= below and seen:
                    return True
                sequence, rank, start, stop = segments[n]
                if rank and n not in seen:
                    out = (sequence, rank, stop, "E") if entered[3] == "S" else (sequence, rank, start, "S")
                    stack.append((out, bp + stop - start, (*seen, n)))
        return False

    pairs = {}
    for name in searched:
        if (name, "S") not in ways or (name, "E") not in ways:
            continue
        (first, a, after_a), (last, b, after_b) = ways[name, "S"], ways[name, "E"]
        bp = length[name] + first[0] + last[0]
        if a[1] or b[1] or max(bp, abs(a[2] - b[2]) if a[0] == b[0] else 0) < below:
            continue
        route, by_gap = [name], False
        for state, following in (((name, "S"), after_a), ((name, "E"), after_b)):
            while state:
                left = end_of(*state)
                entered = end_of(following[0], other[following[1]]) if following else ways[state][1]
                by_gap |= min((left, entered), (entered, left)) in beside
                route.extend(following[:1] if following else ())
                state, following = following, ways[following][2] if following else None
        if len(set(route)) == len(route):
            ends = min((a, b), (b, a))
            pairs[ends] = max(pairs.get(ends, (0,)), (size(bp, a, b), bp, by_gap))
    return [(a, b, *found) for (a, b), found in pairs.items() if not holds(a, b)]


def landings(e, leads, beyond, beside):
    """The reference that ways on from an end come to, each with whether a link on the way is
    beside a gap, by the least sequence off the reference on it"""
    found, seen, heap = {}, set(), [(0, e, False)]
    while heap and len(seen) < 100_000:
        bp, e, by_gap = heapq.heappop(heap)
        if (e, by_gap) in seen:
            continue
        seen.add((e, by_gap))
        for entered in leads.get(e, ()):
            now = by_gap or min((e, entered), (entered, e)) in beside
            if entered[1] == 0:
                found.setdefault((entered, now), bp)
            elif entered in beyond:
                heapq.heappush(heap, (bp + abs(beyond[entered][2] - entered[2]), beyond[entered], now))
    return found


class Reach:
    """The same with the ways: the links to each such place, in order. `by_turns` finds those that change sequence the
    fewest times before those that are the shortest, as the fold keeps them"""

    def __init__(self, e, leads, beyond, beside, link=None, by_turns=False):
        self.landed, self.came = {}, {}
        # by this link alone from where it sets out, or by any
        heap, count = [((0, 0), 0, 0, (e, False), None)], itertools.count(1)
        while heap and len(self.came) < 100_000:
            (turned, _), bp, _, state, last = heapq.heappop(heap)
            if state in self.came:
                continue
            self.came[state] = last
            for entered in leads.get(state[0], ()) if link is None or last else (link,):
                k = min((state[0], entered), (entered, state[0]))
                now = state[1] or k in beside
                if entered[1] == 0:
                    self.landed.setdefault((entered, now), (bp, state))
                elif entered in beyond:
                    to = bp + abs(beyond[entered][2] - entered[2])
                    cost = (turned + (not joins(k)), to) if by_turns else (0, to)
                    heapq.heappush(heap, (cost, to, next(count), (beyond[entered], now), (state, entered)))

    def way(self, landing):
        _, state = self.landed[landing]
        return [*self.way_to(state), (state[0], landing[0])]

    def way_to(self, state):
        links = []
        while self.came[state]:
            state, entered = self.came[state]
            links.append((state[0], entered))
        return links[::-1]


def over_walks(args, program, *files, of=None):
    """The lines an awk program prints over the W lines of a graph, or over those of some sequences, dealt out among --jobs
    of it, since these passes take the most of the time on a base-level graph"""
    with tempfile.TemporaryDirectory() as folder:
        for i, names in enumerate((*files, of or ())):
            with open(f"{folder}/in{i}", "w") as out:
                out.writelines(f"{name}\n" for name in names)
        named = " ".join(f"{folder}/in{i}" for i in range(len(files)))
        each = rf"""set -o pipefail; sed 's/>/\n+/g;s/</\n-/g' | awk "$PROGRAM" {named} - > $FILE"""
        reader = "zcat" if args.gfa.endswith(".gz") else "cat"
        some = f"awk '{OF}' {folder}/in{len(files)} - |" if of else ""
        command = f'{reader} "$0" | grep "^W" | {some} split -n r/{args.jobs} --filter="$EACH" - {folder}/out'
        env = os.environ | {"LC_ALL": "C", "SHELL": "/bin/bash", "PROGRAM": program, "EACH": each}
        if subprocess.run(["bash", "-o", "pipefail", "-c", command, args.gfa], env=env).returncode:
            sys.exit(f"{args.gfa}: its W lines could not be read")
        for part in sorted(Path(folder).glob("out*")):
            with open(part) as rows:
                yield from (row.rstrip("\n") for row in rows)


def is_turn(a, b, below):
    """Whether a walk that leaves the reference by one of two of its ends and lands on the other goes on the other way"""
    return a[:2] == b[:2] and a[1] == 0 and a[3] == b[3] and abs(a[2] - b[2]) >= below


def named_turn(a, b):
    return (a[0], a[3], *sorted((a[2], b[2])))


def read_walks(args, n_runs):
    """What the W lines of a graph say: the pairs of segments, in name order, that they step between only on a detour with
    a gap, and the turns of inversions, each its sequence, side, and two places"""
    on_reference = [(c[4], *c[:3]) for c in awk('$4=="N"&&$6==0', args.index)]
    # the segments the reference's own walks read backwards
    turned_round = {row[1:] for row in over_walks(args, "/^-/", of={c[1] for c in on_reference})}
    places = ("\t".join((*c, "1" if c[0] in turned_round else "0")) for c in on_reference)
    holds = set(n_runs) - {c[0] for c in on_reference}
    beside, turns = set(), []
    for row in over_walks(args, WALKED, places, holds):
        if row.startswith("beside "):
            beside.add(row.removeprefix("beside "))
        else:
            turns.append(row)
    if beside:
        both_ways = beside | {" ".join(pair.split(" ")[::-1]) for pair in beside}
        taken = over_walks(args, TAKEN, (c[0] for c in on_reference), holds, both_ways)
        taken = {tuple(sorted(pair.split(" "))) for pair in taken}
        beside = {tuple(sorted(pair.split(" "))) for pair in beside} - taken
    return beside, turns_of_inversions(turns, args.below) if args.straight_turns else None


def turns_of_inversions(rows, below):
    """The pairs of the turns walks take that are an inversion's, by the rows of WALKED"""
    found, waiting, within, alone, whose = set(), [], (0, 0), collections.defaultdict(set), None
    for row in (*rows, "part"):
        kind, *row = row.split(" ")
        if kind != "turn":
            alone[whose] |= {(of, side, *sorted((left, landed))) for side, of, left, landed, _ in waiting}
            waiting, within = [], (0, 0)
            whose = row[0] if row else whose
            continue
        side, sequence, *numbers = row
        left, landed, *read = map(int, numbers)
        # but for what an inversion within one still open reads
        read = tuple(bp - inner for bp, inner in zip(read, within))
        for at in reversed(range(len(waiting))):
            other, _, before, went, had = waiting[at]
            if other == side:
                continue
            # what lies between the two, as the walk that comes to them reading forward has it
            inner = (left, went) if side == "S" else (went, left)
            outer = (before, landed) if side == "S" else (landed, before)
            forward, backward = (now - then for now, then in zip(read, had))
            if side == "E":
                forward, backward = backward, forward
            if min(inner[1], outer[1]) - max(inner[0], outer[0]) >= below and backward > forward:
                del waiting[at:]
                within = tuple(bp + now - then for bp, now, then in zip(within, read, had))
                found.add(((sequence, side, *sorted((left, landed))), (sequence, other, *sorted((before, went)))))
                break
        else:
            if waiting and waiting[-1][0] != side and abs(waiting[-1][2] - landed) < below:
                waiting.pop()
            elif abs(left - landed) >= below:
                waiting.append((side, sequence, left, landed, read))
    return found.union(*(turns_by_order(turns, below) for turns in alone.values()))


def turns_by_order(turns, below):
    """The pairs of some turns that make an inversion by the order of their places alone"""
    starts = collections.defaultdict(list)
    for sequence, side, low, high in turns:
        if side == "S":
            starts[sequence].append((low, high))
    found = set()
    for sequence, side, low, high in turns:
        for r, z in starts[sequence] if side == "E" else ():
            if low <= r <= high - below and high <= z:
                found.add(((sequence, "E", low, high), (sequence, "S", r, z)))
    return found


def tier_of(path):
    """The tier's segments, by id, its links, and the ids it gives two segments"""
    tier, tier_links, twice = {}, set(), set()
    for row in gzip.open(path, "rt"):
        if row[0] == "#":
            continue
        c = row.rstrip("\n").split("\t")
        if c[3] == "N":
            node = index_node(c)
            if tier.get(c[4], node) != node:
                twice.add(c[4])
            tier[c[4]] = node
        else:
            tier_links.add(index_link(c))
    return tier, tier_links, twice


def check(args, n_runs, pairs_by_gaps, turns_walked, sequences, changes, tier, tier_links):
    """How many segments, links and listed changes the graph has, or a group of its
    sequences, and what is wrong with the tier there"""
    gc.disable()
    segments, links = source_of(args, sequences)
    # n_runs is empty without --drop-n-skips
    # the links between two segments that W lines go between only beside a gap
    ends = {e: name for name, s in segments.items() for e in ((*s[:3], "S"), (*s[:2], s[3], "E"))} if pairs_by_gaps else {}
    beside = {k for k in links if tuple(sorted(str(ends.get(e)) for e in k)) in pairs_by_gaps}
    readings = [gaps_on(segments, n_runs, turned) for turned in ([False] if args.index is None else [False, True])]

    def over(k, gaps):
        """Whether a link skips reference at least half in gaps, or is at a reference base in one and not the reference's own"""
        if joins(k) and k[0][1] == 0:
            return False
        low, high = sorted(k, key=lambda e: e[2])
        if k[0][1] == 0 and jumps(k) and (low[3], high[3]) == ("E", "S"):
            if 2 * in_gaps(gaps, low[0], low[2], high[2]) >= high[2] - low[2]:
                return True
        return any(e[1] == 0 and in_gaps(gaps, e[0], e[2] - (e[3] == "E"), e[2] + (e[3] == "S")) for e in k)

    def settled(answers, kept):
        """Whether something is over a gap, by each reading of the graph: where they differ, as the tier has it"""
        return answers[0] if len(set(answers)) == 1 else not kept

    held = collections.defaultdict(list)
    for sequence, rank, start, stop in tier.values():
        held[sequence, rank].append((start, stop))
    gap_spans, gap_ends = collections.defaultdict(list), set()
    for name in [name for name in n_runs if name in segments and segments[name][1]]:
        sequence, rank, start, stop = segments[name]
        if settled([in_gaps(gaps, sequence, start, stop) > 0 for gaps in readings],
                   any(a < stop and start < b for a, b in held[sequence, rank])):
            del segments[name]
            gap_spans[sequence, rank].append((start, stop))
            gap_ends |= {(sequence, rank, start, "S"), (sequence, rank, stop, "E")}
    over_gap = {k for k in links | tier_links if settled([over(k, gaps) for gaps in readings], k in tier_links)}
    links = {k for k in links if gap_ends.isdisjoint(k) and k not in over_gap}

    def skipped(own, a, b):
        """The size of a change with own bp in place of the reference between two ends: its
        known bases, and nothing where at least half is gaps and own is shorter. By the
        reading of the graph that makes it the least"""
        low, high = sorted((a, b), key=lambda e: (e[2], e[3] == "S"))
        reference = high[2] - low[2]
        if (low[3], high[3]) != ("E", "S"):
            # a turn's haplotype still has what lies between
            return own if args.straight_turns and low[3] == high[3] else max(own, reference)
        gap = max(in_gaps(gaps, low[0], low[2], high[2]) for gaps in readings)
        return 0 if gap and own < reference <= 2 * gap else max(own, reference - gap)

    # turns are held to the inversions, further down
    straight = {k for k in links if args.straight_turns and is_turn(*k, args.below)}
    links -= straight

    runs, run_at = alleles_of(segments, links)
    problems, let_go = collections.defaultdict(list), []

    # the reference an allele hangs from, which it can replace more of than it is long
    hooks = collections.defaultdict(dict)
    for k in links - beside:
        for a, b in (k, k[::-1]):
            if a[1] and not b[1]:
                spans = hooks[id(run_at[a])]
                low, high = spans.get(b[0], (b, b))
                spans[b[0]] = (min(low, b, key=lambda e: (e[2], e[3] == "S")), max(high, b, key=lambda e: (e[2], e[3] == "S")))

    def size(run):
        spans, own = hooks.get(id(run), {}), run[1] - run[0]
        return skipped(own, *next(iter(spans.values()))) if len(spans) == 1 else own

    added, listed_ends = set(), collections.defaultdict(set)
    for at, sequence, start, stop, kind in changes:
        for k in listed_links(sequence, start, stop, kind):
            if k in links:
                problems["the list"].append(f"line {at}: the graph holds {k}")
            added.add(k)
        listed_ends[sequence] |= {start, stop}

    shared = {e[:3] for k in tier_links - added if not joins(k) for e in k}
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
        if any(a < stop and start < b for a, b in gap_spans.get((sequence, rank), ())):
            problems["gaps"].append(f"segment {name} {sequence}:{start}-{stop} holds a run of N")
    tier_turns = {k for k in tier_links if args.straight_turns and is_turn(*k, args.below)} - added
    for k in tier_links - links - added - tier_turns:
        if not (joins(k) and k[0][1] == 0 and k[0][2] in listed_ends[k[0][0]]):
            problems["invented"].append(f"link {k}")
    for k in tier_links:
        if k[0][1] == 0 and 0 < jumps(k) < args.below:
            problems["invented"].append(f"skip of {jumps(k)} bp {k}")
        if k in over_gap or not gap_ends.isdisjoint(k):
            problems["gaps"].append(f"link over N {k}")
    for k in added - tier_links:
        problems["missing"].append(f"listed link {k}")
    for k in links - tier_links:
        if k[0][1] == 0 and jumps(k) >= args.below:
            if skipped(0, *k) < args.below:
                let_go.append(f"skip {k}: {skipped(0, *k)} bp without its N")
            else:
                problems["missing"].append(f"skip {k}")
    for (sequence, rank), spans in held.items():
        spans.sort()
        for (_, stop), (start, _) in zip(spans, spans[1:]):
            if rank == 0 and start < stop:
                problems["invented"].append(f"reference twice at {sequence}:{start}-{stop}")

    # what a tier can lack for the ways it would make
    cuts_ways = any(readings) or args.straight_turns

    # the tier's segments along each sequence, and where a source end lies on one
    lying = collections.defaultdict(list)
    for name, (sequence, rank, start, stop) in tier.items():
        lying[sequence, rank].append((start, stop, name))
    for spans in lying.values():
        spans.sort()

    def place(e):
        """The tier segment a source segment's end lies on, or None"""
        spans = lying.get(e[:2])
        if not spans:
            return None
        if e[3] == "S":
            n = bisect.bisect_right(spans, (e[2], float("inf"))) - 1
            return spans[n][2] if n >= 0 and (e[2] < spans[n][1] or spans[n][0] == spans[n][1]) else None
        n = bisect.bisect_left(spans, (e[2],))
        if n and e[2] <= spans[n - 1][1]:
            return spans[n - 1][2]
        # one of no length ends where it starts
        return spans[n][2] if n < len(spans) and spans[n][0] == spans[n][1] == e[2] else None

    # each end of the tier's segments, and the other end of its segment
    other_side = {(s, r, start, "S"): (s, r, stop, "E") for s, r, start, stop in tier.values()}
    other_side |= {b: a for a, b in other_side.items()}
    out_of = collections.defaultdict(list)
    for k in tier_links:
        for a, b in (k, k[::-1]):
            out_of[a].append(b)

    def is_small(k):
        return 0 < jumps(k) < args.below

    def is_drawn(k):
        """Whether the tier has a link, as a row or inside a segment it merged"""
        return k in tier_links or joins(k) and place(k[0]) is not None and place(k[0]) == place(k[1])

    def near(k):
        """Whether the tier brings a link's two ends within --below of each other"""
        (a, b), goal = map(place, k), k[1]
        # () stands for the goal
        heap = [(abs(k[0][2] - goal[2]), ())] if a == b else []
        sequence, rank, start, stop = tier[a]
        heap += [(k[0][2] - start, (sequence, rank, start, "S")), (stop - k[0][2], (sequence, rank, stop, "E"))]
        heapq.heapify(heap)
        seen = set()
        while heap:
            bp, e = heapq.heappop(heap)
            if bp >= args.below:
                return False
            if e == ():
                return True
            if e in seen:
                continue
            seen.add(e)
            for entered in out_of.get(e, ()):
                # a link to where no segment is counts as invented, above
                if entered not in other_side:
                    continue
                sequence, rank, start, stop = tier[place(entered)]
                if place(entered) == b:
                    heapq.heappush(heap, (bp + abs(entered[2] - goal[2]), ()))
                other = (sequence, rank, stop, "E") if entered[3] == "S" else (sequence, rank, start, "S")
                heapq.heappush(heap, (bp + stop - start, other))
        return False

    def ends_beyond(nodes):
        """The other end of each segment off the reference, by either"""
        ends = {(s, r, start, "S"): (s, r, stop, "E") for s, r, start, stop in nodes if r}
        return ends | {b: a for a, b in ends.items()}

    def is_for_a_gap(own, a, b, by_gap):
        """Whether a way with own bp between two ends on the reference says nothing for a gap,
        or would claim what a turn's haplotype still has"""
        low, high = sorted((a, b), key=lambda e: e[2])
        if args.straight_turns and is_turn(a, b, args.below):
            return own < high[2] - low[2]
        return a[0] == b[0] and a[2] != b[2] and (skipped(own, a, b) == 0 or by_gap and (
            low[3], high[3]) == ("E", "S") and own < high[2] - low[2])

    def in_place(own, a, b, by_gap):
        return (f"{own} bp in place of {a[0]}:{min(a[2], b[2])}-{max(a[2], b[2])}, "
                f"{'round a turn' if a[3] == b[3] else 'beside a gap' if by_gap else 'over N'}")

    # the graph's links off the reference, and those the fold has before it cuts ways over a
    # gap: between what it keeps, but for the small skips it lets go
    leads, kept_leads = collections.defaultdict(list), collections.defaultdict(list)
    beyond = ends_beyond(segments.values())
    for k in links:
        if k[0][1] or k[1][1]:
            stays = None not in map(place, k) and (is_drawn(k) or not is_small(k))
            for a, b in (k, k[::-1]):
                leads[a].append(b)
                if stays:
                    kept_leads[a].append(b)

    def leaves_out_a_gap(one, other, gaps):
        beside = [sorted((one[2], other[2])), sorted((one[3], other[3]))]
        return any(b - a >= args.below and 2 * in_gaps(gaps, one[0], a, b) >= b - a for a, b in beside)

    if args.straight_turns:
        own_turns = {named_turn(*k) for k in straight}
        whole = needed = turns_walked
        if whole is None:
            # by order the fold looks for a partner on the shortest ways alone, so what it has to have is two
            # of the graph's own links
            by_a_way = {named_turn(a, b) for a in list(leads) if a[1] == 0
                        for b, _ in landings(a, leads, beyond, ()) if is_turn(a, b, args.below)}
            whole, needed = (turns_by_order(turns, args.below) for turns in (own_turns | by_a_way, own_turns))
        # one that leaves out a gap beside it would be drawn as an inversion and a deletion
        whole = {turn for pair in whole if not all(leaves_out_a_gap(*pair, gaps) for gaps in readings) for turn in pair}
        needed = {turn for pair in needed if not any(leaves_out_a_gap(*pair, gaps) for gaps in readings) for turn in pair}
        of_tier = {named_turn(*k) for k in tier_turns}
        here = {s[0] for s in segments.values() if s[1] == 0}
        for turn in sorted(of_tier - whole):
            problems["turns"].append(f"{turn} is of no inversion")
        with_listed = of_tier | {named_turn(*k) for k in added if is_turn(*k, args.below)}
        for turn in sorted(turn for turn in needed if turn[0] in here):
            if not any(t[:2] == turn[:2] and abs(t[2] - turn[2]) < args.below and abs(t[3] - turn[3]) < args.below
                       for t in with_listed):
                problems["turns"].append(f"the tier has none near {turn}")

    def link_over_a_gap(k):
        """The way over a gap, if any, that a link would make with what the tier keeps"""
        ways, own = [], 0
        for e in k:
            if e[1]:
                own += abs(beyond[e][2] - e[2])
                ways.append(landings(beyond[e], kept_leads, beyond, beside))
            else:
                ways.append({(e, False): 0})
        found = [(m + n + own, a, b, i or j or k in beside)
                 for (a, i), m in ways[0].items() for (b, j), n in ways[1].items()]
        found = [way for way in found if abs(way[1][2] - way[2][2]) >= args.below and is_for_a_gap(*way)]
        return in_place(*min(found)) if found else None

    def bp_lacking(segment):
        sequence, rank, start, stop = segment
        spans = held.get((sequence, rank), [])
        first = max(0, bisect.bisect_left(spans, (start, 0)) - 1)
        last = bisect.bisect_left(spans, (stop, 0))
        return stop - start - sum(max(0, min(stop, b) - max(start, a)) for a, b in spans[first:last])

    def is_held(segment):
        return bp_lacking(segment) <= 0

    def is_a_change(own, a, b, by_gap):
        """Whether a way with own bp between two places on the reference is a change of --below or more"""
        if a[0] != b[0]:
            return own >= args.below
        return not is_for_a_gap(own, a, b, by_gap) and skipped(own, a, b) >= args.below

    def change_through(e, leads, beyond, link=None, orders=(False, True)):
        """The shortest way through the segment that has an end, by a link of that end or any, that is a change and runs
        through no segment twice: its links"""
        own = abs(e[2] - beyond[e][2])
        for by_turns in orders:
            one = Reach(e, leads, beyond, beside, link, by_turns)
            other = Reach(beyond[e], leads, beyond, beside, None, by_turns)
            found = sorted((m + n + own, a, b) for a, (m, _) in one.landed.items() for b, (n, _) in other.landed.items()
                           if is_a_change(m + n + own, a[0], b[0], a[1] or b[1]))
            for _, a, b in found:
                links = one.way(a) + other.way(b)
                if is_simple(links, beyond):
                    return links
        return None

    def is_simple(links, beyond):
        through = [min(entered, beyond[entered]) for _, entered in links if entered[1]]
        return len(set(through)) == len(through)

    def is_on_a_change(k, leads, beyond):
        a, b = k if k[0][1] else k[::-1]
        return change_through(a, leads, beyond, b) is not None

    def is_on_a_longer_change(k, leads, beyond):
        """Whether a way through a link and any one other segment is a change. It can have what the shortest way would
        claim as lost. The longest is intractable to find, so where only this finds one a tier is right with the link and
        without it"""
        a, b = k if k[0][1] else k[::-1]
        sides = Reach(a, leads, beyond, beside, b), Reach(beyond[a], leads, beyond, beside)
        for one, other in (sides, sides[::-1]):
            for state in filter(one.came.get, one.came):
                on, to = Reach(state[0], leads, beyond, beside), one.way_to(state)
                for p, q in itertools.product(on.landed, other.landed):
                    links = [*to, *on.way(p), *other.way(q)]
                    own = abs(a[2] - beyond[a][2]) + sum(abs(e[2] - beyond[e][2]) for _, e in links if e[1])
                    if is_a_change(own, p[0], q[0], state[1] or p[1] or q[1]) and is_simple(links, beyond):
                        return True
        return False

    def change_of(run):
        """A change that runs through some segment of an allele that the tier lacks, by the ways that change sequence the
        fewest times, as the fold looks for one. Where nothing leads on from a segment but along the allele, it is its
        neighbour's"""
        sequence, rank = run_of[id(run)]
        parts = sorted(spans_in[id(run)], key=lambda part: part[0] - part[1])
        parts = [part for part in parts if not is_held((sequence, rank, *part))]
        for start, stop in sorted(parts, key=lambda part: part not in (parts[0], min(parts), max(parts)))[:200]:
            ends = (sequence, rank, start, "S"), (sequence, rank, stop, "E")
            if any(run_at.get(b) is not run for e in ends for b in leads.get(e, ())):
                links = change_through(ends[0], leads, beyond, orders=(True,))
                if links:
                    return links
        return None

    def way_back(e):
        """The links by which the fold leads an end back to the reference: the way that changes sequence the fewest times,
        then the shortest"""
        came, count, heap = {}, itertools.count(1), [((0, 0, 0), 0, e, None)]
        while heap:
            (turned, bp, steps), _, e, last = heapq.heappop(heap)
            if e in came:
                continue
            came[e] = last
            if e[1] == 0:
                links = []
                while came[e]:
                    links.append(came[e])
                    e = came[e][0]
                return links
            for b in leads.get(e, ()):
                along = b[1] == 0 or joins((min(e, b), max(e, b)))
                on = b if b[1] == 0 else beyond[b]
                heapq.heappush(heap, ((turned + (not along), bp + abs(on[2] - b[2]), steps + 1), next(count), on, (e, b)))
        return []

    def ways_of_alleles():
        """The links by which a long allele that the tier holds comes back to the reference, and those of a change through
        its outermost and its longest segment"""
        links = set()
        for (sequence, rank), run in runs:
            if rank and size(run) >= args.below and is_held((sequence, rank, *run)):
                parts = spans_in[id(run)]
                for start, stop in {min(parts), max(parts), max(parts, key=lambda part: part[1] - part[0])}:
                    change = change_through((sequence, rank, start, "S"), leads, beyond, orders=(True,))
                    links |= {(min(k), max(k)) for k in change or ()}
                for side, outward in (("S", 1), ("E", -1)):
                    for start, stop in sorted(spans_in[id(run)], key=lambda part: outward * part[side == "E"]):
                        way = way_back((sequence, rank, start if side == "S" else stop, side))
                        if way:
                            links |= {(min(k), max(k)) for k in way}
                            break
        return links

    def idle(e, b, by_gap):
        """A link of the shortest way in the tier between two places that no change runs through, nor what the tier keeps
        needs: with none, the way stays, since each of its links is a true change's"""
        for k in Reach(e, off_reference, tier_beyond, beside).way((b, by_gap)):
            if (min(k), max(k)) not in needed_links and not joins((min(k), max(k))) and not any(
                    on(k, off_reference, tier_beyond) for on in (is_on_a_change, is_on_a_longer_change)):
                return k
        return None

    spans_in, run_of = collections.defaultdict(list), {}
    for sequence, rank, start, stop in segments.values() if cuts_ways else ():
        if rank:
            run = id(run_at[sequence, rank, start, "S"])
            spans_in[run].append((start, stop))
            run_of[run] = sequence, rank
    tier_beyond = ends_beyond(tier.values())
    off_reference = {a: [b for b in bs if a[1] or b[1]] for a, bs in out_of.items()}
    needed_links = ways_of_alleles() if cuts_ways else set()

    # a way over a gap, or round a turn, in the tier itself
    for e in [e for e in out_of if e[1] == 0 and e[3] == "E"] if any(readings) else ():
        for (b, by_gap), own in landings(e, out_of, tier_beyond, beside).items():
            if e[0] == b[0] and b[3] == "S" and b[2] - e[2] >= args.below and own < b[2] - e[2] and (by_gap or all(
                    b[2] - e[2] <= 2 * in_gaps(gaps, e[0], e[2], b[2]) for gaps in readings)) and idle(e, b, by_gap):
                problems["gaps"].append(f"{own} bp {'beside a gap' if by_gap else 'over N'} in place of {e[0]}:{e[2]}-{b[2]}, "
                                        f"by {idle(e, b, by_gap)} for no change")

    for a in [a for a in off_reference if a[1] == 0] if args.straight_turns else ():
        for (b, by_gap), own in landings(a, off_reference, tier_beyond, beside).items():
            if a[2] < b[2] and is_turn(a, b, args.below) and own < b[2] - a[2] and idle(a, b, by_gap):
                problems["turns"].append(f"{own} bp of alleles lead from {a} to {b}, by {idle(a, b, by_gap)} for no change")

    for k in links - tier_links:
        # skips along the reference are looked at above, and the reference brings
        # the ends of a small one that near
        along_reference = k[0][1] == 0 and jumps(k)
        if along_reference or None in (place(k[0]), place(k[1])) or is_drawn(k) or is_small(k) and near(k):
            continue
        by = cuts_ways and link_over_a_gap(k)
        if by and not is_on_a_change(k, kept_leads, beyond):
            let_go.append(f"link {k}: {by}")
        elif is_small(k) and k not in needed_links and not is_on_a_change(k, kept_leads, beyond):
            let_go.append(f"link {k}: skips {jumps(k)} bp for no change")
        else:
            problems["missing"].append(f"link {k}")

    # the ends of segments off the reference that a walk along the tier's links leads
    # from to it, going into each segment by one end and out by the other
    reaches = {a for a, bs in out_of.items() if a[1] and any(b[1] == 0 for b in bs)}
    ahead = list(reaches)
    while ahead:
        for before in out_of.get(other_side.get(ahead.pop()), ()):
            if before[1] and before not in reaches:
                reaches.add(before)
                ahead.append(before)
    outward = {"S": lambda e: -e[2], "E": lambda e: e[2]}
    furthest = {}
    for e in reaches & run_at.keys():
        key = id(run_at[e]), e[3]
        furthest[key] = max(furthest.get(key, -float("inf")), outward[e[3]](e))
    ends_of = collections.defaultdict(list)
    for e, run in run_at.items():
        if e[1] and size(run) >= args.below and outward[e[3]](e) > furthest.get((id(run), e[3]), -float("inf")):
            ends_of[id(run), e[3]].append(e)
    for ends in ends_of.values():
        # each end is further out than any with a way in the tier
        for e in sorted(filter(place, ends), key=outward[ends[0][3]], reverse=True):
            if landings(e, leads, beyond, ()):
                problems["missing"].append(f"the way to the reference from {e}")
                break
    whole_starts = {(sequence, start) for sequence, rank, start, _ in segments.values() if rank == 0}
    for sequence, cuts in listed_ends.items():
        for at in cuts:
            k = ((sequence, 0, at, "E"), (sequence, 0, at, "S"))
            if (sequence, at) not in whole_starts and k not in tier_links:
                problems["missing"].append(f"link {k}, where a listed change cuts the reference")

    for (sequence, rank), run in runs:
        start, stop = run
        if is_held((sequence, rank, start, stop)):
            continue
        spans = list(hooks.get(id(run), {}).values())
        round_a_turn = args.straight_turns and len(spans) == 1 and is_turn(*spans[0], args.below)
        what = f"{'allele' if rank else 'reference'} {sequence}:{start}-{stop}, {size(run)} bp"
        if rank and size(run) < args.below and not round_a_turn:
            if len(spans) == 1 and spans[0][1][2] - spans[0][0][2] >= args.below:
                let_go.append(f"{what} without N, over {spans[0][1][2] - spans[0][0][2]} bp")
        elif rank and cuts_ways and not change_of(run):
            let_go.append(f"{what}: on no way that is a change")
        else:
            problems["missing"].append(what)
    for a, b, bp, own, by_gap in routes_missing(segments, links, is_held, is_drawn, args.below, skipped, beside):
        what = f"route {a[0]}:{a[2]} to {b[0]}:{b[2]}, {abs(a[2] - b[2])} bp"
        if is_a_change(own, a, b, by_gap):
            problems["missing"].append(what)
        else:
            let_go.append(f"{what}: {own} bp in place of it says nothing")
    return (len(segments), len(links), len(changes)), dict(problems), sorted(set(let_go))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("tier")
    parser.add_argument("gfa")
    parser.add_argument("--below", type=int, required=True)
    parser.add_argument("--index")
    parser.add_argument("--add")
    parser.add_argument("--drop-n-skips", action="store_true")
    parser.add_argument("--straight-turns", action="store_true")
    parser.add_argument("--let-go", metavar="FILE")
    parser.add_argument("--jobs", type=int, default=4)
    args = parser.parse_args()
    n_runs = collections.defaultdict(list)
    for name, start, stop in awk(N_RUNS, args.gfa) if args.drop_n_skips else ():
        n_runs[name].append((int(start), int(stop)))
    changes, unsourced = read_list(args.add) if args.add else ([], [])
    failed = bool(unsourced)
    for problem in unsourced:
        print(f"FAIL the list: {problem}")
    tier, tier_links, twice = tier_of(args.tier)
    if args.index:
        sequences = sequences_of(args.index)
        for at, sequence, *_ in changes:
            if sequence not in sequences:
                failed = True
                print(f"FAIL the list: line {at}: the graph has no sequence {sequence}")
        with ProcessPoolExecutor(args.jobs) as pool:
            groups = groups_of(args, pool, sequences, changes, tier, tier_links)
            print(f"groups of sequences that links join: {len(groups)}", flush=True)
            pairs_by_gaps, walked = read_walks(args, n_runs) if n_runs or args.straight_turns else (set(), None)
            results = list(pool.map(partial(check, args, n_runs, pairs_by_gaps, walked), *zip(*groups)))
    else:
        results = [check(args, n_runs, set(), None, None, changes, tier, tier_links)]
    segments, links, listed = map(sum, zip(*(counts for counts, *_ in results)))
    problems = collections.defaultdict(list)
    for name in twice:
        problems["invented"].append(f"segment {name} at two places")
    let_go = [line for *_, lines in results for line in lines]
    if args.let_go:
        with open(args.let_go, "w") as out:
            out.writelines(f"{line}\n" for line in let_go)
    for _, by_kind, _ in results:
        for kind, found in by_kind.items():
            problems[kind] += found
    print(f"{'FAIL' if problems else 'ok  '} whole graph: {segments} segments, {links} links, {listed} listed")
    for kind, found in sorted(problems.items()):
        print(f"  {kind}: {len(found)}; " + "; ".join(sorted(found)[:3]))
    if let_go:
        print(f"  not in the tier for a gap or a turn, so not missing: {len(let_go)}")
    sys.exit(failed or bool(problems))


if __name__ == "__main__":
    main()

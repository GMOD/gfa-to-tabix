#!/usr/bin/env python3
"""check-lines.py WALKS.walks.gz EVENTS.events.gz [--seqs SEQ,SEQ] [--procs N] [--show N]

Checks the `changes` and `lines` units of an events file against the walk file it was made
from, by docs/events-format.md and docs/walks-format.md alone: it shares no code with
gfa-to-tabix's writer. It reads every walk row of the walk file, tiles and detail units,
works out each row of both units from them, and compares the text: each line and part of a line,
each change it takes with its place, strands and own bp, what was folded away and where, and the
missing bases and N between two lines. What disagrees is printed under one of these names:

  header    floor:i: and apart:i: are there, nRuns:i: is the walk file's, walks:Z: is its hash
  units     each sequence has a changes unit and a lines unit, after its others
  changes   the rows of a changes unit, as places: one missing, one too many, or their order
  line      a row of a lines unit is missing or is one too many
  taken     the changes a row takes
  folded    where a row says something was folded away, and the bp
  place     where a row starts and ends, on the contig and on the reference
  break     missingBp and nBp
  order     the rows are right and their order is not
  walks     the walk file breaks one of its own rules

It takes a sequence at a time, so it needs memory for the changes of the largest: under 1 GB
in each process on the HPRC file. --seqs names those to check, all by default. The container
and the other units are check-events.py's to check. Exits 1 on any disagreement.

A line has far too many small changes to hold here. A process that reads a tile adds up those
that no rule could keep, and hands on the rest one by one, among them the first and last in it between two
ends of runs, which can be the one beside a place where a fold cuts. Which those are depends on where the
line's runs start and end, and for that it takes the events file's word. Every turn is handed on
from the walk file, so a file that is wrong about its runs has other changes than the walk file,
and fails."""
import argparse
import gzip
import sys
from array import array
from bisect import bisect_left, bisect_right, insort
from collections import defaultdict
from multiprocessing import get_context

Pool = get_context("fork").Pool
COLUMNS = ("path fragStart start end missingBp nBp leadBp tailBp enterPos strand exitPos "
           "changes foldedAt foldedAdded foldedSkipped").split()
NAMES = {"path": "line", "missingBp": "break", "nBp": "break", "changes": "taken",
         "foldedAt": "folded", "foldedAdded": "folded", "foldedSkipped": "folded"}
SHARED = {}


def fnv(data):
    h = 0xCBF29CE484222325
    for b in data:
        h = ((h ^ b) * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    return "%016x" % h


class File:
    def __init__(self, path):
        self.path = path
        with open(path + ".idx", "rb") as f:
            self.directory = f.read()
        lines = [line.split("\t") for line in self.directory.decode().splitlines()]
        self.sequences = [(c[0], int(c[1]), int(c[2])) for c in lines if c[0][0] != "#"]
        head = next(c for c in lines if c[0] == "#header")
        self.header = self.unit(int(head[1]), int(head[2])).splitlines()
        self.tags = [dict((t[:t.index(":")], t) for t in c[1:]) for c in (lines[0], self.header[0].split("\t"))]

    def unit(self, offset, length):
        with open(self.path, "rb") as f:
            f.seek(offset)
            return gzip.decompress(f.read(length)).decode()

    def table(self, offset, length):
        return [line.split("\t")[2:] for line in self.unit(offset, length).splitlines()[1:]]

    def rows(self, entry):
        return self.unit(int(entry[4]), int(entry[5])).splitlines()[1:]


def flip(strand):
    return "-" if strand == "+" else "+"


def one_way(leave, ls, rejoin, rs, own):
    """A change the way round the file states it, and whether that is the other way."""
    given, turned = (leave, ls, rejoin, rs), (rejoin, flip(rs), leave, flip(ls))
    return (*min(given, turned), own), turned < given


class Holes:
    """Places with the holes before them taken out."""

    def __init__(self, holes):
        self.holes = sorted(holes)

    def out(self, at):
        return at - sum(min(at, end) - start for start, end in self.holes if start < at) if self.holes else at


# What the events file says


def said(changes, rows, holes):
    """The runs a row is held to, by path: its start and end on the contig, then every run's start and end
    in order, and the starts and the ends of those of each strand, of the row and of each other that a
    reader can join to it. Rows that make no sense are left out: the comparison of the text finds them."""
    places, leave = [], 0
    for row in changes:
        try:
            step, strands, on, _ = row.split("\t")
            leave += int(step)
            places.append((leave, strands[0], leave + int(on), strands[1]))
        except (ValueError, IndexError):
            places.append((0, "+", 0, "+"))
    out = defaultdict(list)
    for row in rows:
        c = row.split("\t")
        try:
            at, strand, last = int(c[8]), c[9], int(c[10])
            runs, begun, number = [], holes.out(at), 0
            before = begun
            for item in [] if c[11] == "." else map(int, c[11].split(",")):
                number += item // 2
                leave, ls, rejoin, rs = places[number]
                if item % 2:
                    leave, ls, rejoin, rs = rejoin, flip(rs), leave, flip(ls)
                leave, rejoin = holes.out(leave), holes.out(rejoin)
                if rs != strand or (rejoin < leave if rs == "+" else rejoin > leave):
                    runs.append((strand, *sorted((begun, leave))))
                    begun, strand = rejoin, rs
            runs.append((strand, *sorted((begun, holes.out(last)))))
            out[c[0]].append((int(c[2]), int(c[3]), c[4:6], runs, (int(c[8]), c[9]), (last, strand)))
        except (ValueError, IndexError):
            continue
    joins = lambda a, b: "." not in b[2] and can_join(a[5], map(int, b[2]), b[4])
    return {path: [row for held in joinable(sorted(rows, key=lambda row: row[:2]), joins)
                   for row in together(held)] for path, rows in out.items()}


def can_join(left, missing, entered):
    """Whether a reader can join two rows, by where the first leaves the reference and on which strand,
    the bases missing and N between, and where the second comes on to it."""
    (leave, ls), (bases, n), (rejoin, rs) = left, missing, entered
    further = ls == rs and (rejoin > leave if rs == "+" else rejoin < leave)
    return not n and not (bases and further)


def joinable(rows, joins):
    """Rows in order, as lists of those that a reader can join: a row goes with the one before it where
    `joins` says so of the two."""
    out = []
    for row in rows:
        if out and joins(out[-1][-1], row):
            out[-1].append(row)
        else:
            out.append([row])
    return out


def together(rows):
    runs = [run for row in rows for run in row[3]]
    held = [sorted(run[side] for run in runs if run[0] == way) for side in (1, 2) for way in "+-"]
    marks = sorted(place for run in runs for place in run[1:])
    return [(*row[:2], marks, held[:2], held[2:]) for row in rows]


# The walk file


def handles(column, last):
    out = []
    if column != ".":
        for token in map(int, column.split(",")):
            last += token // 2
            out.append((last, token % 2))
    return out, last


def read_tile(task):
    """A tile's pieces, with those of its detail units: (path, fragStart, piece, start on the contig,
    changes), packed as `piece` gives them."""
    units = task
    file, holes = SHARED["walks"], SHARED["holes"]
    out, starts, place = [], [], {}
    for k, entry in enumerate(units):
        rows = [line.split("\t") for line in file.rows(entry)]
        if k == 0:
            nodes = []
            for c in rows:
                if c[3] == "ref":
                    at = int(c[6])
                    for (node, turned), bp in zip(handles(c[9], 0)[0], map(int, c[10].split(","))):
                        nodes.append((at, at + bp, node, turned))
                        at += bp
            nodes.sort()
            starts = [(a, b, holes.out(a), holes.out(b)) for a, b, _, _ in nodes]
            place = {node: (i, turned) for i, (_, _, node, turned) in enumerate(nodes)}
        lengths, last, routes = {}, 0, []
        for c in rows:
            if c[3] == "nodes":
                node = 0
                for step, bp in zip(map(int, c[4].split(",")), map(int, c[5].split(","))):
                    node += step
                    lengths[node] = bp
            elif c[3] == "route":
                entry, last = handles(c[4], last)
                inside, last = handles(c[5], last)
                exit_, last = handles(c[6], last)
                own = sum(lengths[node] for node, _ in inside)
                back = [[(node, 1 - turned) for node, turned in end] for end in (exit_, entry)]
                for a, b in ((entry, exit_), back):
                    routes.append(route(a, b, own, len(inside), starts, place))
        for c in rows:
            if c[3] == "walk":
                out.append((c[4], int(c[5]), int(c[7]), int(c[6]), piece(c, routes, starts, place)))
    return out


def route(entry, exit_, own, steps, starts, place):
    """A route taken one way: (where it leaves the reference and rejoins it with holes taken out, its own
    bp, the bp it skips, whether it goes on the same way, then the two places and strands as they
    are, the positions of its two ends among the tile's nodes, and its steps)."""
    ends = [None, None]
    for k, end in enumerate((entry, exit_)):
        if end:
            i, turned = place[end[0][0]]
            back = end[0][1] != turned
            # it leaves at the end of a node read forward, and rejoins at the start of one
            side = int(back == (k == 1))
            ends[k] = (starts[i][side], back, starts[i][side + 2], i)
    if None in ends:
        return ends, own, steps
    (leave, lb, lx, i), (rejoin, rb, rx, j) = ends
    skips = lx - rx if lb else rx - lx
    return lx, rx, own, skips, lb == rb and skips >= 0, (leave, int(lb), rejoin, int(rb), own), i, j, steps


def piece(c, routes, starts, place):
    """A walk row as numbers: its own bp before the reference, where it comes on to it and its strand, 1
    against, then for each change handed on the bp added and skipped by those before it that are
    not, where it leaves and which way, where it rejoins and which way, and its own bp. Last the bp
    added and skipped since, where it goes off the reference and its own bp after."""
    floor, apart = SHARED["floor"], SHARED["apart"]
    first, turned = divmod(int(c[9]), 2)
    left = int(c[8])
    on, forward = place[first]
    back = turned != forward
    tokens = [] if c[10] == "." else list(map(int, c[10].split(",")))
    lead = tail = number = 0
    begin = 0
    if tokens:
        held = routes[2 * (tokens[0] // 2) + tokens[0] % 2]
        if len(held) == 3 and held[0][0] is None:
            lead, begin, number = held[1], 1, tokens[0] // 2
            left -= held[2]
    marks, run_starts, run_ends = runs_at(c[4], int(c[6]))
    out = array("q", (lead, starts[on][int(back)], int(back)))
    at = starts[on][int(back) + 2]
    # the group so far: its changes, what they add and skip, how far it reaches, and whether it may be
    # left out for all that this piece can tell. Then what was left out since the last handed on
    group, adds, skips, low, high, small = [], 0, 0, 0, 0, False
    added = skipped = 0
    # no run starts or ends between these, and whether another run of this strand lies there
    after, before, shared = 1, 0, False
    end = None
    # the last group left out, where it can yet be the last before a place where a fold cuts, which takes
    # another run of the strand
    waiting = None

    def hand_on(changes):
        nonlocal added, skipped
        for change in changes:
            out.extend((added, skipped, *change))
            added = skipped = 0

    def release(changes=()):
        nonlocal waiting
        if waiting:
            hand_on(waiting[0])
        waiting = None
        hand_on(changes)

    def close():
        nonlocal added, skipped, after, before, shared, waiting
        if small and adds < floor and skips < floor:
            if not (after <= low - apart and high + apart <= before):
                release()
                k = bisect_right(marks, low - apart)
                after = marks[k - 1] if k else -(1 << 60)
                before = marks[k] if k < len(marks) else 1 << 60
                shared = bisect_right(run_starts[back], after) - bisect_right(run_ends[back], after) > 1
            if high + apart <= before and not shared:
                if len(run_starts[back]) < 2:
                    added += adds
                    skipped += skips
                elif waiting is None:
                    waiting = group, 0, 0
                else:
                    changes, a, b = waiting
                    if a or b:
                        added += a
                        skipped += b
                    else:
                        hand_on(changes)
                    waiting = group, adds, skips
                return
        release(group)

    for k in range(begin, len(tokens)):
        token = tokens[k]
        number += token >> 1
        held = routes[2 * number + (token & 1)]
        if len(held) == 3:
            (leaves, rejoins), own, steps = held
            assert k == len(tokens) - 1 and rejoins is None, c[:10]
            left -= abs(leaves[3] - on) + 1 + steps
            assert left == 0 and leaves[1] == back and (leaves[3] <= on if back else leaves[3] >= on), c[:10]
            end, tail = leaves, own
            break
        lx, rx, own, skip, plain, change, i, j, steps = held
        read = at - lx if back else lx - at
        assert read > 0 and change[1] == back, c[:10]
        left -= (on - i if back else i - on) + 1 + steps
        on = j
        if not own and not skip and plain:
            continue
        if read >= apart or not plain or not group:
            if group:
                close()
            group, adds, skips = [change], own, skip
            low, high = (rx, lx) if back else (lx, rx)
            small = plain and read >= apart
        else:
            group.append(change)
            adds += own
            skips += skip
            if back:
                low = rx
            else:
                high = rx
        at = rx
        if not plain:
            close()
            release()
            group = []
            back = change[3] == 1
            # another strand has other runs
            after, before = 1, 0
    if end is None:
        i = on - left + 1 if back else on + left - 1
        assert left > 0 and 0 <= i < len(starts), c[:10]
        side = int(not back)
        end = (starts[i][side], back, starts[i][side + 2])
    if group:
        # what the next piece reads can be of the same group
        small = small and abs(end[2] - at) >= apart
        close()
    release()
    out.extend((added, skipped, end[0], tail))
    return out


def runs_at(path, at):
    """The runs of the row that the events file has of this part of the contig."""
    rows = SHARED["said"].get(path, ())
    k = bisect_right(rows, at, key=lambda row: row[0]) - 1
    return rows[k][2:] if k >= 0 else ([], [[], []], [[], []])


def read_bin(entry):
    """The departure records that go from a row to the contig's next."""
    wanted = SHARED["breaks"]
    out = []
    for line in SHARED["walks"].rows(entry):
        c = line.split("\t")
        if c[3] == "departure" and (c[4], int(c[5])) in wanted:
            n = next((int(tag[6:]) for tag in c[15:] if tag.startswith("nBp:i:")), 0)
            out.append(((c[4], int(c[5])), (int(c[6]), int(c[8]), c[9], int(c[11]), c[12]), int(c[7]), n))
    return out


# The rows, from the pieces


class Row:
    """A line on one sequence, or a part of one, from its pieces."""

    def __init__(self, path, pieces, holes, faults):
        self.path, self.frag, self.start = path, pieces[0][0], pieces[0][2]
        at, strand, place = self.start, 0, 0
        # (added and skipped before it, leave, strand, rejoin, strand, own), 1 for against
        changes, added, skipped, own = [], 0, 0, 0
        for k, (_, number, start, packed) in enumerate(pieces):
            if start != at:
                faults["walks"].append(f"{path} piece {number} starts at {start} and not {at}")
                at = start
            lead, enter, way = packed[:3]
            more, less, off, tail = packed[-4:]
            if k == 0:
                self.lead, self.enter, self.way = lead, enter, way
            else:
                own += lead
                if own or way != strand or holes.out(enter) != holes.out(place):
                    changes.append((added, skipped, place, strand, enter, way, own))
                    added = skipped = 0
            at += lead
            place, strand = enter, way
            for i in range(3, len(packed) - 4, 7):
                a, s, leave, ls, rejoin, rs, bp = packed[i:i + 7]
                changes.append((added + a, skipped + s, leave, ls, rejoin, rs, bp))
                at += abs(holes.out(leave) - holes.out(place)) + a - s + bp
                added = skipped = 0
                place, strand = rejoin, rs
            added, skipped = added + more, skipped + less
            at += abs(holes.out(off) - holes.out(place)) + more - less + tail
            place, own = off, tail
        self.end, self.tail, self.exit, self.last = at, own, place, strand
        self.given, self.added, self.skipped = changes, added, skipped

    def runs(self, out, first_change):
        """Its runs, as (first change of it, one past its last, start, end, strand), a change that turns or
        jumps back between two of them. Its changes are numbered from `first_change`."""
        runs, first, begun, way = [], 0, out(self.enter), self.way
        for k, (_, _, leave, ls, rejoin, rs, _) in enumerate(self.given):
            a, b = out(leave), out(rejoin)
            if ls != rs or (b > a if rs else b < a):
                runs.append((first, k, *sorted((begun, a)), way))
                first, begun, way = k + 1, b, rs
        runs.append((first, len(self.given), *sorted((begun, out(self.exit))), way))
        return [(a + first_change, b + first_change, *run) for a, b, *run in runs]

    @staticmethod
    def keep(rows, holes):
        """Which changes the rule keeps of rows that a reader can join, in the contig's order."""
        floor, apart, out = SHARED["floor"], SHARED["apart"], holes.out
        changes, runs = [], []
        for row in rows:
            runs += row.runs(out, len(changes))
            changes += row.given
        marks = sorted(place for run in runs for place in run[2:4])
        starts, ends = ([sorted(run[side] for run in runs if run[4] == way) for way in (0, 1)] for side in (2, 3))
        kept = [True] * len(changes)
        groups = []
        for first, last, _, _, way in runs:
            held = []
            groups.append(held)
            k = first
            while k < last:
                n, adds, skips, places = k, 0, 0, []
                while True:
                    leave, rejoin = out(changes[n][2]), out(changes[n][4])
                    places += [leave, rejoin]
                    adds += changes[n][6]
                    skips += abs(rejoin - leave)
                    n += 1
                    # what was added up in the walk file's rows is no part of a group
                    if n == last or changes[n][0] or changes[n][1] or abs(out(changes[n][2]) - rejoin) >= apart:
                        break
                low, high = min(places), max(places)
                near = bisect_left(marks, high + apart) > bisect_right(marks, low - apart)
                # runs that start below its upper end and stop above its lower: the run itself is one
                over = bisect_left(starts[way], high) - bisect_right(ends[way], low)
                if not (adds >= floor or skips >= floor or near or over > 1):
                    kept[k:n] = [False] * (n - k)
                # where the run reaches it and where it leaves it, as places that rise the way the run goes
                held.append((k, n, *((-high, -low) if way else (low, high))))
                k = n
        # the group beside each place where a fold can cut the run: the last before one where an earlier
        # run of the strand stopped, and the first after one where a later one begins
        for order, later in ((range(len(runs)), False), (range(len(runs) - 1, -1, -1), True)):
            seen = [[], []]
            for r in order:
                _, _, start, stop, way = runs[r]
                begins, stops = (-stop, -start) if way else (start, stop)
                held = groups[r]
                for place in seen[way][bisect_right(seen[way], begins) : bisect_left(seen[way], stops)]:
                    if later:
                        k = bisect_right(held, place, key=lambda g: g[3])
                    else:
                        k = bisect_left(held, place, key=lambda g: g[2]) - 1
                    if 0 <= k < len(held):
                        kept[held[k][0] : held[k][1]] = [True] * (held[k][1] - held[k][0])
                insort(seen[way], begins if later else stops)
        at = 0
        for row in rows:
            row.fold(kept[at : at + len(row.given)], out)
            at += len(row.given)

    def fold(self, kept, out):
        """What the row says: its changes that are kept, and what the rest add and skip."""
        self.changes, self.folded = [], []
        more = less = 0

        def fold():
            if more or less:
                self.folded.append((len(self.changes), more, less))

        for keep, (a, s, leave, ls, rejoin, rs, own) in zip(kept, self.given):
            more, less = more + a, less + s
            if keep:
                fold()
                more = less = 0
                self.changes.append(one_way(leave, "+-"[ls], rejoin, "+-"[rs], own))
            else:
                more, less = more + own, less + abs(out(rejoin) - out(leave))
        more, less = more + self.added, less + self.skipped
        fold()

    def text(self, numbers, missing):
        items, last = [], 0
        for change, turned in self.changes:
            number = numbers[change]
            items.append(2 * (number - last) + turned)
            last = number
        places = [f[0] for f in self.folded]
        steps = [b - a for a, b in zip([0] + places, places)]
        some = lambda held: ",".join(map(str, held)) or "."
        return "\t".join(map(str, (
            self.path, self.frag, self.start, self.end, *missing, self.lead, self.tail, self.enter, "+-"[self.way],
            self.exit, some(items), some(steps), some(f[1] for f in self.folded), some(f[2] for f in self.folded))))


def rows_of(pieces, holes, faults):
    """The rows of a sequence, in order of path and place on the contig."""
    rows = []
    for path in sorted(pieces):
        part = []
        for piece in sorted(pieces.pop(path), key=lambda p: p[:2]):
            if part and part[-1][0] == piece[0] and part[-1][1] + 1 == piece[1]:
                part.append(piece)
                continue
            if part:
                rows.append(Row(path, part, holes, faults))
            part = [piece]
        rows.append(Row(path, part, holes, faults))
    return rows


def breaks_of(rows):
    """For each row but a contig's first, what a record from the row before to it states: the key it
    is found by, then its own bp, leave and rejoin."""
    out = {}
    for before, row in zip(rows, rows[1:]):
        if before.path == row.path:
            leaves = before.end - before.tail
            out[row.path, row.start] = (row.path, leaves), (
                row.start + row.lead - leaves, before.exit, "+-"[before.last], row.enter, "+-"[row.way])
    return out


def compare(name, given, wanted, taken, faults):
    """The rows of the lines unit: those of the file and those wanted, and each row's changes in words."""
    key = lambda row: tuple(row.split("\t")[:1] + row.split("\t")[2:3])
    held = defaultdict(list)
    for row in given:
        held[key(row)].append(row)
    good = True
    for row in wanted:
        found = held.get(key(row))
        if not found:
            good = False
            faults["line"].append(f"{name}: no row of {' from '.join(key(row))}")
            continue
        other = found.pop()
        if other == row:
            continue
        good = False
        a, b = other.split("\t"), row.split("\t")
        if len(a) != len(b):
            faults["line"].append(f"{name}: {a[0]} from {a[2]} has {len(a)} columns")
            continue
        for column, x, y in zip(COLUMNS, a, b):
            if x != y:
                x, y = x.split(","), y.split(",")
                i = next((i for i, (p, q) in enumerate(zip(x, y)) if p != q), min(len(x), len(y)))
                more = ""
                if column == "changes":
                    change = taken[key(row)]
                    more = f". Change {i + 1} is {change[i][0] if i < len(change) else 'none'} by the walk file"
                faults[NAMES.get(column, "place")].append(
                    f"{name}: {b[0]} from {b[2]}: {column} item {i + 1} of {len(x)} is {x[i:i + 1]}, and by the walk "
                    f"file {y[i:i + 1]} of {len(y)}{more}")
    for (path, start), rows in held.items():
        if rows:
            good = False
            faults["line"].append(f"{name}: {len(rows)} rows of {path} from {start} are not wanted")
    if good and given != wanted:
        faults["order"].append(f"{name}: the rows of the lines unit are right and their order is not")


def check(walks, events, name, procs, faults):
    holes = Holes([(int(c[2]), int(c[3])) for c in (line.split("\t") for line in walks.header) if c[:2] == ["#hole", name]])
    entries = events.table(*next(s[1:] for s in events.sequences if s[0] == name))
    kinds = [entry[2] for entry in entries]
    if kinds[-2:] != ["changes", "lines"] or kinds.count("changes") + kinds.count("lines") != 2:
        faults["units"].append(f"{name} has the units {kinds}")
        return None
    changes, lines = events.rows(entries[-2]), events.rows(entries[-1])
    SHARED.update(walks=walks, holes=holes, said=said(changes, lines, holes))
    units = walks.table(*next(s[1:] for s in walks.sequences if s[0] == name))
    details = defaultdict(list)
    for entry in units:
        if entry[2] == "detail":
            details[entry[3].split(":")[0]].append(entry)
    tiles = [[entry, *details[entry[3]]] for entry in units if entry[2] == "tile"]
    pieces = defaultdict(list)
    with Pool(procs) as pool:
        for held in pool.imap_unordered(read_tile, tiles):
            for path, *piece in held:
                pieces[path].append(tuple(piece))
    rows = rows_of(pieces, holes, faults)
    breaks = breaks_of(rows)
    SHARED["breaks"] = {key for key, _ in breaks.values()}
    records = {}
    with Pool(procs) as pool:
        for held in pool.imap_unordered(read_bin, [entry for entry in units if entry[2] == "departures"]):
            for key, *record in held:
                records[key] = record

    def joins(a, b):
        if (b.path, b.start) not in breaks:
            return False
        missing = records.get(breaks[b.path, b.start][0], (None, 0, 0))[1:]
        return can_join((a.exit, "+-"[a.last]), missing, (b.enter, "+-"[b.way]))

    for held in joinable(rows, joins):
        Row.keep(held, holes)
    distinct = sorted({change for row in rows for change, _ in row.changes})
    numbers = {change: k for k, change in enumerate(distinct)}
    wanted, last = [], 0
    for leave, ls, rejoin, rs, own in distinct:
        wanted.append(f"{leave - last}\t{ls}{rs}\t{rejoin - leave}\t{own}")
        last = leave
    if wanted != changes:
        # as places, since each row is stated from the one before
        def placed(rows):
            out, at = [], 0
            for row in rows:
                c = row.split("\t")
                at += int(c[0])
                out.append((at, *c[1:]))
            return out
        x, y = placed(changes), placed(wanted)
        p, q = set(x), set(y)
        for some, words in ((q - p, "is not in the unit"), (p - q, "is in the unit, and no line takes it")):
            faults["changes"] += [f"{name}: {change} {words}" for change in sorted(some)]
        if p == q:
            faults["changes"].append(f"{name}: the changes are right and their order or number is not")
    texts = []
    for row in rows:
        missing = (".", ".")
        if (row.path, row.start) in breaks:
            key, between = breaks[row.path, row.start]
            missing = (0, 0)
            if key in records:
                ends, *missing = records[key]
                if ends != between:
                    faults["walks"].append(f"{name}: {key}: the record says {ends} and the rows {between}")
            elif between[0]:
                faults["walks"].append(f"{name}: {key}: no record states {between}")
        texts.append((row.enter, row.path.encode(), row.start, row.text(numbers, missing), row))
    texts.sort(key=lambda t: t[:3])
    compare(name, lines, [t[3] for t in texts], {(t[4].path, str(t[4].start)): t[4].changes for t in texts}, faults)
    folded = [sum(f[k] for row in rows for f in row.folded) for k in (1, 2)]
    return len(rows), len(distinct), sum(len(row.changes) for row in rows), len(breaks), *folded


def main():
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("walks")
    args.add_argument("events")
    args.add_argument("--seqs")
    args.add_argument("--procs", type=int, default=4)
    args.add_argument("--show", type=int, default=10)
    args = args.parse_args()
    walks, events = File(args.walks), File(args.events)
    faults = defaultdict(list)
    for where, tags, own in zip(("directory", "header"), events.tags, walks.tags):
        for tag, wanted in (("walks", f"walks:Z:{fnv(walks.directory)}"), ("nRuns", own.get("nRuns"))):
            if tags.get(tag) != wanted:
                faults["header"].append(f"the {where}'s first line states {tags.get(tag)}, and not {wanted}")
        for tag in ("floor", "apart"):
            if not tags.get(tag, "").startswith(f"{tag}:i:"):
                faults["header"].append(f"the {where}'s first line does not state {tag}:i:")
    try:
        SHARED.update((tag, int(events.tags[1][tag].split(":")[2])) for tag in ("floor", "apart"))
    except (KeyError, ValueError):
        sys.exit(f"FAIL header: {'; '.join(faults['header'])}")
    names = [s[0] for s in walks.sequences]
    if names != [s[0] for s in events.sequences]:
        sys.exit("FAIL units: the two files are not of the same sequences")
    total = [0] * 6
    for name in args.seqs.split(",") if args.seqs else names:
        found = check(walks, events, name, args.procs, faults)
        total = [a + b for a, b in zip(total, found or [0] * 6)]
        if args.seqs or len(names) > 9:
            print(f"{name}: {found}, {sum(map(len, faults.values()))} faults so far", file=sys.stderr, flush=True)
    print("{} rows, {} distinct changes taken {} times, {} breaks, {} bp added and {} skipped by what was folded away".format(*total))
    for kind, held in sorted(faults.items()):
        print(f"FAIL {kind}: {len(held)}")
        for fault in held[:args.show]:
            print(f"  {fault[:400]}")
    if faults:
        return 1
    print("agreed: every row of the changes and lines units is what the walk file gives")
    return 0


if __name__ == "__main__":
    sys.exit(main())

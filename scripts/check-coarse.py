#!/usr/bin/env python3
"""check-coarse.py WALKS.walks.gz COARSE.coarse.gz [--gaps BED] [--procs N] [--show N]

Checks a coarse file against the walk file it was made from, by docs/coarse-walks-format.md
and docs/walks-format.md alone: it shares no code with gfa-to-tabix's writer. Every row of
both is read. Give --gaps where the coarse file was made with it: each of the walk file's
lines is then ended here at every segment a listed run lies on, before the two are compared.
What it holds the coarse file to, by the name a fault is printed under:

  container    verify7.py passes it under a walk file's first line: its blocks, units,
               tables and directory, and the order, columns and limits of its rows
  header       each tag is there and right, the hash of the walk directory among them, and
               the other lines and each sequence's length are the walk file's
  kinds        no abridged row, no detail or blocks unit, no SQ:Z:
  reference    its nodes cover what the walk file's cover, and each starts and ends where
               one of those does. One over 8,192 bp is one of those, and none runs past the
               first of them from a multiple of 65,536 on, where a tile starts
  ids          no node has the walk file's greatest id or a lower one
  lines        the walk file's, by path, start and end
  marks        where a line starts, ends, turns, changes sequence or jumps back, the place on
               the reference, the strand and the place on the contig
  changes      each of the floor or more, and each group with under `apart` bp read between
               them that comes to that: places, strands and bp, with none made up
  places       a base of the reference both read is within three times the floor on the contig
  departures   each from one of a contig's lines to another: places, strands, ownBp,
               missingBp and nBp. Each other of the floor or more that the walk file has,
               from one of the coarse file's tiles to another, but on a contig --gaps lists,
               and none that the coarse file's rows don't make
  detail       the walk file has the detail unit of each abridged row

That it folds as the walk file does is coarse-folds.mjs's to check, and that a walk file's
tiles, abridged rows and list make no difference is coarse-fuzz.sh's. Prints what disagreed,
at most --show of each name, and exits 1 on any."""
import argparse
import gzip
import subprocess
import sys
import tempfile
from array import array
from bisect import bisect_left, bisect_right
from collections import Counter, defaultdict
from multiprocessing import get_context
from pathlib import Path

HERE = Path(__file__).resolve().parent
LONGEST = 8192
TILE = 65536
APART = 50


Pool = get_context("fork").Pool


def fnv(data):
    h = 0xCBF29CE484222325
    for b in data:
        h = ((h ^ b) * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    return "%016x" % h


def read_list(path):
    """The runs of N of a BED file by contig, those that overlap or touch as one."""
    runs = defaultdict(list)
    with (gzip.open if path.endswith(".gz") else open)(path, "rt") as bed:
        for line in bed:
            if line.strip() and not line.startswith("#"):
                name, start, end = line.rstrip("\r\n").split("\t")[:3]
                if int(start) < int(end):
                    runs[name].append((int(start), int(end)))
    joined = {}
    for name, held in runs.items():
        out = []
        for start, end in sorted(held):
            if out and start <= out[-1][1]:
                out[-1][1] = max(out[-1][1], end)
            else:
                out.append([start, end])
        joined[name] = out
    return joined


def within(runs, start, end):
    k = bisect_right(runs, start, key=lambda run: run[1])
    bp = 0
    while k < len(runs) and runs[k][0] < end:
        bp += min(end, runs[k][1]) - max(start, runs[k][0])
        k += 1
    return bp


class File:
    def __init__(self, path):
        self.path = path
        with open(path + ".idx", "rb") as f:
            self.directory = f.read()
        lines = self.directory.decode().splitlines()
        self.first = lines[0]
        self.sequences, self.lengths = [], {}
        for line in lines[1:]:
            c = line.split("\t")
            if c[0] == "#header":
                self.header = self.unit(int(c[1]), int(c[2])).splitlines()
            elif c[0] == "#length":
                self.lengths[c[1]] = int(c[2])
            elif not c[0].startswith("#"):
                self.sequences.append((c[0], int(c[1]), int(c[2])))
        self.tags = dict(tag.split(":", 1) for tag in self.header[0].split("\t")[1:])
        self.units = []
        # where each tile of a sequence starts
        self.tiles = defaultdict(list)
        for k, (name, offset, length) in enumerate(self.sequences):
            table = self.unit(offset, length).splitlines()
            self.lengths[name] = int(table[0].split("\t")[3])
            for entry in table[1:]:
                c = entry.split("\t")
                self.units.append((k, name, c[4], c[5], int(c[6]), int(c[7])))
                if c[4] == "tile":
                    self.tiles[k].append(int(c[2]))

    def unit(self, offset, length):
        with open(self.path, "rb") as f:
            f.seek(offset)
            return gzip.decompress(f.read(length)).decode()


def handles(column, last):
    out = []
    if column != ".":
        for token in column.split(","):
            t = int(token)
            last += t // 2
            out.append((last, t % 2))
    return out, last


def read_tile(task):
    """A tile with its detail units: its reference nodes as (start, bp, id), the least and
    greatest id in it, and its pieces as (path, fragStart, piece, k, start on the contig, packed). A piece
    ended at k runs of N is k + 1 pieces. `packed` is, per stretch of reference, the walk's own
    bp before it and where on the reference it goes from and to, then its own bp at the end."""
    which, runs, k, units = task
    file = FILES[which]
    nodes, place, pieces, odd = [], {}, [], Counter()
    ids = set()
    moved = set()
    for name, kind, offset, length in units:
        rows = [line.split("\t") for line in file.unit(offset, length).splitlines()[1:]]
        odd.update("a row with SQ:Z:" for c in rows if any(tag.startswith("SQ:Z:") for tag in c[5:]))
        odd.update("an abridged row" for c in rows if c[3] == "abridged")
        if kind == "tile":
            for c in sorted((c for c in rows if c[3] == "ref"), key=lambda c: int(c[6])):
                at = int(c[6])
                for (node, turned), bp in zip(handles(c[9], 0)[0], map(int, c[10].split(","))):
                    place[node] = (len(nodes), turned)
                    nodes.append((at, bp, node))
                    at += bp
        lengths, routes, last = {}, [], 0
        for c in rows:
            if c[3] == "nodes":
                node = 0
                for d, bp in zip(map(int, c[4].split(",")), map(int, c[5].split(","))):
                    node += d
                    lengths[node] = bp
            elif c[3] == "route":
                leave, last = handles(c[4], last)
                inside, last = handles(c[5], last)
                rejoin, last = handles(c[6], last)
                routes.append((leave, [lengths[node] for node, _ in inside], rejoin))
        ids |= {f(x) for x in (place, lengths) if x for f in (min, max)}
        moved |= {(c[4], c[5], c[7]) for c in rows if c[3] == "abridged"}
        moved -= {(c[4], c[5], c[7]) for c in rows if c[3] == "walk"}
        for c in rows:
            if c[3] == "walk":
                walk, tail = stretches(c, place, routes)
                start, listed = int(c[6]), runs.get(c[4], [])
                bp = sum(tail) + sum(sum(own) + abs(ends(nodes, s)[1] - ends(nodes, s)[0]) for own, *s in walk)
                if listed and within(listed, start, start + bp):
                    cut = ended(walk, tail, start, nodes, listed)
                else:
                    packed = [n for own, *s in walk for n in (sum(own), *ends(nodes, s))]
                    cut = [(start, packed + [sum(tail)])]
                for j, (start, packed) in enumerate(cut):
                    pieces.append((c[4], int(c[5]), int(c[7]), j, start, array("I", packed)))
    odd.update(f"a piece of {path} from {frag} in no detail unit" for path, frag, _ in moved)
    return k, nodes, ids, pieces, odd


def stretches(c, place, routes):
    """A walk row as (bp of each step of its own before, first node, last, whether it reads
    the reference backward) per stretch of reference, and the bp of each step after."""
    left, handle, route = int(c[8]), int(c[9]), 0
    at, turned = place[handle >> 1]
    back = (handle & 1) != turned
    walk, own = [], []
    for t in [] if c[10] == "." else map(int, c[10].split(",")):
        route += t // 2
        leave, inside, rejoin = routes[route]
        if t % 2:
            leave, inside, rejoin = rejoin, inside[::-1], leave
        if leave:
            to = place[leave[0][0]][0]
            walk.append((own, at, to, back))
            left -= abs(to - at) + 1
        own = inside
        left -= len(inside)
        if not rejoin:
            assert left == 0, c
            return walk, own
        at, turned = place[rejoin[0][0]]
        back = (rejoin[0][1] ^ t % 2) != turned
    walk.append((own, at, at - left + 1 if back else at + left - 1, back))
    return walk, []


def ends(nodes, stretch):
    first, last, back = stretch
    after = lambda k: nodes[k][0] + nodes[k][1]
    return (after(first), nodes[last][0]) if back else (nodes[first][0], after(last))


def ended(walk, tail, at, nodes, listed):
    """The walk step by step, a new piece after each step that a listed run lies on."""
    out = [(at, [])]
    own = 0

    def step(bp, here=None):
        nonlocal at, own
        at += bp
        if within(listed, at - bp, at):
            out[-1][1].append(own)
            out.append((at, []))
            own = 0
        elif here is None:
            own += bp
        else:
            held = out[-1][1]
            # on along the reference, the same way as the step before
            if held and own == 0 and held[-1] == here[0] and (held[-1] > held[-2]) == (here[1] > here[0]):
                held[-1] = here[1]
            else:
                held.extend((own, *here))
            own = 0

    for steps, first, last, back in walk:
        for bp in steps:
            step(bp)
        for k in range(first, last - 1, -1) if back else range(first, last + 1):
            step(nodes[k][1], ends(nodes, (k, k, back)))
    for bp in tail:
        step(bp)
    out[-1][1].append(own)
    return out


# Lines, from pieces


def lines_of(pieces):
    """A contig's lines in order, each (start, end, [(sequence, own bp before, from, to, start on
    the contig)], own bp at the end). `pieces` are (fragStart, piece, k, start, sequence, packed)."""
    out, whole = [], True
    before = None
    for frag, piece, j, start, k, packed in sorted(pieces, key=lambda p: p[:3]):
        if j == 0 and (before is None or before[0] != frag) or j > 0:
            whole = whole and (j > 0 or (piece == 0 and start == frag))
            out.append([start, start, [], 0, frag])
        else:
            whole = whole and piece == before[1] + 1 and start == out[-1][1]
        before = (frag, piece)
        line = out[-1]
        at, own = start, line[3]
        for i in range(0, len(packed) - 1, 3):
            bp, a, b = packed[i : i + 3]
            at += bp
            own += bp
            held = line[2][-1] if line[2] else None
            if own == 0 and held and held[0] == k and held[3] == a and (held[3] > held[2]) == (b > a):
                held[3] = b
            else:
                line[2].append([k, own, a, b, at])
            at += abs(b - a)
            own = 0
        line[3] = own + packed[-1]
        line[1] = at + packed[-1]
    return out, whole


def runs_of(line):
    """A line's stretches in runs that leave the reference and come back further on, the same way."""
    out = []
    for s in line[2]:
        last = out[-1][-1] if out else None
        if last and last[0] == s[0] and (s[3] > s[2]) == (last[3] > last[2]) and (s[2] >= last[3] if s[3] > s[2] else s[2] <= last[3]):
            out[-1].append(s)
        else:
            out.append([s])
    return out


def marks_of(line):
    marks = [(line[0],)]
    for run in runs_of(line):
        first, last = run[0], run[-1]
        marks.append((first[0], first[2], last[3], first[4], last[4] + abs(last[3] - last[2])))
    return marks + [(line[1],)]


def changes_of(line, floor):
    """The groups of changes with under APART bp read between them that skip `floor` bp or
    more, or add that: ((sequence, leaves at, rejoins at, own bp), ...) each."""
    out = []
    for run in runs_of(line):
        group, read = [], APART
        for a, b in zip(run, run[1:]):
            if read >= APART:
                group = []
                out.append(group)
            group.append((a[0], a[3], b[2], b[1]))
            read = abs(b[3] - b[2])
    return [g for g in out if sum(c[3] for c in g) >= floor or sum(abs(c[2] - c[1]) for c in g) >= floor]


def furthest(fine, coarse):
    """The most a base of the reference that both lines read is off by on the contig."""
    most = 0
    for a, b in zip(runs_of(fine), runs_of(coarse)):
        i = j = 0
        back = a[0][3] < a[0][2]
        key = (lambda bp: -bp) if back else (lambda bp: bp)
        while i < len(a) and j < len(b):
            at = max(key(a[i][2]), key(b[j][2]))
            if at < min(key(a[i][3]), key(b[j][3])):
                most = max(most, abs(a[i][4] - key(a[i][2]) - b[j][4] + key(b[j][2])))
            if key(a[i][3]) <= key(b[j][3]):
                i += 1
            else:
                j += 1
    return most


def one_contig(path):
    """What differs between a contig's lines in the two files, as (name, words), how many
    lines and changes it has, and the furthest a base of it is off."""
    floor, listed = SHARED["floor"], SHARED["runs"].get(path, [])
    faults = []
    (fine, whole_a), (coarse, whole_b) = [lines_of(SHARED[which].get(path, ())) for which in ("fine", "coarse")]
    if not whole_a or not whole_b:
        faults.append(("lines", f"{path}: the pieces of a line of the {'walk' if whole_b else 'coarse'} file do not follow on"))
    placed = [line for line in fine if line[2]]
    a, b = [{(line[0], line[1]): line for line in held} for held in (placed, coarse)]
    for key in sorted(set(a) ^ set(b)):
        faults.append(("lines", f"{path}: the line {key[0]}-{key[1]} is in the {'walk' if key in a else 'coarse'} file alone"))
    changes, most = 0, 0
    for key in sorted(set(a) & set(b)):
        what = f"{path} {key[0]}-{key[1]}"
        if marks_of(a[key]) != marks_of(b[key]):
            x, y = next((x, y) for x, y in zip(marks_of(a[key]) + [None], marks_of(b[key]) + [None]) if x != y)
            faults.append(("marks", f"{what}: {x} in the walk file, {y} in the coarse one"))
            continue
        x, y = [Counter(map(tuple, changes_of(held[key], floor))) for held in (a, b)]
        changes += sum(x.values())
        faults += [("changes", f"{what}: {c} is in the walk file alone") for c in x - y]
        faults += [("changes", f"{what}: {c} is in the coarse file alone") for c in y - x]
        off = furthest(a[key], b[key])
        most = max(most, off)
        if off >= 3 * floor:
            faults.append(("places", f"{what}: a base is {off} bp off on the contig"))
    x, y = SHARED["departures"]
    spans = [(line[0], line[1]) for line in coarse]
    given = crossing(spans, y.get(path, ()))
    if listed:
        wanted = expected(fine, x.get(path, ()), listed)
    else:
        wanted = crossing([(line[0], line[1]) for line in placed], x.get(path, ()))
    faults += [("departures", f"{path}: {d} is wanted and is not in the coarse file") for d in sorted(wanted - given, key=str)]
    faults += [("departures", f"{path}: {d} is in the coarse file and is not wanted") for d in sorted(given - wanted, key=str)]
    # those inside a line and those of no bp too, which `crossing` leaves out
    held = y.get(path, set())
    jumps = jumps_of(coarse)
    faults += [("departures", f"{path}: {d} is not where its rows leave and rejoin") for d in sorted(held, key=str) if (*d[:4], d[6]) not in jumps]
    if not listed:
        place = lambda d: (d[0], *d[2:])
        large = Counter(place(d) for d in x.get(path, ()) if (d[2] >= floor or abs(d[6][0] - d[3][0]) >= floor or d[5]) and over_a_border(d))
        faults += [("departures", f"{path}: {d} of the walk file is not in the coarse file") for d in sorted(large - Counter(map(place, held)), key=str)]
    return faults, len(coarse), changes, most, len(given)


# Departures: (sequence, start on the contig, own bp, leaves at and which way, missing bp, N,
# rejoins at and which way)


def crossing(spans, departures):
    """Those that go from one line to another."""
    last = [end for _, end in spans]
    return {d for d in departures if d[2] and bisect_left(last, d[1]) != bisect_right(last, d[1] + d[2])}


def over_a_border(d):
    """Whether a departure is from one of the coarse file's tiles to another: one inside a tile
    is on no departure row, and the walk file's tiles can be smaller."""
    (leaves, out), (rejoins, back) = d[3], d[6]
    starts = SHARED["tiles"][d[0]]
    # the last base read before it and the first after
    return bisect_right(starts, leaves - (out == "+")) != bisect_right(starts, rejoins - (back == "-"))


def jumps_of(lines):
    """Where a contig's lines leave each sequence and come back to it next."""
    way = lambda s: "+" if s[3] > s[2] else "-"
    last, out = {}, set()
    for line in lines:
        for s in line[2]:
            if s[0] in last:
                a = last[s[0]]
                start = a[4] + abs(a[3] - a[2])
                out.add((s[0], start, s[4] - start, (a[3], way(a)), (s[2], way(s))))
            last[s[0]] = s
    return out


def expected(fine, departures, listed):
    """The departures of a contig from its lines ended at the list's runs. Of the bases one is
    over, those that the walk file's own departures there say no path has are missing, and so is
    each segment a line is ended at. No row says whether a run between two of the walk file's
    lines is on a line it left out, so its N are missing where they are more than it says."""
    way = lambda s: "+" if s[3] > s[2] else "-"
    # the last stretch on each sequence so far, where it ends on the contig, and the bases of
    # the segments left out since, with their N
    last, out = {}, set()
    for n, line in enumerate(fine):
        if n and fine[n - 1][4] == line[4]:
            segment = (fine[n - 1][1], line[0])
            for held in last.values():
                held[2] += segment[1] - segment[0]
                held[3] += within(listed, *segment)
        first = {}
        for s in line[2]:
            first.setdefault(s[0], s)
        for k, b in first.items():
            if k not in last:
                continue
            a, start, left_out, n_there = last[k]
            bp = b[4] - start
            if bp:
                said = sum(d[4] for d in departures if d[0] == k and start <= d[1] and d[1] + d[2] <= b[4])
                runs = within(listed, start, b[4])
                out.add((k, start, bp, (a[3], way(a)), max(said, runs - n_there) + left_out, runs, (b[2], way(b))))
        for s in line[2]:
            last[s[0]] = [s, s[4] + abs(s[3] - s[2]), 0, 0]
    return out


def read_departures(task):
    which, k, units = task
    out = set()
    for _, _, offset, length in units:
        for line in FILES[which].unit(offset, length).splitlines()[1:]:
            c = line.split("\t")
            n = next((int(tag[6:]) for tag in c[15:] if tag.startswith("nBp:i:")), 0)
            out.add((c[4], (k, int(c[5]), int(c[6]), (int(c[8]), c[9]), int(c[7]), n, (int(c[11]), c[12]))))
    return out


FILES, SHARED = {}, {}


def read(pool, which, runs):
    """A file's reference nodes by sequence, the ids at each tile's ends, and pieces and departures by path."""
    file = FILES[which]
    tiles, bins = {}, defaultdict(list)
    for k, name, kind, tile, offset, length in file.units:
        unit = (name, kind, offset, length)
        if kind == "tile":
            tiles.setdefault((k, tile), []).insert(0, unit)
        elif kind == "detail":
            tiles.setdefault((k, tile.split(":")[0]), []).append(unit)
        elif kind == "departures":
            bins[k].append(unit)
    nodes, ids, pieces, odd = defaultdict(list), set(), defaultdict(list), Counter()
    tasks = [(which, runs, k, units) for (k, _), units in tiles.items()]
    for k, held, least_most, walks, strange in pool.imap(read_tile, tasks):
        nodes[k] += held
        ids |= least_most
        odd += strange
        for path, *piece, packed in walks:
            pieces[path].append((*piece, k, packed))
    departures = defaultdict(set)
    for held in pool.imap(read_departures, [(which, k, units) for k, units in bins.items()]):
        for path, d in held:
            departures[path].add(d)
    return nodes, ids, pieces, departures, odd


def listed_under(path):
    return "#".join(path.split("#")[:2]) if path.count("#") >= 2 else path.split("#")[0]


def main():
    parser = argparse.ArgumentParser(usage=__doc__)
    parser.add_argument("walks")
    parser.add_argument("coarse")
    parser.add_argument("--gaps")
    parser.add_argument("--procs", type=int, default=4)
    parser.add_argument("--show", type=int, default=5)
    options = parser.parse_args()
    faults = defaultdict(list)
    fail = lambda name, words: faults[name].append(words)
    fine, coarse = FILES["fine"], FILES["coarse"] = File(options.walks), File(options.coarse)
    runs = read_list(options.gaps) if options.gaps else {}

    with tempfile.TemporaryDirectory(prefix="check-coarse-") as folder:
        dressed = f"{folder}/as.walks.gz"
        for script in (["coarse-as-walks.py", options.coarse, dressed], ["../docs/departures/scripts/verify7.py", dressed]):
            done = subprocess.run([sys.executable, "-I", HERE / script[0], *script[1:]], capture_output=True, text=True)
            if done.returncode:
                fail("container", f"{Path(script[0]).name}: {(done.stderr or done.stdout).strip()[-600:]}")
                break

    tags = coarse.tags
    wanted = {"rows": "i:8", "revisited": "i:0", "tile": "i:65536", "apart": f"i:{APART}", "walks": "Z:" + fnv(fine.directory),
              "nRuns": fine.tags.get("nRuns") if options.gaps is None else f"i:{sum(map(len, runs.values()))}",
              "leftout": fine.tags.get("leftout")}
    for tag, value in wanted.items():
        if tags.get(tag) != value:
            fail("header", f"{tag}: is {tags.get(tag)}, not {value}")
    if options.gaps is not None and fine.tags.get("nRuns", wanted["nRuns"]) != wanted["nRuns"]:
        fail("header", f"the walk file was built with another list, of {fine.tags['nRuns'][2:]} runs")
    if extra := set(tags) - set(wanted) - {"floor"}:
        fail("header", f"tags that docs/coarse-walks-format.md does not list: {sorted(extra)}")
    if not coarse.header[0].startswith("#coarse-walks\t") or not tags.get("floor", "").startswith("i:"):
        fail("header", f"its first line is {coarse.header[0]!r}")
        floor = 1000
    else:
        floor = int(tags["floor"][2:])
    if coarse.first != coarse.header[0] + f"\tbytes:i:{Path(options.coarse).stat().st_size}":
        fail("header", "the directory's first line is not the header's with the length of the file")
    if [(name, coarse.lengths[name]) for name, *_ in coarse.sequences] != [(name, fine.lengths[name]) for name, *_ in fine.sequences]:
        fail("header", "its sequences or their lengths are not the walk file's")

    # a pool forks what it shares, so the second starts once both files are read
    with Pool(options.procs) as pool:
        nodes, ids, SHARED["fine"], one, lacks = read(pool, "fine", runs)
        merged, new_ids, SHARED["coarse"], two, odd = read(pool, "coarse", {})
        units = [(*unit[2:], unit[1]) for unit in coarse.units]
    SHARED.update(floor=floor, runs=runs, departures=(one, two), tiles={k: sorted(held) for k, held in coarse.tiles.items()})

    # with a list, a haplotype can be left with no line on the reference
    held = sorted({listed_under(path) for path in SHARED["coarse"]}, key=str.encode)
    others = lambda file: [line for line in file.header[1:] if not (runs and line.startswith("#haplotype"))]
    if others(fine) != others(coarse) or [f"#haplotype\t{name}" for name in held] != [l for l in coarse.header if l.startswith("#haplotype")]:
        fail("header", "its #reference, #haplotype or #hole lines are not the walk file's")
    for kind in {unit[0] for unit in units} - {"tile", "departures"}:
        fail("kinds", f"a unit of kind {kind}")
    for what, count in odd.items():
        fail("kinds", f"{what}, {count} times")
    for what in lacks:
        if what.startswith("a piece of "):
            fail("detail", f"the walk file has {what}")
    for k, (name, *_) in enumerate(fine.sequences):
        a, b = sorted(nodes[k]), sorted(merged[k])
        bounds = [at for at, _, _ in a] + [a[-1][0] + a[-1][1]]
        at = bounds[0]
        for start, bp, node in b:
            i = bisect_left(bounds, start)
            if start != at:
                fail("reference", f"{name}: no node covers {at}-{start}")
            if bounds[i] != start or bounds[bisect_left(bounds, start + bp, hi=len(bounds) - 1)] != start + bp:
                fail("reference", f"{name}: the node {start}-{start + bp} does not start and end where the walk file's do")
            elif bounds[bisect_left(bounds, start + bp) - 1] // TILE != start // TILE:
                fail("reference", f"{name}: the node {start}-{start + bp} runs past where a tile starts in a walk file")
            elif bp > LONGEST and bounds[i + 1] != start + bp:
                fail("reference", f"{name}: the node {start}-{start + bp} is of {bp} bp")
            at = start + bp
        if at != bounds[-1]:
            fail("reference", f"{name}: ends at {at}, not {bounds[-1]}")
    if min(new_ids) <= max(ids):
        fail("ids", f"node {min(new_ids)} is not over the walk file's greatest id, {max(ids)}")

    totals, most = Counter(), 0
    paths = sorted(set(SHARED["fine"]) | set(SHARED["coarse"]), key=lambda p: -sum(len(x[-1]) for x in SHARED["fine"].get(p, ())))
    with Pool(options.procs) as pool:
        for found, lines, changes, off, departures in pool.imap_unordered(one_contig, paths):
            for name, words in found:
                fail(name, words)
            totals.update(lines=lines, changes=changes, departures=departures)
            most = max(most, off)
    for name, words in faults.items():
        print(f"FAIL {name}: {len(words)}")
        for line in words[: options.show]:
            print(f"  {line}")
    print(f"check-coarse: {totals['lines']} lines, {totals['changes']} changes of {floor} bp or more, {totals['departures']} departures "
          f"between lines, a base at most {most} bp off")
    sys.exit(1 if faults else 0)


main()

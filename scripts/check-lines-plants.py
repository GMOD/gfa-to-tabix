#!/usr/bin/env python3
"""check-lines-plants.py <gfa-to-tabix binary>

Builds the walk file of a small graph with gaps in its assemblies, and its events file, which
check-lines.py must pass. Then plants one fault at a time in the changes and lines units, packed so
that the rest of the file is right, and fails unless check-lines.py fails each under the
name it should. Last, `events` must refuse a walk file that lacks a tile or a detail unit. Run in CI."""

import gzip
import re
import struct
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path

BINARY = sys.argv[1]
HERE = Path(__file__).resolve().parent
CORRUPT = HERE / "../docs/departures/scripts/broken/corrupt.py"
NODES = 160
BP = 900
# off the reference, by bp
OWN = {900: 100, 901: 100, 910: 40, 911: 250, 912: 3000, 913: 300, 914: 600, 999: 700}
# the last node of the reference, which N alone reads
LAST = {161: 30}
LENGTHS = {**OWN, **LAST}


def r(a, b):
    return list(range(a, b + 1))


# by contig, its lines, each from where the one before ends and so many bp further
WALKS = {
    # a gap where 20 nodes of the reference are skipped, and the same skip with no gap
    "A": [(0, r(1, 40) + [900] + r(61, NODES))],
    "D": [(0, r(1, 40) + [910] + r(61, NODES))],
    # a gap that skips none, and 250 bp added 36 kb on
    "F": [(0, r(1, 40) + [901] + r(41, 80) + [911] + r(81, NODES))],
    # a stretch turned round
    "I": [(0, r(1, 30) + [-n for n in reversed(r(31, 45))] + r(46, NODES))],
    # changes over and under the floor
    "K": [(0, r(1, 60) + [912] + r(61, 100) + [913] + r(101, 110) + [914] + r(111, NODES))],
    # the reference the other way, and D's skip that way round
    "L": [(0, [-n for n in reversed(r(1, 40) + r(61, NODES))])],
    # two lines with 500 bp and a line off the reference between
    "M": [(0, r(1, 70)), (200, [999]), (300, r(71, NODES))],
    # 40 bp added 30 bp from where the line ends
    "N": [(0, r(1, NODES) + [910, 161])],
    "P": [(0, r(1, NODES))],
    # 40 bp added and 900 skipped where the line reads again later, 900 skipped where it doesn't,
    # and a jump back
    "S": [(0, r(1, 48) + [910] + r(49, 50) + r(52, 90) + r(92, 100) + r(45, 60))],
    # a jump back to before it began, with 600 bp added three times on the way back up, and the same line
    # from its end
    "J": [(0, r(100, 101) + r(20, 30) + [914] + r(31, 40) + [914] + r(41, 50) + [914] + r(51, NODES))],
    "H": [(0, [-n for n in reversed(r(100, 101) + r(20, 30) + [914] + r(31, 40) + [914] + r(41, 50) + [914] + r(51, NODES))])],
    # two contigs whose lines take turns on the two sequences. Q has 200 bp missing between its
    # third line and its fourth, and T 100 at two breaks, the second of them N
    "Q": [(0, [1]), (0, [999]), (0, [201]), (200, [40]), (0, [204])],
    "T": [(0, [201]), (0, [1]), (0, [2]), (100, [204]), (100, [5])],
    # one line on both
    "V": [(0, r(1, 20) + [201, 202] + r(30, NODES))],
}
GAPS = "Q#1#c\t2500\t2600\nT#1#c\t3700\t3800\nA#1#c\t36000\t36100\nF#1#c\t36000\t36100\nM#1#c\t63050\t63100\n"
EOF = bytes.fromhex("1f8b08040000000000ff0600424302001b0003000000000000000000")


def gfa():
    lines = ["H\tVN:Z:1.1"]
    lines += [f"S\t{n}\t*\tLN:i:{BP}" for n in r(1, NODES) + r(201, 204)]
    lines += [f"S\t{n}\t*\tLN:i:{bp}" for n, bp in LENGTHS.items()]
    lines.append(f"W\tR\t1\td\t0\t{4 * BP}\t>201>202>203>204")
    for name, held in {"R": [(0, r(1, NODES) + [*LAST])], **WALKS}.items():
        at = 0
        for further, steps in held:
            start = at + further
            at = start + sum(LENGTHS.get(abs(n), BP) for n in steps)
            text = "".join(f"{'<' if n < 0 else '>'}{abs(n)}" for n in steps)
            lines.append(f"W\t{name}\t1\tc\t{start}\t{at}\t{text}")
    return "\n".join(lines) + "\n"


def bgzf(text):
    out = b""
    for k in range(0, len(text), 0xFF00):
        chunk = text[k : k + 0xFF00]
        c = zlib.compressobj(6, zlib.DEFLATED, -15)
        body = c.compress(chunk) + c.flush()
        out += b"\x1f\x8b\x08\x04\0\0\0\0\0\xff\x06\0BC\x02\0" + struct.pack("<H", len(body) + 25) + body
        out += struct.pack("<II", zlib.crc32(chunk), len(chunk))
    return out


class Events:
    """An events file's header line and units, as rows of columns."""

    def __init__(self, path):
        text = gzip.decompress(path.read_bytes()).decode().split("#unit\t")
        self.header = text[0]
        self.units = []
        for unit in text[1:]:
            line, *rows = unit.splitlines()
            seq, _, length, kind, _ = line.split("\t")
            if kind != "table":
                self.units.append((seq, length, kind, [row.split("\t") for row in rows]))

    def unit(self, kind, seq="R#1#c"):
        return next(u[3] for u in self.units if u[0] == seq and u[2] == kind)

    def row(self, contig, nth=0, seq="R#1#c"):
        rows = [row for row in self.unit("lines", seq) if row[0] == f"{contig}#1#c"]
        return sorted(rows, key=lambda row: int(row[2]))[nth]

    def write(self, path):
        out = bgzf(self.header.encode())
        directory = [f"#header\t0\t{len(out)}"]
        entries = []
        for k, (seq, length, kind, rows) in enumerate(self.units):
            unit = bgzf("\n".join([f"#unit\t{seq}\t0\t{length}\t{kind}\t.", *map("\t".join, rows), ""]).encode())
            entries.append(f"#entry\t{seq}\t0\t{length}\t{kind}\t.\t{len(out)}\t{len(unit)}")
            out += unit
            if k + 1 == len(self.units) or self.units[k + 1][0] != seq:
                table = bgzf("\n".join([f"#unit\t{seq}\t0\t{length}\ttable\t.", *entries, ""]).encode())
                directory += [f"{seq}\t{len(out)}\t{len(table)}", f"#length\t{seq}\t{length}"]
                out += table
                entries = []
        out += EOF
        path.write_bytes(out)
        path.with_name(path.name + ".idx").write_text("\n".join([f"{self.header.rstrip()}\tbytes:i:{len(out)}", *directory, ""]))


def numbers(row):
    out, last = [], 0
    for item in map(int, row[11].split(",") if row[11] != "." else []):
        last += item // 2
        out.append((last, item % 2))
    return out


def set_numbers(row, held):
    items = [2 * (n - m) + turned for (m, _), (n, turned) in zip([(0, 0), *held], held)]
    row[11] = ",".join(map(str, items)) or "."


def add(row, column, bp, item=0):
    items = row[column].split(",")
    items[item] = str(int(items[item]) + bp)
    row[column] = ",".join(items)


# The faults: each edits an Events in place


def dropped(e):
    row = e.row("K")
    set_numbers(row, numbers(row)[1:])


def moved(e):
    rows = e.unit("changes")
    add(rows[1], 0, 1)
    add(rows[2], 0, -1)


def strand(e):
    row = next(row for row in e.unit("changes") if row[1] == "+-")
    row[1] = "++"


def turned(e):
    row = e.row("L")
    set_numbers(row, [(n, 1 - way) for n, way in numbers(row)])


def swapped(e):
    row = e.row("I")
    set_numbers(row, numbers(row)[::-1])


def given_away(e):
    k, p = e.row("K"), e.row("P")
    set_numbers(p, numbers(k))
    set_numbers(k, [])


def shared_change(e):
    set_numbers(e.row("P"), numbers(e.row("K")))


def folded_near_end(e):
    row = e.row("N")
    set_numbers(row, numbers(row)[:-1])
    row[12:] = [str(len(numbers(row))), "40", "0"]


def folded_shared(e):
    row = e.row("S")
    held = numbers(row)
    set_numbers(row, held[:1] + held[2:])
    row[12:] = ["1", "0", str(2 * BP)]


def folded_beside(contig, k):
    """The change `k` of the row, 600 bp added beside the place where a fold cuts a run, folded away
    with the two next to it."""

    def fault(e):
        row = e.row(contig)
        held = numbers(row)
        set_numbers(row, held[:k] + held[k + 1 :])
        row[12:] = [str(k), "1800", "0"]

    return fault


def folded_point(e):
    row = e.row("S")
    set_numbers(row, numbers(row)[1:])
    row[12:] = ["0,1", "40,0", f"0,{BP}"]


def kept_small(e):
    # F's 250 bp added, as a change of the unit
    changes, row = e.unit("changes"), e.row("F", 1)
    at, k = 0, 0
    place = 80 * BP
    while k < len(changes) and at + int(changes[k][0]) <= place:
        at += int(changes[k][0])
        k += 1
    changes.insert(k, [str(place - at), "++", "0", "250"])
    if k + 1 < len(changes):
        add(changes[k + 1], 0, at - place)
    for line in e.unit("lines"):
        set_numbers(line, [(n + (n >= k), way) for n, way in numbers(line)])
    set_numbers(row, [(k, 0)])
    row[12:] = [".", ".", "."]


def swap_rows(e):
    rows = e.unit("lines")
    k = next(k for k in range(1, len(rows)) if rows[k][8] == rows[k - 1][8])
    rows[k], rows[k - 1] = rows[k - 1], rows[k]


def without(kind, contig=None, nth=0):
    def fault(e):
        if contig:
            e.unit(kind).remove(e.row(contig, nth))
        else:
            e.units = [u for u in e.units if (u[0], u[2]) != ("R#1#d", kind)]
    return fault


def header(old, new):
    def fault(e):
        e.header, n = re.subn(old, new, e.header)
        assert n == 1
    return fault


def column(contig, k, bp, nth=0, item=0, seq="R#1#c"):
    return lambda e: add(e.row(contig, nth, seq), k, bp, item)


def unused(e):
    e.unit("changes").append(["0", "++", "1000000", "7"])


def twice(e):
    rows = e.unit("lines")
    rows.insert(0, list(rows[0]))


PLANTS = [
    ("a line's change dropped", "taken", dropped),
    ("a change moved 1 bp", "changes", moved),
    ("a change on the wrong strand", "changes", strand),
    ("a change taken the other way round", "taken", turned),
    ("two changes of a line swapped", "taken", swapped),
    ("a change's own bp off by 1", "changes", lambda e: add(e.unit("changes")[0], 3, 1)),
    ("a change's skip off by 1", "changes", lambda e: add(e.unit("changes")[0], 2, 1)),
    ("a change of one haplotype given to another", "taken", given_away),
    ("a change of one haplotype given to another too", "taken", shared_change),
    ("a change that no line takes", "changes", unused),
    ("bp added by what was folded away off by 1", "folded", column("K", 13, 1)),
    ("bp skipped by what was folded away off by 1", "folded", column("S", 14, -1)),
    ("bp folded away in the stretch after", "folded", column("K", 12, 1)),
    ("a small change folded away near a line's end", "taken", folded_near_end),
    ("a skip folded away that the line reads elsewhere", "taken", folded_shared),
    ("bp added and folded away where the line reads again elsewhere", "taken", folded_point),
    ("bp folded away in the part of a later run that a fold cuts off", "taken", folded_beside("J", 1)),
    ("bp folded away in the part of an earlier run that a fold cuts off", "taken", folded_beside("H", 0)),
    ("a small change that stands alone kept", "taken", kept_small),
    ("a line missing", "line", without("lines", "P")),
    ("a contig's second line missing", "line", without("lines", "M", 1)),
    ("a line twice", "line", twice),
    ("two rows swapped", "order", swap_rows),
    ("missingBp dropped", "break", column("M", 4, -500, 1)),
    ("nBp dropped", "break", column("M", 5, -50, 1)),
    ("N at one break put at another", "break", column("T", 5, 100, 1, seq="R#1#d")),
    ("a line's end off by 1", "place", column("P", 3, 1)),
    ("a line's own start on the contig off by 1", "place", column("M", 1, 1, 1)),
    ("a first stretch that starts 1 bp on", "place", column("P", 8, 1)),
    ("a last stretch that stops 1 bp short", "place", column("P", 10, -1)),
    ("bp of a line's own before its first stretch", "place", column("P", 6, 1)),
    ("bp of a line's own after its last stretch", "place", column("P", 7, 1)),
    ("another walk file's hash", "header", header(r"walks:Z:\w+", "walks:Z:0123456789abcdef")),
    ("no nRuns:i:", "header", header(r"\tnRuns:i:\d+", "")),
    ("another count of gaps", "header", header(r"nRuns:i:\d+", "nRuns:i:4")),
    ("no floor:i:", "header", header(r"\tfloor:i:\d+", "")),
    ("no apart:i:", "header", header(r"\tapart:i:\d+", "")),
    ("another floor", "folded", header(r"floor:i:\d+", "floor:i:500")),
    ("a sequence with no lines unit", "units", without("lines")),
    ("a sequence with no changes unit", "units", without("changes")),
]


def main():
    folder = Path(tempfile.mkdtemp(prefix="check-lines-plants-"))
    (folder / "n.bed").write_text(GAPS)
    (folder / "w.gfa").write_text(gfa())
    failures = []

    def run(*command):
        done = subprocess.run([*map(str, command)], capture_output=True, text=True)
        if done.returncode:
            sys.exit(f"{command}: {done.stderr}")

    def built(name, *options):
        run(BINARY, folder / "w.gfa", "--walks", "--refs", "R", "--gaps", folder / "n.bed", "-o", folder / name, *options)
        return folder / f"{name}.R.walks.gz"

    walks = built("w")
    run(BINARY, "events", walks, "-o", folder / "good")
    good = folder / "good.events.gz"

    def found(path):
        done = subprocess.run([sys.executable, "-I", HERE / "check-lines.py", walks, path, "--procs", "2"], capture_output=True, text=True)
        said = done.stdout + done.stderr
        names = set(re.findall(r"^FAIL (\w+)", said, re.M))
        if done.returncode != bool(names) or "Traceback" in said:
            failures.append(f"{path.name}: {said}")
        return names, said

    # the file as written, and as this script packs it
    Events(good).write(folder / "packed.events.gz")
    for path in good, folder / "packed.events.gz":
        names, said = found(path)
        if names or "agreed" not in said:
            failures.append(f"{path.name}, a good file: {said}")
    for k, (what, name, fault) in enumerate(PLANTS):
        events = Events(good)
        fault(events)
        path = folder / f"plant{k}.events.gz"
        events.write(path)
        same = gzip.decompress(path.read_bytes()) == gzip.decompress((folder / "packed.events.gz").read_bytes())
        names, said = found(path)
        caught = name in names and not same
        print(f"{'caught' if caught else 'MISSED'}: {what}: {', '.join(sorted(names)) or 'passes'}")
        if not caught:
            failures.append(f"{what}, which should fail as {name}: {'it changes nothing' if same else said}")

    abridged = built("abridged", "--abridge-bytes", "1")
    rows = gzip.decompress(abridged.read_bytes()).decode().splitlines()
    for kind, words in (("tile", "its tiles end at"), ("detail", "is in no detail unit")):
        entry = [row for row in rows if row.startswith("#entry\tR#1#c\t") and f"\t{kind}\t" in row][-1]
        damaged = folder / "damaged.walks.gz"
        run(sys.executable, "-I", CORRUPT, abridged, damaged, "--drop-entry", "\t".join(entry.split("\t")[:6]) + "\t")
        done = subprocess.run([BINARY, "events", damaged, "-o", folder / "refused"], capture_output=True, text=True)
        refused = done.returncode and words in done.stderr and not (folder / "refused.events.gz").exists()
        print(f"{'refused' if refused else 'TAKEN'}: a walk file that lacks a {kind} unit")
        if not refused:
            failures.append(f"events takes a walk file that lacks a {kind} unit: {done.stderr}")
    if failures:
        sys.exit("\n".join(failures))
    print(f"the good files pass and all {len(PLANTS)} planted faults are caught")


if __name__ == "__main__":
    main()

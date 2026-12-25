#!/usr/bin/env python3
"""Writes a GFA with each W line ended at the segments that hold a listed run of N, as N among their bases or as a
segment that states none, which is what `gfa-to-tabix --walks --gaps` does as it reads one. So the walk file of the GFA written here, by a writer that doesn't
end lines (6.7.0) or by one that does, is byte for byte that of the GFA read. It shares no code with the writer. P lines
pass as they are, so a graph that has runs in some needs them as W lines first.

Usage: cut_lines.py gaps.bed REF graph.gfa > cut.gfa
"""
import bisect
import collections
import re
import sys

bed, ref, gfa = sys.argv[1:4]
runs = collections.defaultdict(list)
for line in open(bed):
    contig, start, end = line.split("\t")[:3]
    runs[contig.encode()].append((int(start), int(end)))
for spans in runs.values():
    spans.sort()

STEP = re.compile(rb"[<>]([^<>]+)")
length, holds_n = {}, set()
for line in open(gfa, "rb"):
    c = line.rstrip(b"\n").split(b"\t")
    if c[0] == b"S":
        length[c[1]] = len(c[2]) if c[2] != b"*" else int(next(t for t in c[3:] if t.startswith(b"LN:i:"))[5:])
        if c[2] == b"*" or b"N" in c[2].upper():
            holds_n.add(c[1])

write = sys.stdout.buffer.write
ended = left_out = 0
for line in open(gfa, "rb"):
    c = line.rstrip(b"\n").split(b"\t")
    if c[0] != b"W" or c[1] == ref.encode():
        write(line)
        continue
    start, end = int(c[4]), int(c[5])
    inside = [run for run in runs.get(b"#".join(c[1:4]), ()) if run[1] > start and run[0] < end]
    if not inside:
        write(line)
        continue
    steps = [m.group() for m in STEP.finditer(c[6])]
    at = [start]
    for step in steps:
        at.append(at[-1] + length[step[1:]])
    assert at[-1] == end, (c[1:4], at[-1], end)
    held = set()
    for low, high in inside:
        i = max(0, bisect.bisect_right(at, low) - 1)
        while i < len(steps) and at[i] < high:
            if at[i + 1] > low and steps[i][1:] in holds_n:
                held.add(i)
            i += 1
    ended += bool(held)
    left_out += len(held)
    i = 0
    while i < len(steps):
        j = i
        while j < len(steps) and j not in held:
            j += 1
        if j > i:
            write(b"\t".join(c[:4] + [b"%d" % at[i], b"%d" % at[j], b"".join(steps[i:j])] + c[7:]) + b"\n")
        i = max(j, i + 1)
print(f"{ended} lines ended, {left_out} steps left out", file=sys.stderr)

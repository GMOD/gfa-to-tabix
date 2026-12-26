#!/usr/bin/env python3
"""gone.py <old tier> <new tier> [bp] : stretches off the reference, by sequence, that one tier has and the other lacks, of bp or more"""
import collections, gzip, sys
def spans(path):
    of, near = collections.defaultdict(list), {}
    for r in gzip.open(path, "rt"):
        c = r.rstrip("\n").split("\t")
        if r[0] == "#": continue
        if c[3] == "N":
            at = c[6:9] if len(c) > 8 else c[:3]
            if int(c[5]): of[at[0]].append((int(at[1]), int(at[2]))); near[at[0], int(at[1])] = (c[0], c[1], c[2])
    for v in of.values(): v.sort()
    return of, near
def less(a, b, near, least):
    total = 0; rows = []
    for q, xs in a.items():
        ys = b.get(q, []); run = None
        for lo, hi in xs:
            at = lo; parts = []
            for y0, y1 in ys:
                if y1 <= at or y0 >= hi: continue
                if y0 > at: parts.append((at, y0))
                at = max(at, y1)
            if at < hi: parts.append((at, hi))
            for p in parts:
                if run and run[1] == p[0]: run[1] = p[1]
                else:
                    if run and run[1] - run[0] >= least: rows.append((q, *run))
                    run = [*p, near[q, lo]]
        if run and run[1] - run[0] >= least: rows.append((q, *run))
    return rows
least = int(sys.argv[3]) if len(sys.argv) > 3 else 10000
(a, na), (b, nb) = spans(sys.argv[1]), spans(sys.argv[2])
for says, x, y, n in (("gone", a, b, na), ("new", b, a, nb)):
    rows = less(x, y, n, least); print(says, len(rows), "stretches", sum(r[2] - r[1] for r in rows), "bp")
    for q, lo, hi, at in sorted(rows, key=lambda r: r[1] - r[2])[:40]: print("  ", hi - lo, f"{q}:{lo}-{hi}", "by", *at)

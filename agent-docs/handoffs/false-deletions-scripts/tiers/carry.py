#!/usr/bin/env python3
"""carry.py <check-tier-losses.py> <events.gz> <gaps.tsv or -> <tier>... : of all the deletions of 10 kb or more that each tier shows, how many a haplotype carries, and those that none does, with how much of each is N"""
import collections, importlib.util, sys
spec = importlib.util.spec_from_file_location("L", sys.argv[1]); L = importlib.util.module_from_spec(spec); spec.loader.exec_module(L)
carried = L.Near(L.events_of(sys.argv[2], 10000)); gaps = L.read_gaps(sys.argv[3]) if sys.argv[3] != "-" else {}
for path in sys.argv[4:]:
    out = path.split("=")[-1] if "=" in path else None; path = path.split("=")[0]
    c, rows = collections.Counter(), []
    for (q, a, b), own in sorted(L.deletions(path, 10000).items()):
        found = list(carried(q, a, b)); who = set().union(*(h for h, lacks in found if not lacks))
        n = sum(max(0, min(b, y) - max(a, x)) for x, y in gaps.get(q.split("#")[-1], ()))
        kind = "carried" if who else "lacks" if found else "none"
        kind += " over N" if 2 * n >= b - a else ""
        c[kind] += 1; rows.append((kind, q, a, b, b - a, own, n, len(who)))
    print(path.split("/")[-1][:40], dict(c))
    if out: open(out, "w").writelines("\t".join(map(str, r)) + "\n" for r in rows)

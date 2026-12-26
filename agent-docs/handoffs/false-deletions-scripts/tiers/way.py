#!/usr/bin/env python3
"""way.py tier seq lo hi : the way with least sequence through a tier from the end at lo to the start at hi"""
import heapq, importlib.util, os, sys
spec = importlib.util.spec_from_file_location("walks", os.path.expanduser("~/claude-scratch/one-recipe-c/scripts/check-tier-walks.py")); W = importlib.util.module_from_spec(spec); spec.loader.exec_module(W)
t = W.Tier(sys.argv[1]); sq, lo, hi = sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
at = lambda e: t.segments[e[0]][1 + e[1]]
heap = [(0, 0, (n, True), ()) for n, s in t.segments.items() if s[3] == 0 and s[0] == sq and s[2] == lo]; seen = set(); k = 0
while heap:
    own, _, e, via = heapq.heappop(heap)
    if e in seen: continue
    seen.add(e)
    for x in t.links.get(e, ()):
        s = t.segments[x[0]]; k += 1
        if s[3]: heapq.heappush(heap, (own + s[2] - s[1], k, (x[0], not x[1]), via + (x,)))
        elif s[0] == sq and not x[1] and at(x) == hi:
            print("own", own); [print("  ", n, "SE"[en], *t.segments[n], t.segments[n][2] - t.segments[n][1]) for n, en in via]; sys.exit()
print("no way")

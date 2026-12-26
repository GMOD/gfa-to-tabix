#!/usr/bin/env python3
"""runs.py graph.gfa.gz index sample#hap#contig refseq lo hi tier... : a walk between two places of the reference, as runs on one sequence, with what each tier has of each"""
import collections, gzip, itertools, re, subprocess, sys
gfa, index, who, ref, lo, hi = sys.argv[1:7]; lo, hi = int(lo), int(hi); tiers = sys.argv[7:]
s, h, q = who.split("#", 2)
seg = {}
def load(seq, a=None, b=None):
    r = seq if a is None else f"{seq}:{max(1,a)}-{b}"
    for row in subprocess.run(["tabix", index, r], capture_output=True, text=True).stdout.splitlines():
        c = row.split("\t", 14)
        if c[3] == "N":
            at = c[6:9] if len(c) > 8 else c[:3]
            seg[c[4]] = (at[0], int(c[5]), int(at[1]), int(at[2]))
        else:
            seg.setdefault(c[4][:-1], (c[6], int(c[9]), int(c[7]), int(c[8]))); seg.setdefault(c[5][:-1], (c[10], int(c[13]), int(c[11]), int(c[12])))
load(ref, lo - 60000, hi + 60000)
# the alleles in it, by the links of the reference there, then of those
seen = {ref}
line = subprocess.run(f"zcat {gfa} | grep -P '^W\\t{re.escape(s)}\\t{h}\\t{re.escape(q)}\\t'", shell=True, capture_output=True, text=True).stdout
held = {}
for t in tiers:
    held[t] = collections.defaultdict(list)
    for row in gzip.open(t, "rt"):
        c = row.rstrip("\n").split("\t")
        if row[0] != "#" and c[3] == "N":
            at = c[6:9] if len(c) > 8 else c[:3]
            held[t][at[0]].append((int(at[1]), int(at[2])))
def share(t, sq, a, b):
    return sum(max(0, min(b, y) - max(a, x)) for x, y in held[t][sq])
for w in line.splitlines():
    c = w.split("\t"); steps = re.findall(r"([<>])([^<>]+)", c[6])
    refs = [i for i, (_, n) in enumerate(steps) if n in seg and seg[n][0] == ref and seg[n][1] == 0 and lo <= seg[n][2] <= hi]
    if not refs: continue
    part = steps[max(0, refs[0] - 2):refs[-1] + 3]
    # places of segments not yet known
    for _ in range(12):
        lack = [n for _, n in part if n not in seg]
        if not lack: break
        news = {v[0] for n, v in seg.items() if v[0] not in seen}
        for sq in news:
            seen.add(sq)
            xs = [v for v in seg.values() if v[0] == sq]
            load(sq, min(x[2] for x in xs) - 60000, max(x[3] for x in xs) + 60000)
    print("walk", c[1:6], "steps", refs[0], refs[-1], "unknown", sum(n not in seg for _, n in part))
    run = None
    def out():
        if run:
            d, sq, a, b, k, first, last = run
            print(f"{d} {sq} {a}-{b} {b-a} bp, {k} steps {first}..{last}  " + "  ".join(f"[{share(t, sq, a, b)}]" for t in tiers))
    for d, n in part:
        v = seg.get(n, ("?", -1, 0, 0))
        if run and run[1] == v[0] and run[0] == d and (v[2] - run[3] if d == ">" else run[2] - v[3]) in range(0, 1 if v[1] else 60):
            run[2] = min(run[2], v[2]); run[3] = max(run[3], v[3]); run[4] += 1; run[6] = n
        else:
            out(); run = [d, v[0], v[2], v[3], 1, n, n]
    out()

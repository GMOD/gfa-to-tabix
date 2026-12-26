#!/usr/bin/env python3
"""cutids.py graph.gfa.gz lo hi > part.gfa : the segments with a number from lo to hi, their links, and the walks' runs of steps on them, each with its own place"""
import re, subprocess, sys
gfa, lo, hi = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
length = {}
walks = []
p = subprocess.Popen(["zcat", gfa], stdout=subprocess.PIPE, text=True)
out = sys.stdout
allw = []
for line in p.stdout:
    k = line[0]
    if k == "S":
        c = line.split("\t", 3)
        length[int(c[1])] = len(c[2].rstrip("\n"))
        if lo <= int(c[1]) <= hi: out.write(line)
    elif k == "L":
        c = line.split("\t", 5)
        if lo <= int(c[1]) <= hi and lo <= int(c[3]) <= hi: out.write(line)
    elif k == "W":
        c = line.rstrip("\n").split("\t"); at = int(c[4]); run = []; start = at
        for d, n in re.findall(r"([<>])(\d+)", c[6]):
            n = int(n)
            if lo <= n <= hi:
                if not run: start = at
                run.append(f"{d}{n}")
            elif run:
                out.write("\t".join([*c[:4], str(start), str(at), "".join(run)]) + "\n"); run = []
            at += length[n]
        if run: out.write("\t".join([*c[:4], str(start), str(at), "".join(run)]) + "\n")
    elif k == "H": out.write(line)

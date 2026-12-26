#!/usr/bin/env python3
"""steps.py graph.gfa.gz index sample#hap#contig refseq lo hi : steps of a walk between two places of the reference, with each segment's place"""
import subprocess, sys, re
gfa, index, who, ref, lo, hi = sys.argv[1:7]; lo, hi = int(lo), int(hi)
on = {}
for row in subprocess.run(["tabix", index, f"{ref}:{max(1,lo-20000)}-{hi+20000}"], capture_output=True, text=True).stdout.splitlines():
    c = row.split("\t")
    if c[3] == "N":
        at = c[6:9] if len(c) > 8 else c[:3]
        on[c[4]] = (at[0], int(c[5]), int(at[1]), int(at[2]))
s, h, q = who.split("#", 2)
line = subprocess.run(f"zcat {gfa} | grep -P '^W\\t{re.escape(s)}\\t{h}\\t{re.escape(q)}\\t'", shell=True, capture_output=True, text=True).stdout
own = {}
for w in line.splitlines():
    c = w.split("\t"); steps = re.findall(r"([<>])([^<>]+)", c[6]); at = int(c[4])
    refs = [i for i, (_, n) in enumerate(steps) if n in on and on[n][0] == ref and on[n][1] == 0 and lo <= on[n][2] <= hi]
    if not refs: continue
    print("walk", c[1:6], "steps", refs[0], refs[-1])
    names = [n for _, n in steps[max(0, refs[0]-2):refs[-1]+3]]
    open("/tmp/steps.names", "w").write("\n".join(names))
    for d, n in steps[max(0, refs[0]-2):refs[-1]+3]:
        print(d, n, on.get(n, ""))

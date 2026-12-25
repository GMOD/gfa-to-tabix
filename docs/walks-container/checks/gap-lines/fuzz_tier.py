#!/usr/bin/env python3
"""Random small rGFAs with random runs of N, folded with --drop-n-skips. scripts/check-tier-source.py, which finds the gaps
by code of its own, has to pass each tier, and to fail one of a writer that looks at skips over the reference's N alone
(6.7.0) where it is another tier.

Usage: fuzz_tier.py <gfa-to-tabix> <gfa-to-tabix 6.7.0> <graphs> [first seed]
"""
import collections
import gzip
import os
import random
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

NEW, OLD, GRAPHS = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]), int(sys.argv[3])
FIRST = int(sys.argv[4]) if len(sys.argv) > 4 else 0
CHECK = Path(__file__).resolve().parents[4] / "scripts" / "check-tier-source.py"
RUNS = {"start": [1, 5, 9, 10, 100], "end": [1, 5, 9, 10, 100], "inside": [1, 4, 9, 10, 12, 60, 100]}


def bases_of(r, bp, weights):
    kind = r.choices(["none", "all", "start", "end", "inside", "apart"], weights)[0]
    bases = [r.choice("ACGT") for _ in range(bp)]
    if kind == "all":
        bases = ["N"] * bp
    elif kind == "apart":
        for at in range(0, bp, 7):
            bases[at] = "N"
    elif kind != "none":
        run = min(bp, r.choice(RUNS[kind]))
        at = {"start": 0, "end": bp - run, "inside": r.randint(0, bp - run)}[kind]
        bases[at : at + run] = "N" * run
    return "".join(bases)


def graph(r):
    """One or two reference sequences, and up to five haplotypes that leave one, on segments of their own, and come back"""
    segments, links, chains = [], set(), []
    for c in range(r.choice([1, 1, 2])):
        at, chain = 0, [f"r{c}.{i}" for i in range(r.randint(4, 9))]
        for name in chain:
            bp = r.choice([1, 10, 60, 300, 900, 1500, 3000])
            segments.append((name, bases_of(r, bp, [8, 3, 1, 1, 1, 1]), f"chr{c}", at, 0))
            at += bp
        links |= {(a, "+", b, "+") for a, b in zip(chain, chain[1:])}
        chains.append(chain)
    for h in range(r.randint(1, 5)):
        chain = r.choice(chains)
        leave = r.randint(0, len(chain) - 2)
        last, at = chain[leave], 0
        for i in range(r.choice([0, 1, 1, 2, 3, 4])):
            name, bp = f"h{h}.{i}", r.choice([1, 20, 60, 100, 400, 1000, 1100, 2500])
            segments.append((name, bases_of(r, bp, [6, 2, 1, 1, 3, 1]), f"h{h}", at, 1))
            at += bp + r.choice([0, 0, 0, 30])
            links.add((last, "+", name, "+"))
            last = name
            if r.random() < 0.12:
                links.add((name, "+", r.choice(chain), r.choice("++-")))
        links.add((last, "+", chain[r.randint(leave + 1, len(chain) - 1)], "-" if r.random() < 0.1 else "+"))
    lines = [f"S\t{n}\t{bases}\tSN:Z:{sequence}\tSO:i:{at}\tSR:i:{rank}" for n, bases, sequence, at, rank in segments]
    return "\n".join(lines + [f"L\t{a}\t{x}\t{b}\t{y}\t0M" for a, x, b, y in sorted(links)]) + "\n"


def outcome(seed):
    r = random.Random(seed)
    with tempfile.TemporaryDirectory() as folder:
        gfa, below = Path(folder) / "g.gfa", str(r.choice([40, 200, 1000, 1000, 2000]))
        gfa.write_text(graph(r))
        tiers, verdicts = [], []
        for tool, name in ((NEW, "new"), (OLD, "old")):
            tier = Path(folder) / name
            options = ["--below", below, "--drop-n-skips"]
            fold = subprocess.run([tool, "fold", gfa, *options, "-o", tier], capture_output=True, text=True)
            if fold.returncode:
                return f"seed {seed}: {name} refuses: {fold.stderr[-200:]}"
            tiers.append([row for row in gzip.open(f"{tier}.graph.bed.gz", "rt") if row[0] != "#"])
            check = subprocess.run([sys.executable, CHECK, f"{tier}.graph.bed.gz", gfa, *options], capture_output=True, text=True)
            verdicts.append(check)
        if verdicts[0].returncode:
            return f"seed {seed}: the tier under {below} fails: {verdicts[0].stdout[-300:]}{verdicts[0].stderr[-300:]}"
        if tiers[0] == tiers[1]:
            return "the tier passes, and is 6.7.0's"
        return "the tier passes, and 6.7.0's fails" if verdicts[1].returncode else f"seed {seed}: 6.7.0's other tier under {below} passes"


with ThreadPoolExecutor() as pool:
    found = collections.Counter(pool.map(outcome, range(FIRST, FIRST + GRAPHS)))
for what, times in sorted(found.items(), key=lambda item: -item[1])[:14]:
    print(f"{times:6d} {what}")
sys.exit(any(what.startswith("seed") for what in found))

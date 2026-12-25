#!/usr/bin/env python3
"""Random small graphs whose haplotypes turn onto the reversed reference, folded with --straight-turns: rGFAs with no
walks, and plain GFAs with W lines that turn, turn back, take a stretch from elsewhere either way round, and end anywhere.
scripts/check-tier-source.py, which finds the turns by code of its own, has to pass each tier. Where the fold
without the option gives other rows, it has to fail those that lead round a turn through less than --below.

Usage: fuzz_turns.py <gfa-to-tabix> <graphs> [first seed]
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

TOOL, GRAPHS = os.path.abspath(sys.argv[1]), int(sys.argv[2])
FIRST = int(sys.argv[3]) if len(sys.argv) > 3 else 0
CHECK = Path(__file__).resolve().parents[4] / "scripts" / "check-tier-source.py"


def graph(r):
    """A reference or two, and haplotypes that walk one either way, on segments of their own between"""
    segments, links, chains = [], set(), []
    for c in range(r.choice([1, 1, 2])):
        at, chain = 0, [f"r{c}.{i}" for i in range(r.randint(3, 9))]
        for name in chain:
            bp = r.choice([1, 10, 60, 300, 900, 1500, 3000])
            segments.append((name, bp, f"chr{c}", at, 0))
            at += bp
        links |= {(a, "+", b, "+") for a, b in zip(chain, chain[1:])}
        chains.append(chain)
    for h in range(r.randint(1, 5)):
        chain = r.choice(chains)
        last, way, at, n = r.choice(chain), r.choice("+-"), 0, 0
        for _ in range(r.randint(1, 4)):
            for _ in range(r.choice([0, 1, 1, 2, 3])):
                name, bp = f"h{h}.{n}", r.choice([1, 20, 60, 100, 400, 1000, 2500])
                segments.append((name, bp, f"h{h}", at, 1))
                at += bp + r.choice([0, 0, 0, 30])
                links.add((last, way, name, "+"))
                last, way, n = name, "+", n + 1
            to, onto = r.choice(chain), r.choice("+-")
            links.add((last, way, to, onto))
            last, way = to, onto
    lines = [f"S\t{n}\t*\tLN:i:{bp}\tSN:Z:{sequence}\tSO:i:{at}\tSR:i:{rank}" for n, bp, sequence, at, rank in segments]
    return "\n".join(lines + [f"L\t{a}\t{x}\t{b}\t{y}\t0M" for a, x, b, y in sorted(links)]) + "\n"


def walked(r):
    """A reference and haplotypes along it, as W lines, with the links those take"""
    lengths = {str(i): r.choice([1, 10, 60, 300, 900, 1500, 3000]) for i in range(1, r.randint(5, 12))}
    reference = list(lengths)
    walks = [("ref", [(name, ">") for name in reference])]
    flip = {">": "<", "<": ">"}
    for h in range(r.randint(1, 5)):
        steps = list(walks[0][1])
        for _ in range(r.randint(1, 3)):
            i, j = sorted((r.randint(0, len(steps)), r.randint(0, len(steps))))
            stretch, kind = steps[i:j], r.choice(["turn", "turn", "copy", "turned copy", "lose", "insert"])
            back = [(name, flip[way]) for name, way in reversed(stretch)]
            to = r.randint(0, len(steps))
            if kind == "turn":
                steps[i:j] = back
            elif kind == "lose":
                del steps[i:j]
            elif kind != "insert":
                steps[to:to] = stretch if kind == "copy" else back
            for at in sorted(r.sample([i, j, to], r.choice([0, 1, 1, 2])), reverse=True):
                name = str(100 + len(lengths))
                lengths[name] = r.choice([1, 20, 60, 100, 400, 1000, 2500])
                steps.insert(min(at, len(steps)), (name, r.choice("><")))
        if r.random() < 0.3:
            i, j = sorted((r.randint(0, len(steps)), r.randint(0, len(steps))))
            steps = steps[i:j]
        if r.random() < 0.3:
            steps = [(name, flip[way]) for name, way in reversed(steps)]
        # an assembly that breaks off, in two contigs that can share an end
        at = r.randint(0, len(steps)) if r.random() < 0.3 else len(steps)
        walks += [(f"h{h}", part) for part in (steps[:at], steps[max(0, at - r.choice([0, 1])):] if at < len(steps) else []) if part]
    used = {name for _, steps in walks for name, _ in steps}
    sign = {">": "+", "<": "-"}
    links = {(a, sign[x], b, sign[y]) for _, steps in walks for (a, x), (b, y) in zip(steps, steps[1:])}
    lines = [f"S\t{name}\t*\tLN:i:{bp}" for name, bp in lengths.items() if name in used]
    lines += [f"L\t{a}\t{x}\t{b}\t{y}\t0M" for a, x, b, y in sorted(links)]
    for contig, (sample, steps) in enumerate(walks):
        end = sum(lengths[name] for name, _ in steps)
        lines.append(f"W\t{sample}\t0\tc{contig}\t0\t{end}\t{''.join(way + name for name, way in steps)}")
    return "\n".join(lines) + "\n"


def outcome(seed):
    r = random.Random(seed)
    with tempfile.TemporaryDirectory() as folder:
        gfa, below = Path(folder) / "g.gfa", str(r.choice([40, 200, 1000, 1000, 2000]))
        walks = seed % 2
        gfa.write_text(walked(r) if walks else graph(r))
        reference, index = (["--reference", "ref"], ["--index", f"{folder}/index.graph.bed.gz"]) if walks else ([], [])
        if walks:
            subprocess.run([TOOL, gfa, *reference, "--layout", "contig", "-o", f"{folder}/index"], capture_output=True, check=True)
        rows, checks = [], []
        for name, options in (("straight", ["--straight-turns"]), ("plain", [])):
            tier = Path(folder) / name
            command = [TOOL, "fold", gfa, "--below", below, *reference, *options, "-o", tier]
            fold = subprocess.run(command, capture_output=True, text=True)
            if fold.returncode:
                return f"seed {seed}: {name} refuses: {fold.stderr[-200:]}"
            rows.append([row for row in gzip.open(f"{tier}.graph.bed.gz", "rt") if row[0] != "#"])
            command = [sys.executable, CHECK, f"{tier}.graph.bed.gz", gfa, "--below", below, "--straight-turns", *index]
            checks.append(subprocess.run(command, capture_output=True, text=True))
        kind = "with walks" if walks else "without"
        if checks[0].returncode:
            return f"seed {seed} {kind}: the tier under {below} fails: {checks[0].stdout[-400:]}{checks[0].stderr[-300:]}"
        if rows[0] == rows[1]:
            return f"{kind}, passes, and is the plain fold's"
        if checks[1].returncode:
            return f"{kind}, passes, and the plain fold's fails"
        # a way round a turn with as much sequence as lies between its places is no fault
        return f"{kind}, passes, and the plain fold's does with a large allele at a turn"


with ThreadPoolExecutor(int(os.environ.get("JOBS", "4"))) as pool:
    found = collections.Counter(pool.map(outcome, range(FIRST, FIRST + GRAPHS)))
for what, times in sorted(found.items(), key=lambda item: -item[1])[:14]:
    print(f"{times:6d} {what}")
sys.exit(any(what.startswith("seed") for what in found))

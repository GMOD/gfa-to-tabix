#!/usr/bin/env python3
"""Random small graphs with random runs of N: each reference's walk file, from one run over all of them, against the one a
writer that doesn't end lines at a run (6.7.0) makes for that reference alone, of the graph with its lines ended here. The
two are one file, byte for byte, but for how many lines each left out, which is counted here too.

The lines are ended by docs/walks-format.md, by code the writer doesn't share. The graphs have W lines and P lines in every
form of name, up to three references of several lines and sequences, segments of 0 bp, ids far apart and out of order, lines
before their segments, contigs whose lines come in any order, and N at any place in a segment. The lists are unsorted and
overlap, and have empty runs, runs past a contig's end and contigs the graph lacks.

Usage: fuzz.py <gfa-to-tabix> <gfa-to-tabix 6.7.0> <graphs> [first seed]
"""
import collections
import gzip
import os
import random
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

NEW, OLD, GRAPHS = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]), int(sys.argv[3])
FIRST = int(sys.argv[4]) if len(sys.argv) > 4 else 0
Line = collections.namedtuple("Line", "sample hap contig start steps form")


def bases_of(r, bp, bare):
    kind = r.random()
    if bare and kind < 0.2:
        return f"*\tLN:i:{bp}"
    bases = [r.choice("ACGT") for _ in range(bp)]
    if 0.45 < kind < 0.6:
        bases = [r.choice("Nn")] * bp
    elif kind >= 0.6:
        for _ in range(r.randint(1, 3)):
            at = r.randint(0, bp - 1)
            for i in range(at, min(bp, at + r.choice([1, 2, 9, 10, 25]))):
                bases[i] = r.choice("NNNn")
    return "".join(bases)


def graph(r):
    """Segments' lengths and bases, the GFA's lines in order, a BED's lines, the references and other options"""
    n = r.randint(3, 16)
    ids = r.sample(range(1, 40), n) if r.random() < 0.6 else r.sample([*range(1, 5000), 2**31 - 1, 2**31 - 2, 2**20, 2**30], n)
    bare = r.random() < 0.6
    length = {i: 0 if r.random() < 0.08 else r.choice([1, 2, 3, 5, 8, 10, 13, 30, 64]) for i in ids}
    bases = {i: bases_of(r, bp, bare) if bp else "*\tLN:i:0" for i, bp in length.items()}

    def steps(low, high, repeats):
        if repeats:
            return [r.choice([1, 1, 1, -1]) * r.choice(ids) for _ in range(r.randint(low, high))]
        return [r.choice([1] * 9 + [-1]) * i for i in sorted(r.sample(ids, min(r.randint(low, high), n)))]

    def contig(name, start, count, most, repeats, between, p_lines):
        """Some lines of a contig, and where the last ends"""
        lines, at = [], start
        for _ in range(count):
            walk = steps(1, most, r.random() < repeats)
            lines.append(Line(*name, at, walk, r.randint(0, 5) if r.random() < p_lines else None))
            at += sum(length[abs(s)] for s in walk) + r.choice(between)
        return lines, at

    refs = ["R", "S", "T"][: r.choice([1, 1, 2, 2, 3])]
    lines, ends = [], []
    for name in [(ref, "0", f"chr{c}") for ref in refs for c in range(r.choice([1, 1, 2]))]:
        new, end = contig(name, r.choice([0, 0, 7, 40]), r.choice([1, 1, 2, 3]), n + 3, 0.4, [0, 1, 9, 30], 0.3)
        lines, ends = lines + new, ends + [(name, end)] * (r.random() < 0.5)
    for name in [(f"H{h}", str(r.choice([1, 2])), f"c{c}") for h in range(r.randint(1, 5)) for c in range(r.choice([1, 1, 2]))]:
        new, end = contig(name, r.choice([0, 0, 3, 17, 1000]), r.randint(1, 4), 12, 0.6, [0, 0, 1, 3, 12, 50], 0.4)
        lines, ends = lines + new, ends + [(name, end)] * (r.random() < 0.9)
    bed = []
    for name, end in ends:
        for _ in range(r.randint(1, 6)):
            start = r.randint(0, end + 20)
            stop = max(0, start + r.choice([0, -5, 1, 1, 2, 8, 10, 25, 100]))
            bed.append(f"{'#'.join(name)}\t{start}\t{stop}{r.choice(['', '', chr(9) + 'x'])}")
            if r.random() < 0.3:
                bed.append(f"{'#'.join(name)}\t{stop}\t{stop + r.choice([1, 4])}")
    bed += r.choices(["", "# a comment", "Z#1#z\t0\t9"], k=r.randint(0, 2))
    r.shuffle(bed)
    r.shuffle(lines)
    body = [f"S\t{i}\t{bases[i]}" for i in r.sample(ids, n)] + lines
    if r.random() < 0.5:
        r.shuffle(body)
    options = ["--tile", str(r.choice([1, 5, 7, 20, 64, 1000])), "--stay", str(r.choice([0, 3, 5, 40, 311]))]
    options += ["--abridge-steps", str(r.choice([0, 1, 2, 5]))] if r.random() < 0.5 else []
    options += ["--abridge-bytes", str(r.choice([0, 1, 60, 200]))] if r.random() < 0.5 else []
    options += ["--sequences"] if not any("*" in b for b in bases.values()) and r.random() < 0.7 else []
    return length, bases, body, bed, r.sample(refs, len(refs)), options


def written(line, length):
    """A W line, or a P line whose name states its start in one of the ways tools do"""
    bp = sum(length[abs(s)] for s in line.steps)
    if line.form is None or not line.steps:
        walk = "".join(f"{'>' if s > 0 else '<'}{abs(s)}" for s in line.steps)
        return "\t".join(["W", line.sample, line.hap, line.contig, str(line.start), str(line.start + bp), walk])
    start, end = line.start, line.start + bp
    suffix = [f"[{start}]", f"#{start}", f"[{start}-{end}]", f":{start}-{end}", f"#{start - 2}[2]", ""][line.form]
    if not bp or (start < 2 and line.form == 4) or (start and line.form == 5):
        suffix = f"[{start}]"
    walk = ",".join(f"{abs(s)}{'+' if s > 0 else '-'}" for s in line.steps)
    return f"P\t{line.sample}#{line.hap}#{line.contig}{suffix}\t{walk}\t*"


def ended(line, length, bases, runs):
    """The lines a line becomes, and how many of its steps are in none: each on a run that the segment has N for, or bases
    it doesn't state"""
    parts, part, at, start, taken = [], [], line.start, line.start, 0
    for s in line.steps:
        i, bp = abs(s), length[abs(s)]
        if any(low < at + bp and high > at for low, high in runs) and bp and (bases[i][0] == "*" or "N" in bases[i].upper()):
            parts, part, start, taken = parts + [(start, part)] * bool(part), [], at + bp, taken + 1
        else:
            part.append(s)
        at += bp
    form = line.form and 0
    return ([line._replace(start=a, steps=p, form=form) for a, p in parts + [(start, part)] * bool(part)] if taken else [line]), taken


def apart(path):
    """A walk file's count of the lines left out, and its rows without that and the places of its blocks, which move with it"""
    text = gzip.open(path, "rt").read()
    count = re.search(r"\tleftout:i:(\d+)", text)
    return int(count[1]), re.sub(r"(?m)^#entry.*\n", "", text.replace(count[0], "", 1))


def outcome(seed):
    length, bases, body, bed, refs, options = graph(random.Random(seed))
    runs = collections.defaultdict(list)
    for row in bed:
        name, *span = (row + "\t\t").split("\t")[:3]
        if name and name[0] != "#" and int(span[0]) < int(span[1]):
            runs[name].append((int(span[0]), int(span[1])))
    lines = [line for line in body if isinstance(line, Line)]
    with tempfile.TemporaryDirectory() as folder:
        at = Path(folder)
        (at / "g.bed").write_text("\n".join(bed) + "\n")

        def run(tool, body, refs, out):
            (at / "g.gfa").write_text("\n".join(written(x, length) if isinstance(x, Line) else x for x in body) + "\n")
            command = [tool, at / "g.gfa", "--walks", "--refs", ",".join(refs), *options, "--gaps", at / "g.bed", "-o", at / out]
            return subprocess.run(command, capture_output=True, text=True)

        new = run(NEW, body, refs, "new")
        if new.returncode:
            plain = run(OLD, body, refs, "plain")
            why = [re.sub(r".*line \d+: |\S*/tmp\S*", "", p.stderr.strip().splitlines()[-1]) for p in (new, plain)]
            return "refused, as without a list" if plain.returncode and why[0] == why[1] else f"seed {seed}: refused: {new.stderr[-300:]}"
        taken, same = 0, 0
        for ref in refs:
            cut, lost, reached = [], 0, {abs(s) for line in lines if line.sample == ref for s in line.steps if length[abs(s)]}
            for x in body:
                parts = [x]
                if isinstance(x, Line) and x.sample != ref:
                    parts, steps = ended(x, length, bases, runs[f"{x.sample}#{x.hap}#{x.contig}"])
                    taken += steps
                    lost += any(length[abs(s)] for s in x.steps) and not any(abs(s) in reached for part in parts for s in part.steps)
                cut += parts
            old = run(OLD, cut, [ref], "old")
            if old.returncode:
                if "names no contig of the GFA" not in old.stderr:
                    return f"seed {seed}: 6.7.0 refuses {ref}'s: {old.stderr[-300:]}"
                continue
            files = [[at / f"{name}.{ref}.walks.gz{end}" for name in ("new", "old")] for end in ("", ".idx")]
            (count, rows), (before, rows_before) = map(apart, files[0])
            if count != lost:
                return f"seed {seed}: {ref}'s says {count} lines left out, not {lost}"
            if rows != rows_before or count == before and any(a.read_bytes() != b.read_bytes() for a, b in files):
                return f"seed {seed}: {ref}'s differs"
            same += 1
    return f"{len(refs)} references, {'lines ended' if taken else 'no line ended'}: the same" if same else "no line left to compare"


with ThreadPoolExecutor() as pool:
    found = collections.Counter(pool.map(outcome, range(FIRST, FIRST + GRAPHS)))
for what, times in sorted(found.items(), key=lambda item: -item[1])[:14]:
    print(f"{times:6d} {what}")
sys.exit(any(what.startswith("seed") for what in found))

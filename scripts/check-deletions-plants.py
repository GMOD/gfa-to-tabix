#!/usr/bin/env python3
"""check-deletions-plants.py <gfa-to-tabix binary>

Writes four small walk files in which bandage-core 40.1.5 says that BAD#1 lacks chr1:100,000-150,000,
and holds each to check-deletions.sh. In one BAD lacks it. In three another walk of BAD's has it.
A row that calls the deletion true has to hold in the first alone, one that calls it false in none.
Then rows that are wrong in one thing each: the ends, the haplotypes, what they wait for.
Reads npm, as check-deletions.sh does."""

import os
import random
import subprocess
import sys
import tempfile
from pathlib import Path

BINARY = sys.argv[1]
CHECK = Path(__file__).with_name("check-deletions.sh")
REFERENCE = "GRCh38#0#chr1"
def steps(*spans):
    return [node for first, last in spans for node in range(first, last + 1)]


# BAD's contigs, by the 1 kb nodes they walk, and whether the deletion is a true one
GRAPHS = {
    "lacks it": ([steps((1, 100), (151, 300))], True),
    "has it on another contig": ([steps((1, 100), (151, 300)), steps((96, 155))], False),
    "has it further along the contig": ([steps((1, 100), (151, 250), (101, 150), (251, 300))], False),
    "has it in a second pass of the contig": ([steps((1, 100), (151, 200), (51, 300))], False),
}
TRUE, FALSE, WAITS = "true, and not drawn", "drawn, and false", "waits for a fix"


def row(expect, start=100000, end=150000, least=1, until="."):
    return f"human\t{REFERENCE}\t60000\t190000\t1346\t{expect}\t{start}\t{end}\t{least}\t{until}\tplanted\n"


def plants():
    """A name, the graph, the row, and what the check has to say of it, or nothing where it holds"""
    for name, (_, true) in GRAPHS.items():
        yield f"BAD {name}, and the row calls it true", name, row("deleted"), None if true else TRUE
        yield f"BAD {name}, and the row calls it false", name, row("not"), FALSE
    lacks = "lacks it"
    yield "the deletion is 5 kb shorter than the row has it", lacks, row("deleted", end=155000), TRUE
    yield "one haplotype has it of the row's two", lacks, row("deleted", least=2), TRUE
    yield "nothing is drawn where the row has a false one", lacks, row("not", start=80000), None
    yield "a false one waits for a fix", lacks, row("not", until="a fix"), WAITS
    yield "a mended one still waits", lacks, row("not", start=80000, until="a fix"), "right now"


def gfa(contigs):
    draw = random.Random(1)
    whole = steps((1, 300))
    walks = [("GRCh38", 0, "chr1", whole)] + [(f"HAP{n}", 1, "c", whole) for n in range(6)]
    walks += [("BAD", 1, f"c{n}", walk) for n, walk in enumerate(contigs)]
    links = {pair for *_, walk in walks for pair in zip(walk, walk[1:])}
    lines = ["H\tVN:Z:1.1\tRS:Z:GRCh38"]
    lines += [f"S\t{node}\t{''.join(draw.choices('ACGT', k=1000))}" for node in whole]
    lines += [f"L\t{a}\t+\t{b}\t+\t0M" for a, b in sorted(links)]
    lines += [f"W\t{sample}\t{haplotype}\t{contig}\t0\t{len(walk)}000\t>{'>'.join(map(str, walk))}"
              for sample, haplotype, contig, walk in walks]
    return "\n".join(lines) + "\n"


def main():
    folder = Path(tempfile.mkdtemp(prefix="deletion-plants-"))
    (folder / "gaps.bed").write_text("")
    for name, (contigs, _) in GRAPHS.items():
        graph = folder / f"{name}.gfa"
        graph.write_text(gfa(contigs))
        subprocess.run([BINARY, graph, "--walks", "--refs", "GRCh38", "-o", folder / name], check=True, capture_output=True)
    failures = []
    for name, graph, text, says in plants():
        variants = folder / "variants.tsv"
        variants.write_text(text)
        run = subprocess.run(["sh", CHECK, "--known", "--name", "human", "--walks", folder / f"{graph}.GRCh38.walks.gz",
                              "--gaps", folder / "gaps.bed", "--variants", variants],
                             capture_output=True, text=True, env={**os.environ, "CORE": "40.1.5", "READER": "14.5.0"})
        found = [line.split("\t")[2] for line in run.stdout.splitlines() if line.count("\t") == 3]
        fails = says in (TRUE, FALSE)
        right = run.returncode == int(fails) and found == ([says] if says else [])
        print(f"{'ok' if right else 'WRONG'}: {name}: {says or 'holds'}")
        if not right:
            failures.append(f"{name}: exit {run.returncode}\n{run.stdout}{run.stderr}")
    if failures:
        sys.exit("\n".join(failures))


main()

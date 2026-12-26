#!/usr/bin/env python3
"""check-deletions-plants.py <gfa-to-tabix binary>

Writes four small walk files in which bandage-core 40.1.5 says that BAD#1 lacks chr1:100,000-150,000,
and holds each to check-deletions.sh. In one BAD lacks it. In three another walk of BAD's has it.
A row that calls the deletion true has to hold in the first alone, one that calls it false in none.
Then rows that are wrong in one thing each: the ends, the haplotypes, what they wait for, the
sequence. And three of dog's hosted variability tracks: one is empty over 2.4 Mb, one a solid block
there. Reads npm and jbrowse.org, as check-deletions.sh does."""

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
TRUE, MANY, FALSE, WAITS = "true, and not drawn", "true, and of too many", "drawn, and false", "waits for a fix"
VARIED, UNREAD = "variability", "can't be read"

DOG = "https://jbrowse.org/demos/dog_pangenome/dog-canfam4-mc"
DOG_ROW = "dog\tcanFam4#0#chr11\t.\t.\tbubbles\tvaried\t8560078\t10955747\t20000\t.\tplanted\n"
COW = "cattle\tbosTau9#0#chr9\t71945000\t71992000\t452\tdeleted\t71959500\t71977972\t99\t.\tplanted\n"
HUMAN = "human\tGRCh38#0#chr1\t152529056\t152636742\t1035\tnot\t152560000\t152570000\t.\t.\tplanted\n"
TRACKS = [
    ("2.4 Mb of dog's chr11 has no bubble", "gapmarks.bubbles", VARIED),
    ("one bubble covers it", "bubbles", VARIED),
    ("the bubbles inside it are there", "inside.bubbles", None),
]


def row(expect, start=100000, end=150000, haplotypes=1, until=".", reference=REFERENCE):
    return f"human\t{reference}\t60000\t190000\t1346\t{expect}\t{start}\t{end}\t{haplotypes}\t{until}\tplanted\n"


def plants():
    """A name, the graph, the row, and what the check has to say of it, or nothing where it holds"""
    for name, (_, true) in GRAPHS.items():
        yield f"BAD {name}, and the row calls it true", name, row("deleted"), None if true else TRUE
        yield f"BAD {name}, and the row calls it false", name, row("not"), FALSE
    lacks = "lacks it"
    yield "the deletion is 5 kb shorter than the row has it", lacks, row("deleted", end=155000), TRUE
    yield "one haplotype has it of the row's two", lacks, row("deleted", haplotypes=2), TRUE
    yield "one haplotype more than the row has", lacks, row("deleted", haplotypes=0), MANY
    yield "nothing is drawn where the row has a false one", lacks, row("not", start=80000), None
    yield "a false one waits for a fix", lacks, row("not", until="a fix"), WAITS
    yield "the file has no such sequence", lacks, row("not", reference="GRCh38#0#1"), UNREAD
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

    def check(name, page, files, text, says):
        variants = folder / "variants.tsv"
        variants.write_text(text)
        run = subprocess.run(["sh", CHECK, "--known", "--name", page, *files, "--gaps", folder / "gaps.bed", "--variants", variants],
                             capture_output=True, text=True, env={**os.environ, "CORE": "40.1.5", "READER": "14.5.0"})
        found = [line.split("\t")[2] for line in run.stdout.splitlines() if line.count("\t") == 3]
        exits = 2 if says == UNREAD else int(says in (TRUE, MANY, FALSE, VARIED))
        right = run.returncode == exits and found == ([says] if says and says != UNREAD else [])
        print(f"{'ok' if right else 'WRONG'}: {name}: {says or 'holds'}")
        if not right:
            failures.append(f"{name}: exit {run.returncode}\n{run.stdout}{run.stderr}")

    for name, graph, text, says in plants():
        check(name, "human", ["--walks", folder / f"{graph}.GRCh38.walks.gz"], text, says)
    # cattle's row is wrong and read in a second or two, and human's hold and take longer
    variants = folder / "pages.tsv"
    variants.write_text(COW + HUMAN * 6)
    run = subprocess.run(["sh", CHECK, "--known", "--page", "cattle,human", "--variants", variants],
                         capture_output=True, text=True, env={**os.environ, "CORE": "40.1.6", "READER": "14.5.0"})
    right = run.returncode == 1 and TRUE in run.stdout
    print(f"{'ok' if right else 'WRONG'}: a page with a fault ends before one without: exit {run.returncode}")
    if not right:
        failures.append(run.stdout + run.stderr)
    for name, file, says in TRACKS:
        check(name, "dog", ["--bubbles", f"{DOG}.{file}.bed.gz"], DOG_ROW, says)
    if failures:
        sys.exit("\n".join(failures))


main()

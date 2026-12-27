#!/usr/bin/env python3
"""check-deletions-plants.py <gfa-to-tabix binary>

Writes three small walk files in which BAD#1 skips chr1:100,000-150,000, and holds each to
check-deletions.sh. In one it has the stretch on another contig, which makes the skip no less true.
In one its assembly has a gap there, which nothing says the length of. Then rows that are wrong in
one thing each: the ends, what they wait for, the sequence and, with a list of moved copies, the
haplotypes. And a bandage-core that still says deletion. And three of dog's hosted variability
tracks: one is empty over 2.4 Mb, one a solid block there. Reads npm and jbrowse.org, as
check-deletions.sh does, and needs bgzip. CORE names another bandage-core than the one below."""

import gzip
import os
import random
import re
import subprocess
import sys
import tempfile
from pathlib import Path

BINARY = sys.argv[1]
CHECK = Path(__file__).with_name("check-deletions.sh")
# the first release whose labels say what a walk does, and the last before it
CORE, BEFORE = os.environ.get("CORE", "42.0.0"), "41.0.0"
REFERENCE = "GRCh38#0#chr1"
def steps(*spans):
    return [node for first, last in spans for node in range(first, last + 1)]


# BAD's contigs, by the 1 kb nodes they walk. Node 301 is N
SKIPS, ELSEWHERE, GAP = "skips it", "skips it and has it on another contig", "has a gap there"
GRAPHS = {
    SKIPS: [steps((1, 100), (151, 300))],
    ELSEWHERE: [steps((1, 100), (151, 300)), steps((96, 155))],
    GAP: [steps((1, 100), (301, 301), (151, 300))],
}
TRUE, NUMBER, FALSE, WAITS = "true, and not drawn", "true, and of another number", "drawn, and false", "waits for a fix"
CALLED, VARIED, UNREAD = "called a deletion or an insertion", "variability", "can't be read"

DOG = "https://jbrowse.org/demos/dog_pangenome/dog-canfam4-mc"
DOG_ROW = "dog\tcanFam4#0#chr11\t.\t.\tbubbles\tvaried\t8560078\t10955747\t20000\t.\tplanted\n"
COW = "cattle\tbosTau9#0#chr9\t71945000\t71992000\t452\tdeleted\t71959500\t71982972\t11\t.\tplanted\n"
HUMAN = "human\tGRCh38#0#chr1\t152529056\t152636742\t1035\tnot\t152560000\t152570000\t.\t.\tplanted\n"
TRACKS = [
    ("2.4 Mb of dog's chr11 has no bubble", "gapmarks.bubbles", VARIED),
    ("one bubble covers it", "bubbles", VARIED),
    ("the bubbles inside it are there", "inside.bubbles", None),
]


def row(expect, start=100000, end=150000, haplotypes=1, until=".", reference=REFERENCE):
    return f"human\t{reference}\t60000\t190000\t1346\t{expect}\t{start}\t{end}\t{haplotypes}\t{until}\tplanted\n"


def plants():
    """A name, the graph, the row, and what the check has to say of it, or nothing where it holds.
    Then who is on the list of moved copies, where there is one, and the bandage-core"""
    for name in (SKIPS, ELSEWHERE):
        yield f"BAD {name}, and the row has a loss there", name, row("deleted"), None
        yield f"BAD {name}, and the row has a skip there", name, row("skipped"), None
        yield f"BAD {name}, and the row has nothing there", name, row("not"), FALSE
    yield f"BAD {GAP}, and the row has a loss there", GAP, row("deleted"), TRUE
    yield "the skip is 5 kb shorter than the row has the loss", SKIPS, row("deleted", end=155000), TRUE
    yield "the skip is 5 kb shorter than the row has it", SKIPS, row("skipped", end=155000), TRUE
    yield "nothing is drawn where the row has a false one", SKIPS, row("not", start=80000), None
    yield "a false one waits for a fix", SKIPS, row("not", until="a fix"), WAITS
    yield "the file has no such sequence", SKIPS, row("not", reference="GRCh38#0#1"), UNREAD
    yield "a mended one still waits", SKIPS, row("not", start=80000, until="a fix"), "right now"
    yield "one skips it, and is not on the list", SKIPS, row("deleted"), None, "HAP1#1"
    yield "one skips it, and is on the list", SKIPS, row("deleted"), NUMBER, "BAD#1"
    yield "one skips it, is on the list, and lost nothing", SKIPS, row("deleted", haplotypes=0), None, "BAD#1"
    yield "one skips it, of the row's two", SKIPS, row("deleted", haplotypes=2), NUMBER, "HAP1#1"
    yield "the label says deletion", SKIPS, row("deleted"), CALLED, None, BEFORE


def gfa(contigs):
    draw = random.Random(1)
    whole = steps((1, 300))
    walks = [("GRCh38", 0, "chr1", whole)] + [(f"HAP{n}", 1, "c", whole) for n in range(6)]
    walks += [("BAD", 1, f"c{n}", walk) for n, walk in enumerate(contigs)]
    links = {pair for *_, walk in walks for pair in zip(walk, walk[1:])}
    lines = ["H\tVN:Z:1.1\tRS:Z:GRCh38"]
    lines += [f"S\t{node}\t{''.join(draw.choices('ACGT', k=1000))}" for node in whole] + [f"S\t301\t{'N' * 1000}"]
    lines += [f"L\t{a}\t+\t{b}\t+\t0M" for a, b in sorted(links)]
    lines += [f"W\t{sample}\t{haplotype}\t{contig}\t0\t{len(walk)}000\t>{'>'.join(map(str, walk))}"
              for sample, haplotype, contig, walk in walks]
    return "\n".join(lines) + "\n"


def main():
    folder = Path(tempfile.mkdtemp(prefix="deletion-plants-"))
    walks = {name: folder / f"{name}.GRCh38.walks.gz" for name in GRAPHS}
    for name, contigs in GRAPHS.items():
        graph = folder / f"{name}.gfa"
        graph.write_text(gfa(contigs))
        subprocess.run([BINARY, graph, "--walks", "--refs", "GRCh38", "-o", folder / name], check=True, capture_output=True)
        # where the assembly's N are, in the graph that has some
        (folder / f"{name}.bed").write_text("BAD#1#c0\t100000\t101000\n" if name == GAP else "")
    failures = []

    def check(name, page, files, text, says, core=CORE):
        variants = folder / "variants.tsv"
        variants.write_text(text)
        run = subprocess.run(["sh", CHECK, "--known", "--name", page, *files, "--variants", variants],
                             capture_output=True, text=True, env={**os.environ, "CORE": core, "READER": "14.7.0"})
        found = [line.split("\t")[2] for line in run.stdout.splitlines() if line.count("\t") == 3]
        exits = 2 if says == UNREAD else int(says in (TRUE, NUMBER, FALSE, CALLED, VARIED))
        right = run.returncode == exits and found == ([says] if says and says != UNREAD else [])
        print(f"{'ok' if right else 'WRONG'}: {name}: {says or 'holds'}")
        if not right:
            failures.append(f"{name}: exit {run.returncode}\n{run.stdout}{run.stderr}")

    def plant(name, graph, text, says, listed=None, core=CORE):
        files = ["--walks", walks[graph], "--gaps", folder / f"{graph}.bed"]
        if listed:
            made = re.search(r"graph:Z:\S+", gzip.open(walks[graph], "rt").readline())[0]
            line = "\t".join(["chr1", "100000", "150000", "100000-150000", "150000-150000", listed])
            (folder / "moved.bed").write_text(f"# {made} reference:Z:GRCh38\n{line}\n")
            subprocess.run(["bgzip", "-f", folder / "moved.bed"], check=True)
            files += ["--moved", folder / "moved.bed.gz"]
        check(name, "human", files, text, says, core)

    for planted in plants():
        plant(*planted)
    # cattle's row is wrong and read in a second or two, and human's hold and take longer
    variants = folder / "pages.tsv"
    variants.write_text(COW + HUMAN * 6)
    run = subprocess.run(["sh", CHECK, "--known", "--page", "cattle,human", "--variants", variants],
                         capture_output=True, text=True, env={**os.environ, "CORE": CORE, "READER": "14.7.0"})
    right = run.returncode == 1 and TRUE in run.stdout
    print(f"{'ok' if right else 'WRONG'}: a page with a fault ends before one without: exit {run.returncode}")
    if not right:
        failures.append(run.stdout + run.stderr)
    for name, file, says in TRACKS:
        check(name, "dog", ["--bubbles", f"{DOG}.{file}.bed.gz"], DOG_ROW, says)
    if failures:
        sys.exit("\n".join(failures))


main()

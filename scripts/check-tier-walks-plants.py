#!/usr/bin/env python3
"""check-tier-walks-plants.py <gfa-to-tabix binary>

Builds the walk file, its events file and two tiers of a small graph. The tier folded
from the walk file's own graph must pass check-tier-walks.py. One folded from the graph
without what the haplotypes' alignments added, as minigraph's own is, must fail, and so
must the good tier with a change taken out or moved. Run in CI."""

import gzip
import re
import subprocess
import sys
import tempfile
from pathlib import Path

BINARY = sys.argv[1]
CHECK = Path(__file__).with_name("check-tier-walks.py")
# reference 1 to 7; 11 a 15 kb insertion in both haplotypes, 12 a 12 kb one in h2
# alone, and the links 3-5 a 20 kb deletion in both and 5-7 one of 11 kb in h1
LENGTHS = {1: 30_000, 2: 30_000, 3: 30_000, 4: 20_000, 5: 30_000, 6: 11_000, 7: 30_000, 11: 15_000, 12: 12_000}
WALKS = {"ref#0": "1 2 3 4 5 6 7", "h1#1": "1 11 2 3 5 7", "h2#1": "1 11 2 12 3 5 6 7"}


def gfa(walks):
    links = {pair for walk in walks.values() for pair in zip(walk.split(), walk.split()[1:])}
    nodes = {n for walk in walks.values() for n in walk.split()}
    lines = ["H\tVN:Z:1.1\tRS:Z:ref"]
    lines += [f"S\t{n}\t*\tLN:i:{LENGTHS[int(n)]}" for n in sorted(nodes, key=int)]
    lines += [f"L\t{a}\t+\t{b}\t+\t0M" for a, b in sorted(links)]
    for name, walk in walks.items():
        sample, haplotype = name.split("#")
        bp = sum(LENGTHS[int(n)] for n in walk.split())
        lines.append(f"W\t{sample}\t{haplotype}\tchr1\t0\t{bp}\t" + "".join(f">{n}" for n in walk.split()))
    return "\n".join(lines) + "\n"


def main():
    folder = Path(tempfile.mkdtemp(prefix="tier-walks-plants-"))

    def run(*command):
        subprocess.run([BINARY, *map(str, command)], check=True, capture_output=True)

    def fold(name, text):
        (folder / f"{name}.gfa").write_text(text)
        run("fold", folder / f"{name}.gfa", "--below", 10_000, "--reference", "ref", "-o", folder / name)
        with gzip.open(folder / f"{name}.graph.bed.gz", "rt") as tier:
            return tier.read().splitlines(True)

    good = fold("good", gfa(WALKS))
    # what minigraph's own graph lacks: the 15 kb insertion, which both haplotypes align past
    other = fold("other", gfa({**WALKS, "h1#1": "1 2 3 5 7", "h2#1": "1 2 12 3 5 6 7"}))
    run(folder / "good.gfa", "--walks", "--refs", "ref", "-o", folder / "good")
    run("events", folder / "good.ref.walks.gz", "-o", folder / "good")
    gap = folder / "gap.txt"
    gap.write_text("chr1\t90000\t110000\n")

    def verdict(rows, *options):
        path = folder / "tier.graph.bed.gz"
        with gzip.open(path, "wt") as tier:
            tier.writelines(rows)
        found = subprocess.run([sys.executable, CHECK, path, folder / "good.events.gz", "--below", "10000", *map(str, options)],
                               capture_output=True, text=True)
        return found.returncode, found.stdout + found.stderr

    def is_link(row, a, b):
        return row.split("\t")[3:6] == ["L", a, b]

    without = lambda a, b: [row for row in good if not is_link(row, a, b)]
    moved = [re.sub(r"\t45000\b", "\t90000", row) for row in good]
    assert moved != good
    plants = {
        "a tier folded from a graph without the walks' insertion": other,
        "a deletion's link missing": without("3+", "5+"),
        "an insertion's way in missing": without("1+", "11+"),
        "an insertion four times too long": moved,
    }
    failures = []
    code, said = verdict(good)
    if code or "0 of 4 missing" not in said:
        failures.append(f"the good tier: {said}")
    code, said = verdict(without("3+", "5+"), "--gaps", gap)
    if code or "1 over reference at least half N" not in said:
        failures.append(f"a deletion over a gap is counted: {said}")
    for name, rows in plants.items():
        code, said = verdict(rows)
        caught = code == 1 and "FAIL all changes: 1 of 4 missing" in said
        print(f"{'caught' if caught else 'MISSED'}: {name}")
        if not caught:
            failures.append(f"{name}: {said}")
    if failures:
        sys.exit("\n".join(failures))
    print(f"the good tier passes and all {len(plants)} planted faults are caught")


main()

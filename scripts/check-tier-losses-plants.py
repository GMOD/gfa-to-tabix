#!/usr/bin/env python3
"""check-tier-losses-plants.py <gfa-to-tabix binary>

Builds the walk file, its events file and a tier of a small graph, and holds tiers that lack something of it to that one
with check-tier-losses.py. It must fail each that lacks a deletion some haplotype carries, and none that lacks what no
haplotype does, or none can tell. Run in CI."""

import gzip
import subprocess
import sys
import tempfile
from pathlib import Path

BINARY = sys.argv[1]
CHECK = Path(__file__).with_name("check-tier-losses.py")
# reference 1 to 7, 30 kb each. h1 has 15 kb, 12, after 1 by way of 11. By 11 too, h2 and h3 go on to 13, and from there
# to 3 and to 5: two deletions that end in one small allele. h4 has 4 to 6 turned round and lacks 5 in it. h5 has a gap, 14,
# in place of 3. h6 has 15 after 4, and h7 has it in place of 6, so 4, 15 and 7 make a way that neither has
LENGTHS = {**{n: 30_000 for n in range(1, 8)}, 11: 200, 12: 15_000, 13: 300, 14: 300, 15: 400}
WALKS = {
    "ref#0": ">1>2>3>4>5>6>7",
    "h1#1": ">1>11>12>2>3>4>5>6>7",
    "h2#1": ">1>11>13>3>4>5>6>7",
    "h3#1": ">1>11>13>5>6>7",
    "h4#1": ">1>2>3<6<4>7",
    "h5#1": ">1>2>14>4>5>6>7",
    "h6#1": ">1>2>3>4>15>5>6>7",
    "h7#1": ">1>2>3>4>5>15>7",
}


def steps(walk):
    parts = walk.replace(">", " +").replace("<", " -").split()
    return [(part[1:], part[0]) for part in parts]


def gfa(walks, without=()):
    links = {(*a, *b) for walk in walks.values() for a, b in zip(steps(walk), steps(walk)[1:])} - set(without)
    lines = ["H\tVN:Z:1.1\tRS:Z:ref"]
    lines += [f"S\t{n}\t{('N' if n == 14 else 'A') * bp}" for n, bp in LENGTHS.items()]
    lines += [f"L\t{a}\t{x}\t{b}\t{y}\t0M" for a, x, b, y in sorted(links)]
    for name, walk in walks.items():
        bp = sum(LENGTHS[int(n)] for n, _ in steps(walk))
        lines.append(f"W\t{name.replace('#', chr(9))}\tchr1\t0\t{bp}\t{walk}")
    return "\n".join(lines) + "\n"


def main():
    folder = Path(tempfile.mkdtemp(prefix="tier-losses-plants-"))

    def run(*command):
        subprocess.run([BINARY, *map(str, command)], check=True, capture_output=True)

    def fold(name, text, *options):
        (folder / f"{name}.gfa").write_text(text)
        run("fold", folder / f"{name}.gfa", "--below", 10_000, "--reference", "ref", *options, "-o", folder / name)
        return folder / f"{name}.graph.bed.gz"

    good = fold("good", gfa(WALKS))
    run("gaps", folder / "good.gfa", "-o", folder / "gaps.bed")
    run(folder / "good.gfa", "--walks", "--refs", "ref", "--gaps", folder / "gaps.bed", "-o", folder / "good")
    run("events", folder / "good.ref.walks.gz", "-o", folder / "good")

    def without(name, a, b):
        rows = gzip.open(good, "rt").read().splitlines(True)
        kept = [row for row in rows if row.split("\t")[3:6] != ["L", a, b]]
        assert len(kept) == len(rows) - 1, (a, b, [row.split("\t")[4:6] for row in rows if row.split("\t")[3] == "L"])
        with gzip.open(folder / f"{name}.graph.bed.gz", "wt") as tier:
            tier.writelines(kept)
        return folder / f"{name}.graph.bed.gz"

    def written(name, text):
        (folder / name).write_text(text)
        return folder / name

    turned, listed = without("turned", "6-", "4-"), written("list.tsv", "ref#0#chr1\t120000\t153000\tskip\t1\tcallset DEL-1\n")
    # with 4 to 6 not joined, and the list's end 3 kb on in 6
    by_list = fold("listed", gfa(WALKS, [("6", "-", "4", "-")]), "--add", listed)
    # each new tier, what it is said to lack, and whether that is a fault
    cases = {
        "nothing": (good, (), "lost with carriers 0", False),
        "two deletions that end in one small allele": (
            without("small", "11+", "13+"), (), "lost with carriers 2,", True),
        "a deletion read backwards in an inversion": (turned, (), "lost with carriers 1,", True),
        "a deletion over reference that is N": (
            turned, ("--gaps", written("n.tsv", "chr1\t121000\t149000\n")), "over N 1,", False),
        "a deletion of a haplotype with a gap there": (without("parted", "2+", "14+"), (), "that no walk has 1", False),
        "one under the threshold without its N": (
            turned, ("--gaps", written("part.tsv", "chr1\t121000\t126000\n"), "--below", 26_000), "without its N 1,", False),
        "one that a list has 3 kb longer": (by_list, ("--add", listed), "with a published end 1,", False),
        "the same with no list": (by_list, (), "lost with carriers 1,", True),
        "a way that two haplotypes make together": (without("joined", "4+", "15+"), (), "that no walk has 1", False),
    }
    failures = []
    for name, (new, options, says, is_fault) in cases.items():
        below = () if "--below" in options else ("--below", 10_000)
        command = [sys.executable, CHECK, good, new, folder / "good.events.gz", *below, *options]
        run_of = subprocess.run(list(map(str, command)), capture_output=True, text=True)
        right = run_of.returncode == is_fault and says in run_of.stdout
        print(f"{'right' if right else 'WRONG'}: a tier that lacks {name}{', a fault' if is_fault else ''}")
        if not right:
            failures.append(f"{name}: {run_of.stdout}{run_of.stderr}")
    if failures:
        sys.exit("\n".join(failures))
    print(f"all {len(cases)} tiers are judged right")


main()

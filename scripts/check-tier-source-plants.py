#!/usr/bin/env python3
"""check-tier-source-plants.py <gfa-to-tabix binary>

Builds a tier of a small graph with fold --add --drop-n-skips, which
check-tier-source.py must pass, then plants one fault at a time, each of which it
must fail on under the heading named here. Run in CI."""

import gzip
import random
import subprocess
import sys
import tempfile
from pathlib import Path

BINARY = sys.argv[1]
CHECK = Path(__file__).with_name("check-tier-source.py")
BELOW = "1000"
# r2 is an assembly gap, a1 a 1.5 kb insertion, a2 one that folds, and b1 and c1,
# 100 bp each and 40 bp apart on one sequence, one route past r4's 4 kb. d1 is an
# insertion that leads on through f1, before its own end, e1, that leads nowhere.
# g1 to g3 are a haplotype past r4's 4 kb with an assembly gap, g2, in the middle.
# Another haplotype has a gap that lies on r2's N, past which it jumps to r5.
# r5 turns back on itself at its end. h1 is an insertion with a gap inside it, i1 and i2
# a route past r4 with one over where they meet, and j1 an insertion with ten N, none by
# another. r3 ends in a lone N, and r6 in a gap, from which a haplotype jumps to r8
REFERENCE = [("r1", 0, 3000), ("r2", 3000, 5000), ("r3", 5000, 8000), ("r4", 8000, 12000), ("r5", 12000, 20000),
             ("r6", 20000, 21500), ("r7", 21500, 24000), ("r8", 24000, 25000)]
ALLELES = [("a1", "alt", 0, 1500), ("a2", "alt", 1500, 1700), ("b1", "alt2", 0, 100), ("c1", "alt2", 140, 240),
           ("d1", "alt3", 0, 1500), ("e1", "alt3", 1500, 1600), ("f1", "alt4", 0, 100),
           ("g1", "alt5", 0, 60), ("g2", "alt5", 60, 160), ("g3", "alt5", 160, 220),
           ("h1", "alt6", 0, 1500), ("i1", "alt7", 0, 60), ("i2", "alt7", 60, 120), ("j1", "alt8", 0, 1200)]
# where the N of a segment that has other bases too start and end
PARTLY = {"r3": [(2999, 3000)], "r6": [(1488, 1500)], "h1": [(700, 800)], "i1": [(54, 60)], "i2": [(0, 6)],
          "j1": [(at, at + 1) for at in range(100, 1100, 100)]}
LINKS = ["r1+r2+", "r2+r3+", "r3+r4+", "r4+r5+", "r1+r3+", "r3+r5+", "r3+a1+", "a1+r4+", "r4+a2+", "a2+r5+", "r3+b1+", "b1+c1+",
         "c1+r5+", "r4+d1+", "d1+e1+", "d1+f1+", "f1+r5+", "r5+r5-", "r3+g1+", "g1+g2+", "g2+g3+", "g3+r5+", "r2+r5+",
         "r5+r6+", "r6+r7+", "r7+r8+", "r6+r8+", "r4+h1+", "h1+r5+", "r3+i1+", "i1+i2+", "i2+r5+", "r7+j1+", "j1+r8+"]
LIST = ["chr 13000 15000 skip 3 callset DEL-1", "chr 16000 18500 inversion 2 callset INV-1"]


def gfa(reference=REFERENCE, links=LINKS, gaps=("r2", "g2"), partly=PARTLY):
    draw = random.Random(1)
    lines = []
    placed = [(name, "chr", start, end, 0) for name, start, end in reference] + [(*allele, 1) for allele in ALLELES]
    for name, sequence, start, end, rank in placed:
        bases = ["N"] * (end - start) if name in gaps else draw.choices("ACGT", k=end - start)
        for low, high in partly.get(name, ()):
            bases[low:high] = "N" * (high - low)
        lines.append(f"S\t{name}\t{''.join(bases)}\tSN:Z:{sequence}\tSO:i:{start}\tSR:i:{rank}")
    for link in links:
        a, b = link[:-1].replace("-", "+").rsplit("+", 1)
        lines.append(f"L\t{a}\t{link[len(a)]}\t{b}\t{link[-1]}\t0M")
    return "\n".join(lines) + "\n"


def changes(lines=LIST):
    return "".join("\t".join(line.split(" ", 5)) + "\n" for line in lines)


def main():
    folder = Path(tempfile.mkdtemp(prefix="tier-plants-"))

    def write(name, text):
        (folder / name).write_text(text)
        return str(folder / name)

    def fold(graph, name, *options):
        prefix = folder / name
        subprocess.run([BINARY, "fold", graph, "--below", BELOW, *options, "-o", prefix],
                       check=True, capture_output=True)
        with gzip.open(f"{prefix}.graph.bed.gz", "rt") as tier:
            return [row.split("\t") for row in tier.read().splitlines()]

    graph, listed = write("graph.gfa", gfa()), write("list.tsv", changes())
    good = fold(graph, "good", "--add", listed, "--drop-n-skips")

    def verdict(rows, against=listed):
        path = folder / "tier.graph.bed.gz"
        with gzip.open(path, "wt") as tier:
            tier.writelines("\t".join(map(str, row)) + "\n" for row in rows)
        run = subprocess.run([sys.executable, CHECK, path, graph, "--below", BELOW, "--add", against, "--drop-n-skips"],
                             capture_output=True, text=True)
        return run.returncode, run.stdout + run.stderr

    def is_link(row, a, b):
        return row[3:6] == ["L", a, b]

    def without(drop):
        rows = [row for row in good if not drop(row)]
        assert len(rows) < len(good)
        return rows

    def changed(change):
        rows = [change(list(row)) for row in good]
        assert rows != good
        return rows

    def swap(old, new):
        return changed(lambda row: [new if column == old else column for column in row])

    def one(row, at, value, when):
        if when(row):
            row[at] = value
        return row

    # a change listed 40 bp from r4's start, where the insertion comes back: fold
    # refuses the list, so the cuts and the link are made by hand
    near = [r for r in REFERENCE if r[0] != "r4"]
    near += [("r4", 8000, 8040), ("r4.8040", 8040, 11000), ("r4.11000", 11000, 12000)]
    links = [link.replace("r4+", "r4.11000+", 1) if link.startswith("r4+") else link for link in LINKS]
    links += ["r4+r4.8040+", "r4.8040+r4.11000+", "r4+r4.11000+"]
    crowded = fold(write("near.gfa", gfa(near, links)), "near", "--drop-n-skips")
    beside = write("near.tsv", changes(["chr 8040 11000 skip 1 callset DEL-2"]))
    refused = subprocess.run([BINARY, "fold", graph, "--below", BELOW, "--add", beside, "-o", folder / "refused"],
                             capture_output=True, text=True)

    def folded_without(*lost):
        """The tier of the graph less some links, as a writer that loses them before it merges makes it"""
        links = [link for link in LINKS if link not in lost]
        name = "lost" + "".join(c for c in "".join(lost) if c.isalnum())
        return fold(write(f"{name}.gfa", gfa(links=links)), name, "--add", listed, "--drop-n-skips")

    # the graph with other bases in place of a gap's N, whose tier keeps what goes through it
    def filled(name, *gaps, without=()):
        partly = {segment: spans for segment, spans in PARTLY.items() if segment not in without}
        return fold(write(f"{name}.gfa", gfa(gaps=gaps, partly=partly)), name, "--add", listed, "--drop-n-skips")

    # the fold merges r1 to r3, whose joins no other kept link shares, into r1
    invented = "chr 0 18500 L r1+ r5.18500+ chr 0 8000 0 chr 18500 20000 0".split()
    plants = {
        "a link in neither the graph nor the list": ("invented", good + [invented]),
        "a listed skip missing": ("missing", without(lambda r: is_link(r, "r5+", "r5.15000+"))),
        "a listed inversion's link missing": ("missing", without(lambda r: is_link(r, "r5.15000+", "r5.16000-"))),
        "a listed end moved 200 bp": ("missing", swap("13000", "13200")),
        "one strand of an inversion wrong": ("missing", changed(lambda r: one(r, 5, "r5.16000+", lambda r: is_link(r, "r5.15000+", "r5.16000-")))),
        "an allele missing": ("missing", without(lambda r: "a1" in {c.rstrip("+-") for c in r[4:6]})),
        "a route of small alleles missing": ("missing", without(lambda r: {"b1", "c1"} & {c.rstrip("+-") for c in r[4:6]})),
        "the small skip a route runs through missing": ("missing", without(lambda r: is_link(r, "b1+", "c1+"))),
        "an allele kept and both its links missing": ("missing", without(lambda r: r[3] == "L" and "a1" in {c.rstrip("+-") for c in r[4:6]})),
        "an allele kept and one of its links missing": ("missing", without(lambda r: is_link(r, "a1+", "r4+"))),
        "two reference segments that abut unjoined": ("missing", without(lambda r: is_link(r, "r4+", "r5+"))),
        "the reference unjoined at a listed end": ("missing", without(lambda r: is_link(r, "r5+", "r5.13000+"))),
        "an allele's way in lost before the merge": ("missing", folded_without("r3+a1+")),
        "both an allele's links lost before the merge": ("missing", folded_without("r3+a1+", "a1+r4+")),
        "a route's small skip lost before the merge": ("missing", folded_without("b1+c1+")),
        "an allele's way on, short of its end, lost before the merge": ("missing", folded_without("d1+f1+")),
        "the rest of that way lost before the merge": ("missing", folded_without("f1+r5+")),
        "a turn at the reference's end lost before the merge": ("missing", folded_without("r5+r5-")),
        "a skip that is no gap missing": ("missing", without(lambda r: is_link(r, "r1+", "r5+"))),
        "a gap in the reference drawn as a skip": ("gaps", filled("r2", "g2")),
        "a gap in a haplotype drawn as an allele": ("gaps", filled("g2", "r2")),
        "a jump from a gap that lies on the reference's": ("gaps", good + ["chr 0 20000 L r1+ r5+ chr 0 5000 0 chr 12000 13000 0".split()]),
        "a gap inside an insertion drawn": ("gaps", filled("h1", "r2", "g2", without=("h1",))),
        "such an insertion kept with no link": ("gaps", good + ["alt6 0 1500 N h1 1".split()]),
        "a gap over two segments drawn as an allele": ("gaps", filled("i1", "r2", "g2", without=("i1", "i2"))),
        "a jump from a reference segment that ends in a gap": ("gaps", filled("r6", "r2", "g2", without=("r6",))),
        "an insertion with ten N apart missing": ("missing", without(lambda r: "j1" in {c.rstrip("+-") for c in r[4:6]})),
        "a stretch of reference missing": ("missing", without(lambda r: r[3:5] == ["N", "r4"])),
        "reference twice": ("invented", changed(lambda r: one(r, 8, "12500", lambda r: r[3:5] == ["N", "r4"]))),
        "a segment ten times too long": ("invented", changed(lambda r: one(r, 8, "15000", lambda r: r[3:5] == ["N", "a1"]))),
        "every change missing": ("missing", without(lambda r: r[3] == "L" and (r[6] != r[10] or r[8] != r[11]))),
        "a change listed beside one of the graph's": ("crowded", crowded, beside),
        "a list line that names no source": ("the list", good, write("bare.tsv", changes([LIST[0], "chr 16000 18500 inversion 2 "]))),
        "a list line on a sequence the graph lacks": ("missing", good, write("other.tsv", changes([*LIST, "chr9 100 3000 skip 1 x DEL"]))),
    }
    code, said = verdict(good)
    failures = []
    if code != 0:
        failures.append(f"the good tier fails:\n{said}")
    if refused.returncode == 0 or "is 40 bp from" not in refused.stderr:
        failures.append(f"fold took a change listed 40 bp from another: {refused.stderr}")
    for name, (heading, rows, *against) in plants.items():
        code, said = verdict(rows, *against)
        caught = code == 1 and any(line.strip().removeprefix("FAIL ").startswith(f"{heading}:") for line in said.splitlines())
        print(f"{'caught' if caught else 'MISSED'}: {name}")
        if not caught:
            failures.append(f"{name}, not under {heading}:\n{said}")
    # a plain GFA of two chromosomes whose chr1 insertion, s7, holds a piece, s8, that
    # a chr2 walk of a haplotype listed first reaches first, so it is named on chr2
    bases = {"1": 3000, "2": 3000, "3": 3000, "4": 3000, "5": 3000, "7": 2000, "8": 300, "9": 2000}
    links = ["1+2+", "2+3+", "4+5+", "1+7+", "7+8+", "8+9+", "9+2+", "4+8+", "8+5+"]
    walks = [("ref", 0, "chr1", "123"), ("ref", 0, "chr2", "45"), ("a", 1, "chr2", "485"), ("b", 1, "chr1", "178923")]
    crossing = "".join(f"S\t{n}\t*\tLN:i:{bp}\n" for n, bp in bases.items())
    crossing += "".join(f"L\t{k[0]}\t{k[1]}\t{k[2]}\t{k[3]}\t0M\n" for k in links)
    crossing += "".join(f"W\t{s}\t{h}\t{c}\t0\t{sum(bases[n] for n in w)}\t{''.join('>' + n for n in w)}\n" for s, h, c, w in walks)
    plain = write("crossing.gfa", crossing)
    rows = fold(plain, "crossing", "--reference", "ref")
    subprocess.run([BINARY, plain, "--reference", "ref", "--layout", "contig", "-o", folder / "contig"], check=True, capture_output=True)

    def whole(rows):
        path = folder / "crossing.tier.gz"
        with gzip.open(path, "wt") as tier:
            tier.writelines("\t".join(row) + "\n" for row in rows)
        run = subprocess.run([sys.executable, CHECK, path, plain, "--below", BELOW, "--index", folder / "contig.graph.bed.gz"],
                             capture_output=True, text=True)
        return run.returncode, run.stdout + run.stderr

    code, said = whole(rows)
    if code or "read whole" not in said:
        failures.append(f"a good tier whose links join two chromosomes fails, or is not read whole:\n{said}")
    lacking = [row for row in rows if not is_link(row, "7+", "8+")]
    assert len(lacking) < len(rows)
    code, said = whole(lacking)
    print(f"{'caught' if code == 1 else 'MISSED'}: a link between chromosomes missing")
    if code != 1:
        failures.append(f"a link between chromosomes missing:\n{said}")
    if failures:
        sys.exit("\n".join(failures))
    print(f"the good tier passes and all {len(plants) + 1} planted faults are caught")


main()

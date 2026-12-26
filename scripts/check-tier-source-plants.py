#!/usr/bin/env python3
"""check-tier-source-plants.py <gfa-to-tabix binary>

Builds a tier of a small graph with fold --add --drop-n-skips, which
check-tier-source.py must pass, then plants one fault at a time, each of which it
must fail on under the heading named here. Run in CI."""

import collections
import gzip
import itertools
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
# another. r3 ends in a lone N, and r6 in a gap, from which a haplotype jumps to r8.
# k1 is 100 bp in place of r2's gap, and l1 and m1 a route of 100 bp past it
REFERENCE = [("r1", 0, 3000), ("r2", 3000, 5000), ("r3", 5000, 8000), ("r4", 8000, 12000), ("r5", 12000, 20000),
             ("r6", 20000, 21500), ("r7", 21500, 24000), ("r8", 24000, 25000)]
ALLELES = [("a1", "alt", 0, 1500), ("a2", "alt", 1500, 1700), ("b1", "alt2", 0, 100), ("c1", "alt2", 140, 240),
           ("d1", "alt3", 0, 1500), ("e1", "alt3", 1500, 1600), ("f1", "alt4", 0, 100),
           ("g1", "alt5", 0, 60), ("g2", "alt5", 60, 160), ("g3", "alt5", 160, 220),
           ("h1", "alt6", 0, 1500), ("i1", "alt7", 0, 60), ("i2", "alt7", 60, 120), ("j1", "alt8", 0, 1200),
           ("k1", "alt9", 0, 100), ("l1", "alt10", 0, 50), ("m1", "alt11", 0, 50)]
# where the N of a segment that has other bases too start and end
PARTLY = {"r3": [(2999, 3000)], "r6": [(1488, 1500)], "h1": [(700, 800)], "i1": [(54, 60)], "i2": [(0, 6)],
          "j1": [(at, at + 1) for at in range(100, 1100, 100)]}
LINKS = ["r1+r2+", "r2+r3+", "r3+r4+", "r4+r5+", "r1+r3+", "r3+r5+", "r3+a1+", "a1+r4+", "r4+a2+", "a2+r5+", "r3+b1+", "b1+c1+",
         "c1+r5+", "r4+d1+", "d1+e1+", "d1+f1+", "f1+r5+", "r5+r5-", "r3+g1+", "g1+g2+", "g2+g3+", "g3+r5+", "r2+r5+",
         "r5+r6+", "r6+r7+", "r7+r8+", "r6+r8+", "r4+h1+", "h1+r5+", "r3+i1+", "i1+i2+", "i2+r5+", "r7+j1+", "j1+r8+",
         "r1+k1+", "k1+r3+", "r1+l1+", "l1+m1+", "m1+r3+"]
LIST = ["chr 13000 15000 skip 3 callset DEL-1", "chr 16000 18500 inversion 2 callset INV-1"]
# Plain GFAs of two chromosomes, which are read by their index: how many groups the links of each
# join its sequences in, its walks over these segments beside the reference's, and a link of its tier
BASES = {"1": 3000, "2": 3000, "3": 3000, "4": 3000, "5": 3000, "7": 2000, "8": 300, "9": 2000}
WALKS = [("ref", 0, "chr1", "123"), ("ref", 0, "chr2", "45")]
PLAIN = {
    "chromosomes that no link joins": (2, [("a", 1, "chr1", "1723"), ("a", 1, "chr2", "495")], "7+ 2+"),
    "an assembly that swaps their names": (2, [("a", 1, "chr2", "1723"), ("a", 1, "chr1", "495")], "7+ 2+"),
    # chr1's insertion, s7, holds a piece, s8, that a chr2 walk of a haplotype listed first reaches
    # first, so it is named on chr2
    "chromosomes that links join": (1, [("a", 1, "chr2", "485"), ("b", 1, "chr1", "178923")], "7+ 8+"),
}
# r1 p q r3 is a way over the gap, by links that a's haplotype and b's, a contig that starts there, take too
HANGS = "r1+p+ p+q+ q+a+ a+r3+ b+q+ q+r3+"
# What a tier lacks for a gap, one of each kind check-tier-source.py lets go, in a graph of its own: r1 and r3
# have the bp of a gap's reference, r2, between them. Each has the alleles, by sequence and bp, the links, how much of
# r2 has to be N for the change to go, and how the checker names it. With 10 bp less of N it is a change like any
# other, which the tier made with them has lost
GAPPED = {
    "a skip under the threshold without its N": (1500, "", "r1+r3+", 501, "skip"),
    "a small allele": (4000, "a 100", "r1+a+ a+r3+", 2000, "allele"),
    "an allele that hangs by small ones": (4000, "p 50 a 1200 q 50", "r1+p+ p+a+ a+q+ q+r3+", 2000, "allele"),
    "a route of small alleles": (4000, "p 50 q 50", "r1+p+ p+q+ q+r3+", 2000, "route"),
    "a link that joins two alleles past it": (
        4000, "a.1 100 a.2 4000 b.1 4000 b.2 100", "r1+a.1+ a.1+a.2+ a.2+r3+ r1+b.1+ b.1+b.2+ b.2+r3+ a.1+b.2+", 2000, "link"),
    # a.1 stays as b's way back
    "the rest of an allele that stays in part": (
        4000, "p 50 a.1 600 a.2 600 q 50 b 3500", "r1+p+ p+a.1+ a.1+a.2+ a.2+q+ q+r3+ a.1+b+ b+r3+", 2000, "allele"),
}
# h goes from s1 to s6 by s7, a gap and s9, and g from s7 to s9 with no gap, then by s10 to s2. i goes h's way with no gap
BESIDE = {"1": 1000, "2": 1000, "3": 3000, "4": 1000, "6": 1000, "7": 100, "8": 100, "9": 100, "10": 100}
BESIDE_WALKS = [("ref", 0, "chr1", ["1", "2", "3", "4", "6"]), ("h", 1, "c", ["1", "7", "8", "9", "6"]),
                ("g", 1, "c", ["1", "7", "9", "10", "2"])]

# A reference of 3 kb segments, and walks that turn. The first of each is what a tier is held to, and the second what
# it is made of, by a fold with --straight-turns or without
WHOLE, HALF, OTHER_HALF, LARGE = ">1>7<3<2>4>5>6", ">1>2>3>4<5", "<5>6", ">1>8<3<2>4>5>6"
TURNED = {
    "halves of two haplotypes drawn as an inversion": ([("h", HALF), ("g", OTHER_HALF)], [("h", HALF), ("h", OTHER_HALF)], True),
    "an inversion on two contigs of a haplotype missing": ([("h", HALF), ("h", OTHER_HALF)], [("h", HALF), ("g", OTHER_HALF)], True),
    "a small allele drawn round a turn": ([("h", WHOLE)], [("h", WHOLE)], False),
    "a larger one that is shorter than what it passes drawn round a turn": ([("h", LARGE)], [("h", LARGE)], False),
}
# the same with no walks, by the order of the places
UNWALKED = ["r1+r2+", "r2+r3+", "r3+r4+", "r1+x+", "x+r3-", "r2-r4+"]

# Alleles by sequence and bp and their links, beside a reference of five segments of 3 kb, and what a tier can't lack of the
# links or can have. x hangs from two starts, those of r2 and r5. By the nearest it is a small insertion, and one haplotype
# goes on from it to r5
SHARED = "m 100 big 1500 x 100", "r1+m+ m+big+ big+r2+ m+x+ x+r2+", " x+r5+"
# a.1 and a.2 lead round a turn, from r2 to r4, with less than lies between, and with c between them with more
LONGER = "a.0 1000 a.1 2500 a.2 3000 c 700", "r2+a.0+ a.0+a.1+ a.1+a.2+ a.2+r4+ r2-a.1+ a.1+c+ c+a.2+"


def turned(walks):
    lengths = {n: 3000 for n in "123456"} | {"7": 100, "8": 2000}
    walks = [("ref", ">1>2>3>4>5>6"), *walks]
    steps = [[(n, "+" if way == ">" else "-") for way, n in itertools.batched(walk, 2)] for _, walk in walks]
    lines = [f"S\t{n}\t*\tLN:i:{bp}" for n, bp in lengths.items() if any(n in walk for _, walk in walks)]
    links = {(*a, *b) for walk in steps for a, b in zip(walk, walk[1:])}
    lines += ["\t".join(("L", *link, "0M")) for link in sorted(links)]
    for contig, ((sample, walk), taken) in enumerate(zip(walks, steps)):
        name = "chr1" if sample == "ref" else f"c{contig}"
        lines.append(f"W\t{sample}\t{int(sample != 'ref')}\t{name}\t0\t{sum(lengths[n] for n, _ in taken)}\t{walk}")
    return "\n".join(lines) + "\n"


def off_reference(alleles):
    at = collections.Counter()
    for name, length in itertools.batched(alleles.split(), 2):
        sequence = f"alt-{name.split('.')[0]}"
        yield name, sequence, at[sequence], at[sequence] + int(length), 1
        at[sequence] += int(length)


def gapped(bp, alleles, links, unknown):
    placed = [("r1", "chr", 0, 3000, 0), ("r2", "chr", 3000, 3000 + bp, 0), ("r3", "chr", 3000 + bp, 6000 + bp, 0)]
    return lines_of([*placed, *off_reference(alleles)], ["r1+r2+", "r2+r3+", *links.split()], partly={"r2": [(100, 100 + unknown)]})


def beside_five(alleles, links):
    placed = [(f"r{n}", "chr", 3000 * n - 3000, 3000 * n, 0) for n in range(1, 6)]
    return lines_of([*placed, *off_reference(alleles)], [*(f"r{n}+r{n + 1}+" for n in range(1, 5)), *links.split()])


def gfa(reference=REFERENCE, links=LINKS, gaps=("r2", "g2"), partly=PARTLY):
    placed = [(name, "chr", start, end, 0) for name, start, end in reference] + [(*allele, 1) for allele in ALLELES]
    return lines_of(placed, links, gaps, partly)


def lines_of(placed, links, gaps=(), partly={}):
    draw = random.Random(1)
    lines = []
    for name, sequence, start, end, rank in placed:
        bases = ["N"] * (end - start) if name in gaps else draw.choices("ACGT", k=end - start)
        for low, high in partly.get(name, ()):
            bases[low:high] = "N" * (high - low)
        lines.append(f"S\t{name}\t{''.join(bases)}\tSN:Z:{sequence}\tSO:i:{start}\tSR:i:{rank}")
    for link in links:
        a, b = link[:-1].replace("-", "+").rsplit("+", 1)
        lines.append(f"L\t{a}\t{link[len(a)]}\t{b}\t{link[-1]}\t0M")
    return "\n".join(lines) + "\n"


def plain_gfa(walks, lengths=BASES, gap=None):
    lines = [f"S\t{n}\t{('N' if n == gap else 'A') * bp if gap else '*'}\tLN:i:{bp}"
             for n, bp in lengths.items() if any(n in walk for *_, walk in walks)]
    lines += [f"L\t{a}\t+\t{b}\t+\t0M" for a, b in sorted({pair for *_, walk in walks for pair in zip(walk, walk[1:])})]
    for sample, haplotype, sequence, walk in walks:
        lines.append(f"W\t{sample}\t{haplotype}\t{sequence}\t0\t{sum(lengths[n] for n in walk)}\t>{'>'.join(walk)}")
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

    def checked(rows, source, *options):
        path = folder / "tier.graph.bed.gz"
        with gzip.open(path, "wt") as tier:
            tier.writelines("\t".join(map(str, row)) + "\n" for row in rows)
        run = subprocess.run([sys.executable, CHECK, path, source, "--below", BELOW, *options], capture_output=True, text=True)
        return run.returncode, run.stdout + run.stderr

    def verdict(rows, against=listed):
        return checked(rows, graph, "--add", against, "--drop-n-skips")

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

    def over_gap(*lost):
        """The tier of the graph with bases for r2's N, less the skip over it and some links"""
        links = [link for link in LINKS if link not in ("r1+r3+", *lost)]
        name = "over" + "".join(c for c in lost[0] if c.isalnum())
        return fold(write(f"{name}.gfa", gfa(links=links, gaps=("g2",))), name, "--add", listed, "--drop-n-skips")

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
        "a small allele over a gap in the reference drawn": ("gaps", over_gap("r1+l1+", "m1+r3+")),
        "a route of small alleles over one drawn": ("gaps", over_gap("r1+k1+", "k1+r3+")),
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
        "one id for two segments": ("invented", ["chr 12000 13000 N a1 0 chr 12000 13000".split(), *good]),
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

    def hold(name, heading, code, said):
        caught = code == 1 and any(line.strip().removeprefix("FAIL ").startswith(f"{heading}:") for line in said.splitlines())
        print(f"{'caught' if caught else 'MISSED'}: {name}")
        if not caught:
            failures.append(f"{name}, not under {heading}:\n{said}")

    for name, (heading, rows, *against) in plants.items():
        hold(name, heading, *verdict(rows, *against))
    for number, (name, (groups, walks, kept)) in enumerate(PLAIN.items()):
        source, index = write(f"plain{number}.gfa", plain_gfa(WALKS + walks)), folder / f"index{number}"
        rows = fold(source, f"plain{number}", "--reference", "ref")
        subprocess.run([BINARY, source, "--reference", "ref", "--layout", "contig", "-o", index], check=True, capture_output=True)
        by_index = "--index", f"{index}.graph.bed.gz"
        code, said = checked(rows, source, *by_index)
        if code or f"links join: {groups}\n" not in said:
            failures.append(f"the good tier of {name} fails, or is not read in {groups} groups:\n{said}")
        lacking = [row for row in rows if row[3] != "L" or row[4:6] != kept.split()]
        assert len(lacking) < len(rows)
        hold(f"{name}: a link missing", "missing", *checked(lacking, source, *by_index))
        for what, row in (("a link between them that the graph lacks", "ref#0#chr1 0 3000 L 1+ 5+ ref#0#chr1 0 3000 0 ref#0#chr2 3000 6000 0"),
                          ("a segment on a sequence the graph lacks", "ref#0#chr9 0 5000 N 6 0 ref#0#chr9 0 5000")):
            hold(f"{name}: {what}", "invented", *checked([*rows, row.split()], source, *by_index))

    def let_go(name, kind, code, said):
        """The checker passes a tier that lacks a change for a gap, and lists it"""
        listed = (folder / "let-go").read_text().splitlines()
        if code or not any(line.startswith(kind) for line in listed):
            failures.append(f"a tier that lacks {name} over a gap fails, or it is not listed:\n{said}{listed}")

    listing = "--drop-n-skips", "--let-go", folder / "let-go"
    for number, (name, (bp, alleles, links, unknown, kind)) in enumerate(GAPPED.items()):
        source = write(f"gap{number}.gfa", gapped(bp, alleles, links, unknown))
        rows = fold(source, f"gap{number}", "--drop-n-skips")
        let_go(name, kind, *checked(rows, source, *listing))
        hold(f"{name} missing, where 10 bp of a gap are known", "missing",
             *checked(rows, write(f"known{number}.gfa", gapped(bp, alleles, links, unknown - 10)), *listing))
    hanging = [gapped(4000, "p 50 q 50 a 4000 b 4000", links, 2000) for links in (HANGS, HANGS.removeprefix("r1+p+ "))]
    source, lacks = (write(f"hangs{n}.gfa", text) for n, text in enumerate(hanging))
    hold("an allele that hangs by one end, where the graph has a way back from both", "missing",
         *checked(fold(lacks, "hangs", "--drop-n-skips"), source, *listing))
    alone = write("alone.gfa", gapped(4000, "p 50 q 50 b 4000", HANGS.replace(" q+a+ a+r3+", ""), 2000))
    hold("an allele that shares its links with a way over a gap", "missing",
         *checked(fold(alone, "alone", "--drop-n-skips"), source, *listing))
    tiers = []
    for name, walks in (("parted", []), ("whole", [("i", 1, "c", ["1", "7", "9", "6"])])):
        source = write(f"{name}.gfa", plain_gfa(BESIDE_WALKS + walks, BESIDE, "8"))
        subprocess.run([BINARY, source, "--reference", "ref", "--layout", "contig", "-o", folder / name], check=True, capture_output=True)
        tiers.append((fold(source, f"{name}-tier", "--reference", "ref", "--drop-n-skips"), source, "--index", f"{folder / name}.graph.bed.gz"))
    let_go("the two sides of a haplotype's gap, joined", "route", *checked(*tiers[0], *listing))
    hold("the same way missing, where one haplotype goes it with no gap", "missing", *checked(tiers[0][0], *tiers[1][1:], *listing))
    hold("the same way drawn, where none does", "gaps", *checked(tiers[1][0], *tiers[0][1:], *listing))

    def held(source, *options):
        """The tier of a graph that turns, which has to pass, and what to hold another to it by"""
        rows, by = fold(source, "turned", *options, "--straight-turns"), [source, "--straight-turns"]
        if options:
            subprocess.run([BINARY, source, *options, "--layout", "contig", "-o", source], check=True, capture_output=True)
            by += ["--index", f"{source}.graph.bed.gz"]
        code, said = checked(rows, *by)
        if code:
            failures.append(f"the good tier of {source} fails:\n{said}")
        return by

    for number, (name, (source, made_of, straight)) in enumerate(TURNED.items()):
        by = held(write(f"turned{number}.gfa", turned(source)), "--reference", "ref")
        options = ["--straight-turns"] if straight else []
        hold(name, "turns", *checked(fold(write("made-of.gfa", turned(made_of)), "made-of", "--reference", "ref", *options), *by))
    placed = [*((f"r{n + 1}", "chr", 3000 * n, 3000 * n + 3000, 0) for n in range(4)), ("x", "alt", 0, 100, 1)]
    source = write("unwalked.gfa", lines_of(placed, UNWALKED))
    hold("a small allele drawn round a turn of a graph with no walks", "turns", *checked(fold(source, "unwalked"), *held(source)))
    alleles, links, one = SHARED
    source, lacks = write("shared.gfa", beside_five(alleles, links + one)), write("unshared.gfa", beside_five(alleles, links))
    hold("a deletion through an allele that is a small insertion by its nearest ways", "missing",
         *checked(fold(lacks, "unshared", "--straight-turns"), *held(source)))
    held(write("longer.gfa", beside_five(*LONGER)))
    if failures:
        sys.exit("\n".join(failures))
    print(f"the good tiers pass and all {len(plants) + 3 * len(PLAIN) + len(GAPPED) + 4 + len(TURNED) + 2} planted faults are caught")


main()

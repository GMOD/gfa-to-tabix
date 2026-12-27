#!/usr/bin/env python3
"""check-coarse-plants.py <gfa-to-tabix binary>

Builds the walk file of a small graph with gaps in its assemblies, and its coarse file, which
check-coarse.py must pass, made from the list given late and from a walk file built with it.
Then plants one fault at a time in the coarse file and fails unless the check fails each under
the name it should. A fault in the walks is the coarse file of another graph, under the hash of
the right walk file. Run in CI."""

import gzip
import re
import subprocess
import sys
import tempfile
from pathlib import Path

BINARY = sys.argv[1]
HERE = Path(__file__).resolve().parent
CORRUPT = HERE / "../docs/departures/scripts/broken/corrupt.py"
NODES = 160
BP = 900
# off the reference: gaps, then insertions by their bp
OWN = {900: 100, 901: 100, 910: 40, 911: 250, 912: 3000, 913: 300, 914: 600, 915: 2999, 916: 301, 917: 1000, 918: 900, 919: 900, 920: 900, 921: 900, 999: 700}


def r(a, b):
    return list(range(a, b + 1))


# by contig, its lines, each from where the one before ends and so many bp further
WALKS = {
    # a gap where 20 nodes of the reference are skipped, and the same skip with no gap
    "A": [(0, r(1, 40) + [900] + r(61, NODES))],
    "D": [(0, r(1, 40) + [910] + r(61, NODES))],
    # a gap that skips none, and an insertion 36 kb on
    "F": [(0, r(1, 40) + [901] + r(41, 80) + [911] + r(81, NODES))],
    # an inversion
    "I": [(0, r(1, 30) + [-n for n in reversed(r(31, 45))] + r(46, NODES))],
    # changes over and under the floor
    "K": [(0, r(1, 60) + [912] + r(61, 100) + [913] + r(101, 110) + [914] + r(111, NODES))],
    # two lines with 500 bp and a line off the reference between
    "M": [(0, r(1, 70)), (200, [999]), (300, r(71, NODES))],
    "P": [(0, r(1, NODES))],
    # a deletion over a tile's border inside a line, and one between two lines that touch
    "X": [(0, r(1, 60) + r(81, NODES))],
    "Z": [(0, r(1, 60)), (0, r(82, NODES))],
    # two contigs whose lines take turns on the two sequences. Q has 200 bp missing between its
    # third line and its fourth, and T 100 at two breaks, the second of them N
    "Q": [(0, [1]), (0, [999]), (0, [201]), (200, [40]), (0, [204])],
    "T": [(0, [201]), (0, [1]), (0, [2]), (100, [204]), (100, [5])],
}
GAPS = "Q#1#c\t2500\t2600\nT#1#c\t3700\t3800\nA#1#c\t36000\t36100\nF#1#c\t36000\t36100\nM#1#c\t63050\t63100\n"


def gfa(walks, shift=0):
    lines = ["H\tVN:Z:1.1"]
    lines += [f"S\t{n + shift}\t*\tLN:i:{BP}" for n in r(1, NODES)]
    lines += [f"S\t{n + shift}\t*\tLN:i:{BP}" for n in r(201, 204)]
    lines += [f"S\t{n + shift}\t*\tLN:i:{bp}" for n, bp in OWN.items()]
    lines.append(f"W\tR\t1\td\t0\t{4 * BP}\t" + "".join(f">{n + shift}" for n in r(201, 204)))
    for name, held in {"R": [(0, r(1, NODES))], **walks}.items():
        at = 0
        for further, steps in held:
            start = at + further
            at = start + sum(OWN.get(abs(n), BP) for n in steps)
            text = "".join(f"{'<' if n < 0 else '>'}{abs(n) + shift}" for n in steps)
            lines.append(f"W\t{name}\t1\tc\t{start}\t{at}\t{text}")
    return "\n".join(lines) + "\n"


def main():
    folder = Path(tempfile.mkdtemp(prefix="check-coarse-plants-"))
    (folder / "n.bed").write_text(GAPS)
    (folder / "none.bed").write_text("")
    failures = []

    def run(*command):
        done = subprocess.run([*map(str, command)], capture_output=True, text=True)
        if done.returncode:
            sys.exit(f"{command}: {done.stderr}")

    def walk_file(name, text, *options):
        (folder / f"{name}.gfa").write_text(text)
        run(BINARY, folder / f"{name}.gfa", "--walks", "--refs", "R", "-o", folder / name, *options)
        return folder / f"{name}.R.walks.gz"

    def coarse(name, walks, *options):
        run(BINARY, "coarse", walks, "-o", folder / name, *options)
        return folder / f"{name}.coarse.gz"

    def text(path):
        return gzip.decompress(path.read_bytes()).decode()

    def stated(path, tag):
        return re.search(rf"\t{tag}:[iZ]:\w+", text(path)).group()

    def edited(name, path, *edits):
        out = folder / f"{name}.coarse.gz"
        run(sys.executable, "-I", CORRUPT, path, out, *edits)
        return out

    def found(path, walks, *options):
        done = subprocess.run([sys.executable, "-I", HERE / "check-coarse.py", walks, path, *map(str, options)], capture_output=True, text=True)
        names = set(re.findall(r"^FAIL (\w+)", done.stdout, re.M))
        if done.returncode != bool(names) or "Traceback" in done.stderr:
            failures.append(f"{path.name}: {done.stdout}{done.stderr}")
        return names, done.stdout

    given, no_gaps = ["--gaps", folder / "n.bed"], ["--gaps", folder / "none.bed"]
    walks = walk_file("walks", gfa(WALKS))
    good = coarse("good", walks, *given)
    built = walk_file("built", gfa(WALKS), *given)
    # the walk file built with the list ends its lines there already, and one of 6.7.0's states
    # the count alone
    plain = stated(walks, "leftout")
    marked = walks.with_name("marked.walks.gz")
    run(sys.executable, "-I", CORRUPT, walks, marked, plain, plain + stated(built, "nRuns"))
    restated = walks.with_name("restated.walks.gz")
    run(sys.executable, "-I", CORRUPT, walks, restated, plain, plain + "\tnRuns:i:4")
    for name, path, source, options in [
        ("late", good, walks, given),
        ("built", coarse("built", built), built, []),
        ("built, given the list again", coarse("again", built, *given), built, given),
        ("marked", coarse("marked", marked, *given), marked, given),
    ]:
        names, said = found(path, source, *options)
        if names or "22 lines, 3 changes of 1000 bp or more, 7 departures between lines" not in said:
            failures.append(f"the good file, {name}: {said}")

    rows = text(good).splitlines(keepends=True)
    row = lambda kind, *has: next(line for line in rows if f"\t{kind}\t" in line and all(h in line for h in has))
    ref = row("ref")
    lengths = ref.split("\t")[10]
    a, b, *rest = lengths.split(",")
    # over breaks of the other sequence's departures
    q, t = row("departure", "R#1#d\t", "Q#1#c"), row("departure", "R#1#d\t", "T#1#c")
    inside, touching = row("departure", "X#1#c"), row("departure", "Z#1#c")
    # in two bins
    departure = row("departure", "M#1#c")
    # the last two nodes of the last tile as one, and a step less in each line over them
    tile = next(unit for unit in reversed(text(good).split("#unit\t")) if unit.startswith("R#1#c\t") and "\ttile\t" in unit.split("\n")[0])
    merged = []
    for line in tile.splitlines(keepends=True):
        c = line.split("\t")
        if c[3] == "ref":
            x, y = map(int, c[10].split(",")[-2:])
            c[8], c[9], c[10] = str(int(c[8]) - 1), c[9].rsplit(",", 1)[0], ",".join(c[10].split(",")[:-2] + [str(x + y)])
        elif c[3] == "walk":
            c[8] = str(int(c[8]) - 1)
        merged.append("\t".join(c))

    # what another graph gives, under this walk file's hash. A floor of 100 keeps its changes
    def other(name, below=1000, **changed):
        path = coarse(f"{name}-as-made", walk_file(name, gfa({**WALKS, **changed})), *given, "--below", below)
        edits = [stated(path, "walks"), stated(good, "walks")]
        return edited(name, path, *edits, *([] if below == 1000 else [f"\tfloor:i:{below}", "\tfloor:i:1000"]))

    # a walk file whose table lacks the last detail unit it has, and one that lacks its last tile
    abridged = walk_file("abridged-walks", gfa(WALKS), "--abridge-bytes", "1")
    entries = [line for line in text(abridged).splitlines(keepends=True) if line.startswith("#entry\tR#1#c\t")]
    damaged = abridged.with_name("damaged.walks.gz")
    for kind, words in (("tile", "tiles end at"), ("detail", "is in no detail unit")):
        entry = [line for line in entries if f"\t{kind}\t" in line][-1]
        run(sys.executable, "-I", CORRUPT, abridged, damaged, "--drop-entry", "\t".join(entry.split("\t")[:6]) + "\t")
        done = subprocess.run([BINARY, "coarse", damaged, *map(str, given), "-o", folder / "refused"], capture_output=True, text=True)
        if not done.returncode or words not in done.stderr or (folder / "refused.coarse.gz").exists():
            failures.append(f"coarse takes a walk file that lacks a {kind} unit: {done.stderr}")

    # simplified and then ended at the gaps, the wrong way round
    run(sys.executable, "-I", HERE / "coarse-as-walks.py", coarse("none", walks, "--gaps", folder / "none.bed"), folder / "late.walks.gz")
    late = coarse("late-ends", folder / "late.walks.gz", *given)
    # the same graph with every id 100,000 higher
    higher = walk_file("higher", gfa(WALKS, 100_000))
    from_higher = coarse("from-higher", higher, *given)

    table = next(line for line in rows if line.startswith("#entry\t") and "\ttile\t" in line)
    extent = "\t".join(table.split("\t")[:4])
    plants = [
        ("a table that has a tile end 1 bp off", "container",
         edited("extent", good, "--table", extent + "\ttile", extent[:-1] + str((int(extent[-1]) + 1) % 10) + "\ttile")),
        ("another walk file's hash", "header", edited("hash", good, stated(good, "walks"), "\twalks:Z:0123456789abcdef")),
        ("another count of gaps", "header", edited("runs", good, "\tnRuns:i:5", "\tnRuns:i:0")),
        ("the count of lines left out of the coarse graph", "header", edited("leftout", good, "\tleftout:i:2", "\tleftout:i:0")),
        ("a haplotype's name left out", "header", edited("haplotype", good, "#haplotype\tP#1\n", "")),
        ("a row with bases", "kinds", edited("bases", good, ref, ref[:-1] + "\tSQ:Z:ACGT\n")),
        ("an abridged row", "kinds", edited("abridged", good, ref, ref + "R#1#c\t0\t900\tabridged\tP#1#c\t0\t0\t0\t.\n")),
        ("a node that ends inside one of the walk file's", "reference",
         edited("inside", good, lengths, ",".join([str(int(a) - 1), str(int(b) + 1), *rest]))),
        ("a node of over 8,192 bp", "reference", edited("long", good, tile, "".join(merged))),
        ("ids that the walk file has", "ids", edited("ids", good, stated(good, "walks"), stated(from_higher, "walks")), higher),
        ("a line left out", "lines", other("line", M=WALKS["M"][:2])),
        ("lines ended at no gap", "lines", edited("ended", folder / "none.coarse.gz", "\tnRuns:i:0", "\tnRuns:i:5")),
        ("lines simplified before they are ended", "lines", edited("late-ends-paired", late, stated(late, "walks"), stated(good, "walks"))),
        ("an inversion that turns a node early", "marks",
         other("turn", I=[(0, r(1, 29) + [-n for n in reversed(r(30, 45))] + r(46, NODES))])),
        ("an insertion 1 bp short, made up for elsewhere", "changes",
         other("short", K=[(0, r(1, 60) + [915] + r(61, 100) + [916] + r(101, 110) + [914] + r(111, NODES))])),
        ("a made-up change of the floor", "changes",
         other("made-up", 100, P=[(0, r(1, 60) + [917] + r(61, 80) + [914] + r(81, 90) + [901] + r(91, 100) + [901] + r(101, 110) + r(112, 130) + r(132, NODES))])),
        ("a base 3,600 bp off", "places",
         other("off", 100, P=[(0, r(1, 30) + [918] + r(31, 50) + [919] + r(51, 70) + [920] + r(71, 90) + [921] + r(91, 100) + r(102, 110) + r(112, 120) + r(122, 130) + r(132, NODES))])),
        ("a gap that is not said to be N", "departures", edited("n", good, "--all", departure, re.sub("\tnBp:i:\\d+", "", departure))),
        ("bases on a line left out read as missing", "departures", edited("missing", good, "--all", departure, departure.replace("\t1200\t500\t", "\t1200\t1200\t"))),
        ("bases missing at one break put at another", "departures", edited("break", good, q, q.replace("\t200\t", "\t0\t", 1).replace("\tnBp:i:100", ""))),
        ("N at one break put at another", "departures", edited("moved-n", good, t, t[:-1] + "\tnBp:i:100\n")),
        ("a deletion inside a line with no departure", "departures", edited("inside-none", good, "--all", inside, "")),
        ("a deletion between two lines that touch with no departure", "departures", edited("touching-none", good, "--all", touching, "")),
        ("a departure that rejoins 900 bp on", "departures", edited("rejoins", good, "--all", touching, touching.replace("\t72900\t", "\t73800\t"))),
        ("a walk file that lacks a detail unit", "detail", good, damaged),
        ("another list's count in the walk file", "header", edited("another", good, stated(good, "walks"), stated(coarse("restated", restated), "walks")), restated),
    ]
    # the first of those again where no gap is listed: no row of the file excuses it
    none, _ = found(coarse("no-gaps", walks, *no_gaps), walks, *no_gaps)
    q_none = q.replace("\tnBp:i:100", "")
    lost, _ = found(edited("no-gaps-break", folder / "no-gaps.coarse.gz", q_none, q_none.replace("\t200\t", "\t0\t", 1)), walks, *no_gaps)
    if none or lost != {"departures"}:
        failures.append(f"with no gaps, the file fails as {none} and as {lost} with bases missing at another break")
    for tag in ("rows", "tile", "revisited", "floor", "apart", "nRuns", "walks", "leftout"):
        plants.append((f"no {tag}:", "header", edited(f"no-{tag}", good, stated(good, tag), "")))
    for what, name, path, *source in plants:
        names, said = found(path, *(source or [walks]), *given)
        caught = name in names
        print(f"{'caught' if caught else 'MISSED'}: {what}: {', '.join(sorted(names)) or 'passes'}")
        if not caught:
            failures.append(f"{what}, which should fail as {name}: {said}")
    if failures:
        sys.exit("\n".join(failures))
    print(f"the good files pass and all {len(plants)} planted faults are caught")


main()

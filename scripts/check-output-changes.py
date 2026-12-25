#!/usr/bin/env python3
"""check-output-changes.py <gfa-to-tabix binary> [table]
check-output-changes.py --history

Compares what the last release and this binary write for the fixtures of tests/data, a kind of file at a
time. A kind that differs needs a row in docs/output-changes.tsv, at the version this commit will be
released as, and a row there needs a kind that differs. jb2hubs' `pnpm check-hosted-files` reads the
table to find the hosted files that a release has put out of date.

Two files differ where what they say does. Bytes that another compressor changes, and with them the byte
ranges in an index, put no file out of date. An input that either release refuses is compared nowhere.
An option that the last release lacks is a change: a case here has it because hosted files will.

A change that no fixture shows passes, so a commit that changes the output adds one that shows it. A new
file in tests/data needs no code here:

  NAME.gfa         index, tier (folded under 5, 50, 300 and 1,000 bp), walks and build, from the
                   segments' tags and with the first two samples as the reference. NAME.gaps.bed is a
                   list for --gaps, NAME.add.tsv one for --add and NAME.vcf the bubbles for build
  NAME.vcf         bubbles
  NAME.rgfa        from-gaf, over each NAME-*.gaf, and with NAME.gaps.bed where that exists
  NAME-*.call.bed  paths, the reference's file first by name

--history holds the table to the releases themselves: what differs from one to the next, over the last
ten and for the one that changed the index, is what the table says of it. It then plants a row missing,
one too many and one at a wrong version, each of which has to fail."""

import gzip
import http.client
import io
import re
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from itertools import groupby, product
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
DATA = REPO / "tests/data"
TABLE = REPO / "docs/output-changes.tsv"
GITHUB = "https://github.com/GMOD/gfa-to-tabix"
READERS = ["gfa-tabix", "bandage-core", "graph-plugin"]
KINDS = {"index", "walks", "from-gaf", "tier", "bubbles", "events", "paths"}
# Of the files `build` writes, by name
BUILT = {r"\.walks\.gz": "walks", r"\.fold\d+\.graph\.bed\.gz": "tier", r"\.graph\.bed\.gz": "index", r"\.bubbles\.bed\.gz": "bubbles"}
WALK_OPTIONS = [[], ["--tile", "10"], ["--tile", "10", "--abridge-bytes", "1"], ["--tile", "10", "--sequences"]]
# The ways hosted files are made, by jb2hubs' hosted-files.tsv. Some fixture has to take each
WAYS = ["--layout anchored", "--layout contig", "build --reference", "build --snarls", "fold --layout contig", "fold --drop-n-skips",
        "fold --add --drop-n-skips", "--walks", "--walks --gaps", "gaps", "from-gaf", "from-gaf --gaps", "bubbles", "events", "paths"]


def number(version):
    return tuple(map(int, version.split(".")))


def rows(text):
    """The table's (kind, version) pairs"""
    lines = [line.split("\t") for line in text.splitlines() if line and not line.startswith("#")]
    if lines.pop(0) != ["kind", "version", *READERS, "change"]:
        sys.exit(f"{TABLE.name}: its columns are not kind, version, {', '.join(READERS)}, change")
    for line in lines:
        if len(line) != 6 or line[0] not in KINDS or not line[5] or not re.fullmatch(r"\d+(\.\d+){2}(\t(\d+(\.\d+){2}|\.|none)){3}", "\t".join(line[1:5])):
            sys.exit(f"{TABLE.name}: a row that can't be read: {line}")
    return [(line[0], line[1]) for line in lines]


def samples(gfa):
    fields = [line.split("\t", 2) for line in gfa.read_text().splitlines()]
    return list(dict.fromkeys(f[1].split("#")[0] for f in fields if f[0] in ("W", "P")))[:2]


def with_file(option, file):
    return [[option, file]] if file.exists() else []


def cases(walks):
    """Each run's arguments, less the output's name. `walks` are walk files, for events to read"""
    for gfa in sorted(DATA.glob("*.gfa")):
        gaps, add, vcf = (gfa.with_suffix(ending) for ending in (".gaps.bed", ".add.tsv", ".vcf"))
        added = [[*options, *more] for options in with_file("--add", add) for more in ([], ["--drop-n-skips"])]
        for reference in ["", *samples(gfa)]:
            graph = [gfa, *(["--reference", reference] if reference else [])]
            yield from ([*graph, "--layout", layout] for layout in ("anchored", "contig"))
            yield from (["build", *graph, *snarls] for snarls in [[], *with_file("--snarls", vcf)])
            for below, options in product(("5", "50", "300", "1000"), [[], ["--layout", "contig"], ["--drop-n-skips"], *added]):
                yield ["fold", *graph, "--below", below, *options]
        for reference, options, marks in product(samples(gfa), WALK_OPTIONS, [[], *with_file("--gaps", gaps)]):
            yield [gfa, "--walks", "--refs", reference, *options, *marks]
        if gaps.exists():
            yield ["gaps", gfa]
    for vcf in sorted(DATA.glob("*.vcf")):
        yield ["bubbles", "--snarls", vcf]
    graphs = sorted(DATA.glob("*.rgfa"))
    for rgfa in graphs:
        # a GAF is of the graph with the longest name that starts its own
        gafs = [gaf for gaf in sorted(DATA.glob("*.gaf")) if rgfa == max((g for g in graphs if gaf.stem.startswith(f"{g.stem}-")), key=lambda g: len(g.stem))]
        yield from (["from-gaf", rgfa, *gafs, *marks] for marks in [[], *with_file("--gaps", rgfa.with_suffix(".gaps.bed"))])
    for _, calls in groupby(sorted(DATA.glob("*.call.bed")), lambda bed: bed.name.split("-")[0]):
        yield ["paths", *calls]
    yield from (["events", file] for file in walks)


def kind_of(arguments, name):
    command = arguments[0]
    if command == "build":
        return next((kind for ending, kind in BUILT.items() if re.search(ending, name)), None)
    return {"fold": "tier", "gaps": "walks"}.get(command, command) if isinstance(command, str) else "walks" if "--walks" in arguments else "index"


def written(binary, arguments):
    """The exit status of a run, and by kind the files it wrote"""
    name = {"from-gaf": "out.gfa.gz", "gaps": "out.bed"}.get(arguments[0], "out")
    with tempfile.TemporaryDirectory() as folder:
        status = subprocess.run([binary, *arguments, "-o", f"{folder}/{name}"], capture_output=True).returncode
        files = {}
        for file in Path(folder).iterdir() if status == 0 else []:
            files.setdefault(kind_of(arguments, file.name), {})[file.name] = file.read_bytes()
        files.pop(None, None)
        return status, files


def outputs(binary, runs):
    with ThreadPoolExecutor() as pool:
        return list(pool.map(lambda arguments: written(binary, arguments), runs))


def said(files):
    """What files say, less the byte ranges in a walk file's #entry lines and in an index"""
    return {
        name: re.sub(rb"(?m)^#entry.*\n", b"", gzip.decompress(data)) if name.endswith(".gz") else data
        for name, data in files.items()
        if not name.endswith((".tbi", ".csi", ".idx"))
    }


def same(old, new):
    # an index differs by itself only where the file it is of has the same bytes
    return old == new or said(old) == said(new) and any(old[name] != new[name] for name in said(old))


def recompressed(name, data):
    return gzip.compress(gzip.decompress(data), 1) if name.endswith(".gz") else data[::-1]


def differing(runs, old, new):
    """By kind, the first run whose files differ, and the runs that were compared"""
    found, compared = {}, []
    for arguments, (old_status, old_files), (new_status, new_files) in zip(runs, old, new):
        lacks_option = old_status == 2 and new_status == 0
        if lacks_option or old_status == new_status == 0:
            compared.append({str(argument) for argument in arguments})
        for kind, files in new_files.items():
            if lacks_option or kind in old_files and not same(old_files[kind], files):
                found.setdefault(kind, " ".join(a.name if isinstance(a, Path) else a for a in arguments))
    return found, compared


def faults(found, last, this, table):
    """What is wrong with the rows of the versions after `last`"""
    a, b, c = number(last)
    released_as = [this] if number(this) > number(last) else [f"{a}.{b}.{c + 1}", f"{a}.{b + 1}.0", f"{a + 1}.0.0"]
    ahead = [(kind, version) for kind, version in table if number(version) > number(last)]
    for kind, run in found.items():
        if kind not in dict(ahead):
            yield (
                f"{kind}: this commit's files differ from {last}'s, as `gfa-to-tabix {run}` shows, and docs/output-changes.tsv "
                f"has no row that says so. Add one at {' or '.join(released_as)}. It puts every hosted file of the kind out of date"
            )
    for kind, version in ahead:
        if kind not in found:
            yield (
                f"{kind}: docs/output-changes.tsv has a change to it at {version}, and on every fixture its files say what "
                f"{last}'s do. Add a fixture to tests/data that shows the change, or take the row out"
            )
        elif version not in released_as:
            yield f"{kind}: docs/output-changes.tsv has its change at {version}, and this commit will be {' or '.join(released_as)}"


def not_run(compared):
    for way in WAYS:
        if not any(set(way.split()) <= arguments for arguments in compared):
            yield f"{way}: hosted files are made this way, and no fixture that both releases take is run so"


def fetched(url):
    for wait in 5, 20, None:
        try:
            with urllib.request.urlopen(url, timeout=60) as response:
                return response.read()
        except (OSError, http.client.HTTPException):
            if wait is None:
                raise
            time.sleep(wait)


def release(version, folder):
    """A release's Linux binary, the last one's where `version` is None"""
    name = "gfa-to-tabix-x86_64-unknown-linux-musl"
    where = f"download/v{version}" if version else "latest/download"
    with tarfile.open(fileobj=io.BytesIO(fetched(f"{GITHUB}/releases/{where}/{name}.tar.gz"))) as archive:
        archive.extractall(folder / str(version), filter="data")
    return folder / str(version) / name / "gfa-to-tabix"


def version_of(binary):
    return subprocess.run([binary, "--version"], capture_output=True, text=True, check=True).stdout.split()[1]


def all_runs(binary, folder):
    """Every run, with walk files that `binary` writes for events to read"""
    for i, (gfa, options) in enumerate(product(sorted(DATA.glob("*.gfa")), WALK_OPTIONS[:2])):
        marks = [option for pair in with_file("--gaps", gfa.with_suffix(".gaps.bed")) for option in pair]
        reference = "".join(samples(gfa)[:1])
        if reference:
            subprocess.run([binary, gfa, "--walks", "--refs", reference, *options, *marks, "-o", folder / f"{i}"], capture_output=True)
    return list(cases(sorted(folder.glob("*.walks.gz"))))


def check(binary, table, folder):
    last = release(None, folder)
    runs = all_runs(last, folder)
    found, compared = differing(runs, outputs(last, runs), outputs(binary, runs))
    return [*faults(found, version_of(last), version_of(binary), rows(table.read_text())), *not_run(compared)]


def history(folder):
    tags = subprocess.run(["git", "ls-remote", "--tags", "--refs", GITHUB, "v*"], capture_output=True, text=True, check=True).stdout
    versions = sorted(re.findall(r"refs/tags/v(\d+\.\d+\.\d+)$", tags, re.M), key=number)
    recent = [version for version in versions if number(version) >= (6, 7, 0)][-11:]
    binaries = {version: release(version, folder) for version in ["5.3.0", "6.0.0", *recent]}
    runs = all_runs(binaries[recent[0]], folder)
    made = {version: outputs(binary, runs) for version, binary in binaries.items()}
    table = rows(TABLE.read_text())
    wrong = []

    def expect(what, kinds, found):
        """Every fault is of one of these kinds, and each of them has one"""
        if {fault.split(":")[0] for fault in found} != set(kinds):
            wrong.append(f"{what}: expected faults of {sorted(kinds)}, got {found}")

    for last, this in [("5.3.0", "6.0.0"), *zip(recent, recent[1:])]:
        found, compared = differing(runs, made[last], made[this])
        kinds = {kind for kind, version in table if version == this}
        if set(found) != kinds:
            wrong.append(f"{TABLE.name} says {this} changed {sorted(kinds)}, and its files differ from {last}'s in {found}")
        # the same change after 6.9.0, which as text would come after 6.10.0
        right = [("walks", "6.0.0"), *((kind, "6.10.0") for kind in found)]
        for release_as in "6.10.0", "6.9.0":
            expect(f"{this}'s changes, every row there", [], [*faults(found, "6.9.0", release_as, right)])
            for kind in found:
                others = [row for row in right if row != (kind, "6.10.0")]
                expect(f"{this}'s changes, no row for {kind}", [kind], [*faults(found, "6.9.0", release_as, others)])
                expect(f"{this}'s changes, {kind} at 6.12.0", [kind], [*faults(found, "6.9.0", release_as, [*others, (kind, "6.12.0")])])
            for kind in KINDS - set(found):
                expect(f"{this}'s changes, a row for {kind}", [kind], [*faults(found, "6.9.0", release_as, [*right, (kind, "6.10.0")])])
    # the newest release against itself, but for what an earlier one would have done with each `paths`
    newest = made[recent[-1]]
    for what, status, kinds in ("a command it lacks", 2, ["paths"]), ("an input it refuses", 1, []), ("another compressor", 0, []):
        before = [
            (status, {} if status else {"paths": {name: recompressed(name, data) for name, data in files["paths"].items()}}) if run[0] == "paths" else (was, files)
            for run, (was, files) in zip(runs, newest)
        ]
        expect(f"paths, with {what}", kinds, [f"{kind}:" for kind in differing(runs, before, newest)[0]])
    expect("the last two releases", [], [*not_run(compared)])
    expect("no fixture for paths", ["paths"], [*not_run([arguments for arguments in compared if "paths" not in arguments])])
    # the whole check, on the last release but with a bubble more, one of a single allele, and a table with
    # no row for a release still to come, which could say so. Neither moves as releases do
    planted = folder / "planted"
    planted.write_text(f'#!/bin/sh\ncase $1 in bubbles) set -- "$@" --min-alleles 1 ;; esac\nexec {binaries[recent[-1]]} "$@"\n')
    planted.chmod(0o755)
    released = folder / TABLE.name
    lines = TABLE.read_text().splitlines()
    coming = [line for line in lines if line.split("\t")[0] in KINDS and number(line.split("\t")[1]) > number(recent[-1])]
    released.write_text("".join(f"{line}\n" for line in lines if line not in coming))
    run = subprocess.run([sys.executable, __file__, planted, released], capture_output=True, text=True)
    if run.returncode != 1 or [line.split(":")[0] for line in run.stdout.splitlines()] != ["bubbles"]:
        wrong.append(f"{recent[-1]} with a bubble more: {run.stdout}{run.stderr}")
    return wrong


def main():
    with tempfile.TemporaryDirectory() as folder:
        if sys.argv[1] == "--history":
            wrong = history(Path(folder))
        else:
            wrong = check(Path(sys.argv[1]).resolve(), Path(sys.argv[2]) if len(sys.argv) > 2 else TABLE, Path(folder))
    for fault in wrong:
        print(fault)
    sys.exit(bool(wrong))


main()

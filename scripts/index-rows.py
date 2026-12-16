#!/usr/bin/env python3
"""index-rows.py segs|links GRAPH.bed.gz [REGION...]

Prints the node rows or the link rows of a node and link index as the JBrowse
scripts' .segs.bed.gz and .links.bed.gz write them, for parity.sh: without the
kind column, and with the assemblies named in SM:Z: lists, in byte order,
where the index has SB:H: bits. With regions, the rows `tabix` returns for them.

index-rows.py names

Puts the names of every SM:Z: list on stdin in byte order, since the JBrowse
scripts list them in the order of the GFA's path lines.
"""

import gzip
import subprocess
import sys


def named(column, samples):
    if not column.startswith("SB:H:"):
        return column
    carried = [int(digit, 16) >> bit & 1 for digit in column[5:] for bit in range(4)]
    if column[-1] in ":0" or column != column[:5] + column[5:].lower() or any(carried[len(samples) :]):
        sys.exit(f"index-rows.py: {column} is not the one way to write the bits of {len(samples)} assemblies")
    return "SM:Z:" + ",".join(name for name, on in zip(samples, carried) if on)


def ordered(column):
    return "SM:Z:" + ",".join(sorted(column[5:].split(","))) if column.startswith("SM:Z:") else column


def main():
    if sys.argv[1:] == ["names"]:
        for line in sys.stdin:
            print("\t".join(ordered(c) for c in line.rstrip("\n").split("\t")))
        return
    if len(sys.argv) < 3 or sys.argv[1] not in ("segs", "links"):
        sys.exit(__doc__.strip())
    kind, path, regions = {"segs": "N", "links": "L"}[sys.argv[1]], sys.argv[2], sys.argv[3:]
    samples, rows = [], []
    with gzip.open(path, "rt") as f:
        for line in f:
            if line.startswith("#samples\t"):
                samples = line.rstrip("\n").split("\t")[1].split(",")
            elif not line.startswith("#"):
                if regions:
                    break
                rows.append(line)
    if regions:
        rows = subprocess.run(["tabix", path, *regions], check=True, capture_output=True, text=True).stdout.splitlines()
    for line in rows:
        columns = line.rstrip("\n").split("\t")
        if columns.pop(3) == kind:
            print("\t".join(named(c, samples) for c in columns))


if __name__ == "__main__":
    main()

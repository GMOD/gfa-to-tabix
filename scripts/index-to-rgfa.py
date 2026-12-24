#!/usr/bin/env python3
"""index-to-rgfa.py GRAPH.bed.gz > graph.rgfa

Writes the graph a contig-layout index was made from as an rGFA, for a coarse tier
to be folded again when the GFA is gone. Each node row's place becomes the
segment's SN, SO and SR tags. An index holds no bases and no paths, so neither does
the rGFA, and `fold --drop-n-skips` finds no assembly gap in it.
"""

import gzip
import sys


def main():
    nodes, links = {}, set()
    with gzip.open(sys.argv[1], "rt") as rows:
        header = next(rows)
        if "layout:Z:contig" not in header:
            sys.exit("index-to-rgfa: needs an index in the contig layout")
        for line in rows:
            if line.startswith("#"):
                continue
            f = line.rstrip("\n").split("\t")
            if f[3] == "N":
                if f[4] in nodes:
                    sys.exit(f"index-to-rgfa: segment {f[4]} has two rows")
                nodes[f[4]] = (f[0], int(f[1]), int(f[2]), f[5])
            else:
                # a link between two sequences has a row on each
                links.add((f[4], f[5]))

    def order(name):
        return (0, int(name), "") if name.isdigit() else (1, 0, name)

    print("H\tVN:Z:1.0")
    for name in sorted(nodes, key=order):
        sequence, start, end, rank = nodes[name]
        print(f"S\t{name}\t*\tLN:i:{end - start}\tSN:Z:{sequence}\tSO:i:{start}\tSR:i:{rank}")
    for source, target in sorted(links, key=lambda x: (order(x[0][:-1]), order(x[1][:-1]), x)):
        for handle in (source, target):
            if handle[:-1] not in nodes:
                sys.exit(f"index-to-rgfa: a link names {handle[:-1]}, which has no row")
        print(f"L\t{source[:-1]}\t{source[-1]}\t{target[:-1]}\t{target[-1]}\t0M")


if __name__ == "__main__":
    main()

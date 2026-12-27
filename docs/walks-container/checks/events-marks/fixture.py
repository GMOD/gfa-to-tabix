"""Writes the events rows a coarse cut of each view would mark, until the renders' own rows exist.

Usage: python3 -I fixture.py EVENTS > fixture.tsv

The phase-1 rule, per view: every `+ +` event row with missingBp 0 whose size, the larger of ownBp - missingBp
and rejoinPos - leavePos, is 430,000 or more, with both ends inside the view's cut region and less than half of
[leavePos, rejoinPos) uncovered (in no cover row with haplotypes). Cut regions are the ones a coarse tier
answers each view with. One output line per events row: view seq leavePos leaveStrand rejoinPos rejoinStrand
ownBp missingBp haps. A view is chrom:start-end, 1-based as JBrowse writes it.
"""

import gzip
import sys

FLOOR = 430_000
VIEWS = [  # chrom, view start, view end, cut start, cut end (0-based, half-open)
    ('chr15', 20_000_000, 30_000_000, 5_931_642, 41_521_491),
    ('chr1', 116_000_000, 126_000_000, 100_837_907, 136_427_757),
    ('chr7', 545_000, 10_545_000, 0, 17_794_925),
    ('chr13', 60_000_000, 70_000_000, 41_521_491, 77_111_341),
    ('chr14', 97_043_718, 107_043_718, 88_974_624, 107_043_718),
    ('chr22', 17_000_000, 27_000_000, 5_931_642, 41_521_491),
]


def main():
    events = sys.argv[1]
    want = {'GRCh38#0#' + v[0] for v in VIEWS}
    cover, rows = {s: [] for s in want}, {s: [] for s in want}
    with gzip.open(events, 'rt') as f:
        for line in f:
            if line[0] == '#':
                continue
            x = line.rstrip('\n').split('\t')
            if x[0] not in want:
                continue
            if x[3] == 'cover':
                if x[4] != '.':
                    cover[x[0]].append((int(x[1]), int(x[2])))
            elif x[3] == 'event':
                rows[x[0]].append(x)

    def uncovered(seq, a, b):
        return (b - a) - sum(max(0, min(b, e) - max(a, s)) for s, e in cover[seq])

    print('#view\tseq\tleavePos\tleaveStrand\trejoinPos\trejoinStrand\townBp\tmissingBp\thaps')
    for chrom, vs, ve, cs, ce in VIEWS:
        seq = 'GRCh38#0#' + chrom
        view = f'{chrom}:{vs + 1}-{ve}'
        for x in rows[seq]:
            lv, ls, rj, rs, own, miss = int(x[4]), x[5], int(x[6]), x[7], int(x[8]), int(x[9])
            if (ls, rs) != ('+', '+') or miss != 0:
                continue
            if max(own - miss, rj - lv) < FLOOR or not (cs <= lv and rj <= ce):
                continue
            if rj > lv and 2 * uncovered(seq, lv, rj) >= rj - lv:
                continue
            print('\t'.join([view, seq] + x[4:11]))


main()

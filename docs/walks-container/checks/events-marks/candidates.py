"""The events rows a cut of a coarse tier can draw at any zoom, as markcheck.py reads drawn rows.

Usage: python3 -I candidates.py EVENTS [MIN_BP] > candidates.tsv

bandage-core's walkEventMarks draws a + + row with no sequence the graph lacks (missingBp 0), under half of
the reference between its ends uncovered by the cover rows, of WALK_EVENT_PX (60) px of the view or more,
for its haplotypes that step no reference node in a tile wholly between its ends. A coarse tier is cut past
its handover, 1,000 bp a px on the hosted HPRC tracks, so no row under MIN_BP (60,000 bp) is ever drawn.
Writes each such row with those haplotypes, view `candidates`; rows left with no haplotype are not written.
"""

import gzip
import sys
from collections import defaultdict

events = sys.argv[1]
min_bp = int(sys.argv[2]) if len(sys.argv) > 2 else 60_000

cover = defaultdict(list)
rows = defaultdict(list)
with gzip.open(events, 'rt') as f:
    for line in f:
        if line[0] == '#':
            continue
        x = line.rstrip('\n').split('\t')
        if x[3] == 'cover':
            cover[x[0]].append((int(x[1]), int(x[2]), set() if x[4] == '.' else {int(h) for h in x[4].split(',')}))
        elif x[3] == 'event':
            rows[x[0]].append(x)

out = sys.stdout
for seq, seq_rows in rows.items():
    tiles = cover[seq]
    for x in seq_rows:
        lv, ls, rj, rs, own, miss = int(x[4]), x[5], int(x[6]), x[7], int(x[8]), int(x[9])
        span = rj - lv
        if (ls, rs) != ('+', '+') or miss != 0 or span < 0 or max(own, span) < min_bp:
            continue
        covered = sum(min(rj, e) - max(lv, s) for s, e, hs in tiles if hs and s < rj and e > lv)
        if 2 * (span - covered) >= max(span, 1):
            continue
        inside = set()
        for s, e, hs in tiles:
            if s >= lv and e <= rj:
                inside |= hs
        haps = [h for h in x[10].split(',') if int(h.split('*')[0]) not in inside]
        if haps:
            out.write('\t'.join(['candidates', seq, x[4], ls, x[6], rs, x[8], x[9], ','.join(haps)]) + '\n')

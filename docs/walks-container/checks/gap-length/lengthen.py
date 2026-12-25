#!/usr/bin/env python3
"""Two copies of a graph with W lines, one of them with every run of N that lies between two lines of a contig K bp
longer: the lines after it move, and no walk changes. A segment keeps its length alone, which is all --walks reads.

Usage: zcat walks.gfa.gz | lengthen.py gaps.bed OUT K
Writes OUT.same.gfa, OUT.long.gfa and OUT.long.bed.
"""
import bisect
import collections
import sys

bed, out, k = sys.argv[1], sys.argv[2], int(sys.argv[3])
runs = collections.defaultdict(list)
for line in open(bed):
    contig, start, end = line.split('\t')[:3]
    runs[contig].append((int(start), int(end)))
for listed in runs.values():
    listed.sort()

contigs, walks = collections.defaultdict(list), []
with open(out + '.same.gfa', 'wb') as same, open(out + '.long.gfa', 'wb') as longer:
    for line in sys.stdin.buffer:
        if line.startswith(b'S'):
            c = line.rstrip(b'\n').split(b'\t')
            length = [t for t in c[3:] if t.startswith(b'LN:')] if c[2] == b'*' else [b'LN:i:%d' % len(c[2])]
            line = b'\t'.join(c[:2] + [b'*'] + length + [t for t in c[3:] if t[:3] in (b'SN:', b'SO:', b'SR:')]) + b'\n'
        if line.startswith(b'W'):
            c = line.split(b'\t', 6)
            contigs[b'#'.join(c[1:4]).decode()].append((int(c[4]), int(c[5]), len(walks)))
            walks.append(c)
        else:
            longer.write(line)
        same.write(line)
    moved, listed, grown = {}, [], 0
    for contig, lines in contigs.items():
        lines.sort()
        added = collections.Counter()
        shift = 0
        for i, (start, _, n) in enumerate(lines):
            if i:
                before = lines[i - 1][1]
                at = max(bisect.bisect_right(runs[contig], (before, 1 << 60)) - 1, 0)
                between = next((r for r in runs[contig][at:] if min(r[1], start) > max(r[0], before)), None)
                if between:
                    added[between] += 1
                    shift += k
                    grown += 1
            moved[n] = shift
        shift = 0
        for run in runs[contig]:
            listed.append(f'{contig}\t{run[0] + shift}\t{run[1] + shift + added[run] * k}\n')
            shift += added[run] * k
    for n, c in enumerate(walks):
        c[4:6] = [b'%d' % (int(x) + moved[n]) for x in c[4:6]]
        longer.write(b'\t'.join(c))
with open(out + '.long.bed', 'w') as f:
    f.writelines(listed)
print(f'{grown} gaps between lines are {k} bp longer, of {len(walks)} W lines')

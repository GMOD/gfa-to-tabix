#!/usr/bin/env python3
"""Holds each change of a coarse tier's list to its source and, for an inversion, to its repeats.

check-list-sources.py <list.tsv> [...]
check-list-sources.py --ucsc <genome> <list.tsv>

A line of coarse-tier-lists/ ends with two columns. `source places` is the start and end its
source states, 0-based and half-open. For an assembly aligned for the list they are the ones
measured in it. `reversed repeat pair` is, for an inversion, two reversed copies of one repeat
with an end of the inversion in each, as start-end/start-end, or `none:` and why there is no
such pair. A line fails where
  no places     it gives none, so nothing outside the graph holds its ends
  overlap       the drawn interval and the source's share under 0.8 of the longer one, or
                0.98 for a skip from a short-read call: gnomAD-SV, or a source that says
                `short-read` (ADR 0022)
  no pair       an inversion gives neither a pair nor a reason
  not mirrored  the ends are not the same place in the two copies. Two reversed copies swap
                at one place, so a base further left in one is a base further right in the
                other, and start + end is the same wherever the break lies. Each end may be
                1 kb off, as a listed end within 1 kb of another change is given as that one's

A line with `none:` rests on the other rule alone, that of check-list-ends.sh: its ends have to
be where the genomes that carry it turn.

--ucsc looks each pair up in UCSC's genomicSuperDups track, and needs the network. Mouse mm39
and fly dm6 have no such track: mouse's pair was measured by aligning mm39 to itself. So were
human chr3's two, in hg38, which UCSC doesn't list, so --ucsc reports those two lines.

Exits 1 on any failure. check-list-sources-plants.py plants a fault for each rule.
"""

import json
import re
import sys
import urllib.request

# as docs/adr/0022 has them: short-read callsets hold so many deletions that a random one
# is near
LEAST_OVERLAP = 0.8
LEAST_OVERLAP_SHORT_READ_SKIP = 0.98
SNAP = 1000

PAIR = re.compile(r'(\d+)-(\d+)/(\d+)-(\d+)$')


def mirrored(start, end, left, left_end, right, right_end):
    # the copies can differ in length, so their inner edges and their outer ones can
    # give two sums
    sums = sorted((left_end + right, left + right_end))
    return (
        left - SNAP <= start <= left_end + SNAP
        and right - SNAP <= end <= right_end + SNAP
        and sums[0] - 2 * SNAP <= start + end <= sums[1] + 2 * SNAP
    )


def faults(line):
    columns = line.split('\t') + [''] * 8
    start, end, kind = int(columns[1]), int(columns[2]), columns[3]
    found = []
    places = re.fullmatch(r'(\d+)-(\d+)', columns[6])
    if not places:
        found.append('no places')
    else:
        source_start, source_end = int(places[1]), int(places[2])
        shared = min(end, source_end) - max(start, source_start)
        overlap = shared / max(end - start, source_end - source_start)
        short_read = kind == 'skip' and re.search('gnomAD|short-read', columns[5])
        if overlap < (LEAST_OVERLAP_SHORT_READ_SKIP if short_read else LEAST_OVERLAP):
            found.append('overlap')
    if kind == 'inversion':
        pair = PAIR.match(columns[7])
        if pair and not mirrored(start, end, *map(int, pair.groups())):
            found.append('not mirrored')
        if not pair and not re.match(r'none: \S', columns[7]):
            found.append('no pair')
    return found


def unknown_pair(genome, line):
    columns = line.split('\t') + [''] * 8
    pair = PAIR.match(columns[7])
    if not pair:
        return []
    left, left_end, right, right_end = map(int, pair.groups())
    url = (
        f'https://api.genome.ucsc.edu/getData/track?genome={genome};track=genomicSuperDups'
        f';chrom={columns[0].split("#")[-1]};start={left};end={left_end}'
    )
    with urllib.request.urlopen(url, timeout=60) as answer:
        rows = json.load(answer)['genomicSuperDups']
    held = any(
        (r['chromStart'], r['chromEnd'], r['otherStart'], r['otherEnd']) == (left, left_end, right, right_end)
        and r['otherChrom'] == r['chrom']
        and r['strand'] != '+'
        for r in rows
    )
    return [] if held else ['pair not in genomicSuperDups']


def main():
    paths = sys.argv[1:]
    genome = None
    if paths[:1] == ['--ucsc']:
        genome, paths = (paths[1] if len(paths) > 1 else None), paths[2:]
    if not paths:
        print(__doc__.split('\n\n')[1], file=sys.stderr)
        return 2
    failed = 0
    for path in paths:
        with open(path) as f:
            lines = [l.rstrip('\n') for l in f if l.strip() and not l.startswith('#')]
        for line in lines:
            found = unknown_pair(genome, line) if genome else faults(line)
            if found:
                failed += 1
                print('FAIL', path.rsplit('/', 1)[-1], *line.split('\t')[:4], ', '.join(found))
        print(f'{path}: {len(lines)} changes held to their sources')
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())

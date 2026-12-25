#!/usr/bin/env python3
"""check-list-sources-plants.py

Runs check-list-sources.py on lists of one line each. A sound line has to exit 0, and one with
a fault planted in it has to exit 1 and name the rule it breaks and no other. For each limit
there is a line on either side of it, too long and too short at either end. Run in CI."""

import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

CHECK = Path(__file__).with_name('check-list-sources.py')
# two reversed copies of 50 kb with 1 Mb between them, and an inversion whose ends are their
# inner edges
PAIR = '1000000-1050000/2050000-2100000'
START, END = 1_050_000, 2_050_000
NONE = 'none: both ends are cuts in unique DNA'


def line(start=START, end=END, places=None, pair=PAIR, kind='inversion', source='a source'):
    places = f'{start}-{end}' if places is None else places
    columns = ['ref#0#chr1', start, end, kind, 1, source, places]
    return '\t'.join(map(str, columns + ([pair] if kind == 'inversion' else [])))


def skip(start, end, source):
    return line(start, end, '1000000-1100000', kind='skip', source=source)


PLANTS = [
    ('ends at the inner edges of the copies', line(), None),
    ('ends at their outer edges', line(1_000_000, 2_100_000), None),
    ('ends at one place inside them', line(1_030_000, 2_070_000), None),
    ('start 1.9 kb too long', line(START - 1900), None),
    ('start 2.1 kb too long', line(START - 2100), 'not mirrored'),
    ('start 2.1 kb too short, in the copy', line(1_032_100, 2_070_000), 'not mirrored'),
    ('end 1.9 kb too long', line(end=END + 1900), None),
    ('end 2.1 kb too long', line(end=END + 2100), 'not mirrored'),
    ('end 2.1 kb too short, in the copy', line(1_030_000, 2_067_900), 'not mirrored'),
    # each limit of a copy alone: the other end is in its copy and the sum within 2 kb
    ("start 1.5 kb past its copy's inner edge", line(START + 1500, END - 500), 'not mirrored'),
    ("end 1.5 kb past its copy's inner edge", line(START + 500, END - 1500), 'not mirrored'),
    ("start 1.5 kb past its copy's outer edge", line(998_500, 2_100_500), 'not mirrored'),
    ("end 1.5 kb past its copy's outer edge", line(999_500, 2_101_500), 'not mirrored'),
    ('copies of two lengths, at the outer edges', line(1_000_000, 2_105_000, pair='1000000-1050000/2050000-2105000'), None),
    ('no pair and no reason', line(pair=''), 'no pair'),
    ('no pair and an empty reason', line(pair='none: '), 'no pair'),
    ('no pair, with the reason', line(pair=NONE), None),
    ('no places', line(places=''), 'no places'),
    ('21% longer than its source, at the start', line(790_000, 1_790_000, '1000000-1790000', NONE), 'overlap'),
    ('21% longer than its source, at the end', line(1_000_000, 2_000_000, '1000000-1790000', NONE), 'overlap'),
    ('21% shorter than its source, at the start', line(1_210_000, 2_000_000, '1000000-2000000', NONE), 'overlap'),
    ('21% shorter than its source, at the end', line(1_000_000, 1_790_000, '1000000-2000000', NONE), 'overlap'),
    ('19% shorter than its source', line(1_190_000, 2_000_000, '1000000-2000000', NONE), None),
    ('an inversion from gnomAD-SV 3% off', line(1_003_000, 1_100_000, '1000000-1100000', NONE, source='gnomAD-SV v4.1 x'), None),
    ('a gnomAD-SV skip 3% off', skip(1_003_000, 1_100_000, 'gnomAD-SV v4.1 x'), 'overlap'),
    ('a gnomAD-SV skip 1% off', skip(1_001_000, 1_100_000, 'gnomAD-SV v4.1 x'), None),
    ('a skip from another short-read call 3% off', skip(1_003_000, 1_100_000, 'dbVar x, short-read'), 'overlap'),
    ('a long-read skip 19% off', skip(1_019_000, 1_100_000, 'HGSVC3 x'), None),
    ('a long-read skip 21% off', skip(1_021_000, 1_100_000, 'HGSVC3 x'), 'overlap'),
]


def judged(folder, i):
    name, planted, rule = PLANTS[i]
    path = folder / f'{i}.tsv'
    path.write_text(f'# a list\n{planted}\n')
    run = subprocess.run([sys.executable, CHECK, path], capture_output=True, text=True)
    said = [l for l in run.stdout.splitlines() if l.startswith('FAIL')]
    named = said[0].split('inversion ' if 'inversion' in said[0] else 'skip ', 1)[1] if said else None
    right = run.returncode == (1 if rule else 0) and named == rule
    return None if right else f'{name}: exit {run.returncode}, {named or "no fault"}, wanted {rule or "no fault"}'


def main():
    with tempfile.TemporaryDirectory(prefix='list-sources-plants-') as folder, ThreadPoolExecutor(8) as pool:
        wrong = [w for w in pool.map(lambda i: judged(Path(folder), i), range(len(PLANTS))) if w]
    print(*(f'WRONG {w}' for w in wrong), f'{len(PLANTS) - len(wrong)} of {len(PLANTS)} planted lines judged right', sep='\n')
    return 1 if wrong else 0


sys.exit(main())

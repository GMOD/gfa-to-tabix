#!/usr/bin/env python3
"""check-list-ends-plants.py <gfa-to-tabix binary>

Builds walk files of a small graph whose genomes read 40,000-100,000 backwards, and runs
check-list-ends.sh on lists with an end planted wrong: too long and too short, at either end,
or on a stray base. Each has to exit 1 and name the rule it breaks and no other, and the sound
lists have to exit 0. Run in CI, which has node for the published reader."""

import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BINARY = sys.argv[1]
CHECK = Path(__file__).with_name('check-list-ends.sh')
# the reference, a to e, cut where some genome turns, and pieces of the genomes' own
REFERENCE = {'a1': 36_000, 'a2': 4000, 'b1': 2000, 'stray': 1, 'b2': 53_999, 'b3': 4000, 'c1': 4000, 'c2': 36_000}
OWN = {'x': 5000, 'y': 5000}
NUMBER = {name: i + 1 for i, name in enumerate([*REFERENCE, *OWN])}
INSIDE = '<b3 <b2 <stray <b1'
TURNS = f'>a1 >a2 {INSIDE} >c1 >c2'
# turns 4 kb further out at either end
WIDE = '>a1 <c1 <b3 <b2 <stray <b1 <a2 >c2'
# reads only the middle, as where a repeat at the ends did not align
UNALIGNED = '>a1 >x <b2 >y >c2'
# reads the whole of it forward too
BOTH = f'>a1 >a2 >b1 >stray >b2 >b3 <c1 {INSIDE} <a2 >c1 >c2'
STRAY = '>a1 >a2 >x >stray >y <b2 >c1 >c2'
# backwards from end to end, as in an inversion around this one
THROUGH = f'<c2 <c1 {INSIDE} <a2 <a1'
FORWARD = '>a1 >a2 >b1 >stray >b2 >b3 >c1 >c2'

GOOD = (40_000, 100_000)
PLANTS = [
    # what is planted, the genomes, the list's inversions, the rule that has to fail
    ('ends where the genomes turn', [TURNS] * 3, [GOOD], None),
    ('start 1.2 kb too long', [TURNS] * 3, [(38_800, 100_000)], 'TURN'),
    ('start 1.2 kb too short', [TURNS] * 3, [(41_200, 100_000)], 'TURN'),
    ('end 1.2 kb too long', [TURNS] * 3, [(40_000, 101_200)], 'TURN'),
    ('end 1.2 kb too short', [TURNS] * 3, [(40_000, 98_800)], 'TURN'),
    ('both ends 0.99 kb too long', [TURNS] * 3, [(39_010, 100_990)], None),
    ('both ends 0.99 kb too short', [TURNS] * 3, [(40_990, 99_010)], None),
    ('half the genomes turn elsewhere', [TURNS] * 2 + [WIDE] * 2, [GOOD], None),
    ('more than half turn elsewhere', [TURNS] + [WIDE] * 2, [GOOD], 'TURN'),
    ('no genome aligns near the ends', [UNALIGNED] * 3, [GOOD], None),
    ('the genomes read the ends both ways', [BOTH] * 3, [GOOD], None),
    ('no genome reads it backwards', [FORWARD] * 3, [GOOD], 'TURN'),
    ('most genomes hold a listed inversion around it', [TURNS] + [THROUGH] * 3, [GOOD, (0, 140_000)], None),
    ('they hold it and it is not listed', [TURNS] + [THROUGH] * 3, [GOOD], 'TURN'),
    ('start on a stray base', [STRAY] * 3, [(42_001, 100_000)], 'STRAY'),
]


def gfa(genomes):
    lengths = REFERENCE | OWN
    walks = [('ref', 0, FORWARD.split())] + [(f'h{i}', 1, g.split()) for i, g in enumerate(genomes)]
    lines = ['H\tVN:Z:1.1\tRS:Z:ref'] + [f'S\t{NUMBER[n]}\t*\tLN:i:{bp}' for n, bp in lengths.items()]
    sign = {'>': '+', '<': '-'}
    links = dict.fromkeys(pair for _, _, steps in walks for pair in zip(steps, steps[1:]))
    lines += [f'L\t{NUMBER[a[1:]]}\t{sign[a[0]]}\t{NUMBER[b[1:]]}\t{sign[b[0]]}\t0M' for a, b in links]
    for sample, haplotype, steps in walks:
        bp = sum(lengths[s[1:]] for s in steps)
        lines.append(f'W\t{sample}\t{haplotype}\tchr1\t0\t{bp}\t' + ''.join(f'{s[0]}{NUMBER[s[1:]]}' for s in steps))
    return '\n'.join(lines) + '\n'


def judged(folder, i):
    name, genomes, changes, rule = PLANTS[i]
    (folder / f'{i}.gfa').write_text(gfa(genomes))
    subprocess.run([BINARY, folder / f'{i}.gfa', '--walks', '--refs', 'ref', '-o', folder / str(i)], check=True, capture_output=True)
    planted = folder / f'{i}.tsv'
    planted.write_text(''.join(f'ref#0#chr1\t{s}\t{e}\tinversion\t1\ta source\t{s}-{e}\n' for s, e in changes))
    run = subprocess.run([CHECK, planted, folder / f'{i}.ref.walks.gz'], capture_output=True, text=True)
    said = {l.split()[0] for l in run.stdout.splitlines() if l.startswith(('TURN ', 'STRAY ', 'UNREAD '))}
    right = run.returncode == (1 if rule else 0) and said == ({rule} if rule else set())
    return None if right else f'{name}: exit {run.returncode}, {said or "no fault"}, wanted {rule or "no fault"}\n{run.stdout}{run.stderr[-500:]}'


def main():
    with tempfile.TemporaryDirectory(prefix='list-ends-plants-') as name:
        folder = Path(name)
        # the first run installs the reader, so it goes alone
        wrong = [judged(folder, 0)]
        with ThreadPoolExecutor(4) as pool:
            wrong += pool.map(lambda i: judged(folder, i), range(1, len(PLANTS)))
        unread = subprocess.run([CHECK, folder / '0.tsv', folder / 'absent.walks.gz'], capture_output=True, text=True)
        if unread.returncode != 2:
            wrong.append(f'a walk file that is not there: exit {unread.returncode}, wanted 2')
    wrong = [w for w in wrong if w]
    print(*(f'WRONG {w}' for w in wrong), f'{len(PLANTS) + 1 - len(wrong)} of {len(PLANTS) + 1} plants judged right', sep='\n')
    return 1 if wrong else 0


sys.exit(main())

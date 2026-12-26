"""Which known variants each release of the drawing library draws right, from check-deletions.sh's output for each.

usage: board.py <known-variants.tsv> <check dir with out-<version>.txt> <copies.json> <out.json> <version=date> ...
"""
import json, re, sys
from pathlib import Path
rows = [l.rstrip('\n').split('\t') for l in open(sys.argv[1]) if l.strip() and l[0] != '#']
keys = [(r[0], r[1], r[6], r[7], r[10]) for r in rows]  # two rows can share their ends, so the words count too
runs = []
for arg in sys.argv[5:]:
    version, date = arg.split('='); wrong = {}; drawn = {}
    for l in Path(sys.argv[2], f'out-{version}.txt').read_text().split('\n'):
        c = l.split('\t')
        if len(c) < 3: continue
        m = re.match(r'(.+):(\d+)-(\d+)$', c[1])
        ends = (c[0], *(m.groups() if m else (c[1], '', '')))
        key = next((k for k in keys if k[:4] == ends and k[4] in l), None)
        assert key, f'{version}: a line that is no row of the table: {l[:160]}'
        if c[2] == 'right now': continue  # a known fault that this release mends
        drawn[key] = c[3].split(' | ')[0]
        wrong[key] = 'waits' if c[2].startswith('waits for') else 'wrong'
    state = [wrong.get(k, 'right') for k in keys]; runs.append(dict(version=version, date=date, state=state, drawn=[drawn.get(k, '') for k in keys]))
    print(version, date, {s: state.count(s) for s in ('right', 'wrong', 'waits')})
# the two repeats FLNA and EMD's inversion ends in, from UCSC's segmental duplications
copies = json.load(open(sys.argv[3])); at = {'UGT2B17': '68508114', 'RHD': '25265418', 'HBG': '5249062', 'C4': '31996629', 'GSTM1': '109683912'}
said = {n: int(next(r[8] for r in rows if r[6] == p and r[5] == 'deleted' and r[3] != '.' and r[2] != '.')) for n, p in at.items()}
json.dump(dict(rows=[dict(page=r[0], expect=r[5], start=r[6], end=r[7], until=r[9], what=r[10]) for r in rows], runs=runs, said=said, repeats=[[154335935, 154347246], [154384867, 154396222]]), open(sys.argv[4], 'w'))
for n, l in ((n, l) for n, l in copies.items() if n != 'turns'):
    c = l['chromosomes']; print(n, 'jump', sum(x['jumps'] for x in c), 'jump and lost', sum(x['jumps'] and x['copies'] < l['copies'] for x in c), 'the table says', said[n])

"""The rule for a species, over skips on a contig of the skip's own chromosome, by skips and by places (skips within 1 Mb of each other).
usage: table.py <species>"""
import sys, collections
sp = sys.argv[1]; main = collections.defaultdict(dict); P = {}
for l in open(f'{sp}.skips.tsv'):
    c = l.rstrip('\n').split('\t')
    if c[0] == 'main': main[c[1]][c[2]] = int(c[3])
    else: P[int(c[1])] = (list(map(float, c[11:18])), int(c[7]))
g = {'fewer': 'real', 'same': 'not lost', 'more': 'not lost', 'cannot count': '?'}; R = []
for l in open(f'{sp}.scored.tsv'):
    c = l.rstrip('\n').split('\t'); m = main[c[5]]
    R.append(dict(ch=c[1], p=int(c[2]), q=int(c[3]), path=c[5], v=g[c[7]], copies=int(c[9]), change=float(c[10]), t=P[int(c[0])][0], miss=P[int(c[0])][1], home=m.get(c[1], 0) >= .2 * sum(m.values())))
def places(rows):
    n = 0; last = None
    for r in sorted(rows, key=lambda r: (r['ch'], r['p'])):
        if last is None or r['ch'] != last[0] or r['p'] > last[1] + 1_000_000: n += 1; last = [r['ch'], r['q']]
        else: last[1] = max(last[1], r['q'])
    return n
print(sp, 'on a contig of another chromosome:', dict(collections.Counter(r['v'] for r in R if not r['home'])))
H = [r for r in R if r['home']]; K = ('not lost', 'real', '?')
print('on its own chromosome:', {k: f"{sum(r['v'] == k for r in H)} at {places([r for r in H if r['v'] == k])} places" for k in K}, 'of them with nothing missing', sum(r['miss'] == 0 for r in H))
for t in (.5, .75, .9):
    print(' walked', t, 'or more')
    for i, n in enumerate(('whole skip', 'left 50 kb', 'right 50 kb', 'left 200 kb', 'right 200 kb', 'middle 400 kb', 'left 400 kb')):
        print(f'   {n:<14}', {k: f"{len(x)} ({places(x)})" for k in K for x in [[r for r in H if r['v'] == k and r['t'][i] >= t]]})
print('real ones the rule would remove at .75:')
for r in H:
    if r['v'] == 'real' and r['t'][0] >= .75: print('  ', r['ch'], r['p'], r['q'], r['path'], 'walked', r['t'][0], 'reference copies', r['copies'], 'change', r['change'])

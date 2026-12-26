# tomato chr8: deletions, breaks and copies beside in both graphs, without carriers that step over a run of N
import re, collections, csv
I = '/mnt/sdb/cdiesh/mc/tomato-microtom-chr8-inputs'
gaps = {}
def N(s):
    if s not in gaps: gaps[s] = [m.span() for m in re.finditer('[Nn]{10,}', ''.join(open(f'{I}/{s}.chr8.fa').read().split('\n')[1:]))]
    return gaps[s]
G = {}
for g in ('mg', 'pilot'):
    D = collections.defaultdict(list); n = [0, 0]; br = collections.Counter(); per = collections.Counter()
    for l in open(f'tomato.{g}.tsv'):
        if l[0] != 'S': continue
        c = l.rstrip('\n').split('\t')
        s = c[4].split('#')[0]; a, b = sorted((int(c[5]), int(c[6])))
        over = any(x < b and y > a for x, y in N(s))
        if c[1] == 'break': br['with N' if over else 'no N'] += 1; continue
        n[over] += 1
        if not over: D[int(c[2]), int(c[3])].append(float(c[7])); per[s] += 1
    fl = [k for k, c in D.items() if 2 * sum(r >= .9 for r in c) >= len(c)]
    print(g, 'carrier skips', sum(n), 'over N', n[1], '| drawn', n[0], '| distinct', len(D), '| copy beside in half of carriers', len(fl),
          '| flagged carrier skips', sum(r >= .9 for c in D.values() for r in c), '| breaks of 10 kb+', dict(br))
    print(g, 'per strain', ' '.join(f'{k}={v}' for k, v in sorted(per.items())))
    G[g] = D
near = lambda k, D: any(abs(q[0] - k[0]) <= 1000 and abs(q[1] - k[1]) <= 1000 for q in D)
print('shared', sum(near(k, G['pilot']) for k in G['mg']), '| minigraph only', sum(not near(k, G['pilot']) for k in G['mg']), '| pilot only', sum(not near(k, G['mg']) for k in G['pilot']))

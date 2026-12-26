# recount both graphs' deletions without the carriers that have a run of 10 N or more between the sides of the skip
import re, collections, bisect, csv, os
M = '/mnt/sdb/cdiesh/mousePangenome/chrom/chr1'
gaps = {}
def N(s):
    if s not in gaps: gaps[s] = [m.span() for m in re.finditer('[Nn]{10,}', ''.join(open(f'{M}/{s}.chr1.fa').read().split('\n')[1:]))]
    return gaps[s]
def load(f):
    D = collections.defaultdict(list); n = [0, 0]
    for l in open(f):
        if l[0] != 'S': continue
        c = l.rstrip('\n').split('\t')
        if c[1] != 'del': continue
        s = c[4].split('#')[0]; a, b = sorted((int(c[5]), int(c[6])))
        over = any(x < b and y > a for x, y in N(s)); n[over] += 1
        if not over: D[int(c[2]), int(c[3])].append(float(c[7]))
    return D, n
for g in ('mg', 'pilot'):
    D, n = load(f'dump.{g}.tsv')
    fl = [k for k, c in D.items() if 2 * sum(r >= .9 for r in c) >= len(c)]
    print(g, 'carrier skips', sum(n), 'over N', n[1], '| distinct deletions left', len(D), 'flagged', len(fl), '| flagged carrier skips', sum(r >= .9 for c in D.values() for r in c))
    globals()[g] = D
near = lambda k, G: any(abs(q[0] - k[0]) <= 1000 and abs(q[1] - k[1]) <= 1000 for q in G)
print('shared', sum(near(k, pilot) for k in mg), '| minigraph only', sum(not near(k, pilot) for k in mg), '| pilot only', sum(not near(k, mg) for k in pilot))

"""Copies of each skipped stretch in the assembly's own chromosome, for a species' skips.tsv.
usage: score.py <species> <reference sample> <dir of *.pansn.fa> <workers>    writes <species>.cn.tsv, prints the rule's table
A contig belongs to the reference sequences it walks a fifth or more of its bp on, so an arm-to-arm chromosome is held to both arms
and an assembly in pieces is counted over all its pieces."""
import sys, os, random, collections, subprocess, shutil, statistics as st
from multiprocessing.pool import ThreadPool
sp, ref, D, W = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]); random.seed(11)
main, B = collections.defaultdict(dict), []
for l in open(f'{sp}.skips.tsv'):
    c = l.rstrip('\n').split('\t')
    if c[0] == 'main': main[c[1]][c[2]] = int(c[3])
    else: B.append(dict(id=int(c[1]), chrom=c[2], p=int(c[3]), q=int(c[4]), own=int(c[6]), path=c[8], gap=c[9] == '1', times=float(c[11])))
B = [b for b in B if not b['gap']]; os.makedirs('idx', exist_ok=True); os.makedirs(f'work.{sp}', exist_ok=True)
def fai(s):
    f = f'idx/{sp}.{s}.fai'
    if not os.path.exists(f) or not os.path.getsize(f): subprocess.run(['samtools', 'faidx', '--fai-idx', f, f'{D}/{s}.pansn.fa'], check=True)
    return {l.split('\t')[0]: int(l.split('\t')[1]) for l in open(f)}
strains = sorted({n.split('#')[0] for n in main})
with ThreadPool(W) as pool: F = dict(zip([ref] + strains, pool.map(fai, [ref] + strains)))
refname = {n.split('#')[-1]: n for n in F[ref]}; L = {c: F[ref][n] for c, n in refname.items()}
jobs = collections.defaultdict(dict)                     # reference sequences -> strain -> its contigs there
for s in strains:
    mine = {n: m for n, m in main.items() if n.split('#')[0] == s}; up = {}
    def top(x):
        while up.setdefault(x, x) != x: x = up[x]
        return x
    for n, m in mine.items():
        big = [c for c, v in m.items() if v >= .2 * sum(m.values())]
        if sum(m.values()) > 1_000_000:
            for c in big[1:]: up[top(c)] = top(big[0])
    sets = collections.defaultdict(set)
    for m in mine.values():
        for c in m: sets[top(c)].add(c)
    for t, cs in sets.items():
        names = [n for n, m in mine.items() if top(max(m, key=m.get)) == t]
        if names: jobs[tuple(sorted(cs))][s] = names     # none where the assembly has no contig of that chromosome: not counted
S = [b['q'] - b['p'] for b in B if b['q'] - b['p'] < 3_000_000] or [50_000]; rnd = {}
for c in sorted(L):
    rnd[c] = []
    for i in range(12):
        s = random.choice(S)
        if L[c] > s + 1_300_000: a = random.randrange(1_000_000, L[c] - s - 300_000); rnd[c].append((a, a + s))
def run(job):
    cs, who = job; w = f"work.{sp}/{'+'.join(cs)}"; os.makedirs(w, exist_ok=True); off, at = {}, 0
    for c in cs: off[c] = at; at += L[c] + 1
    R = {(f"brk:{b['chrom']}:{b['p']}-{b['q']}", off[b['chrom']] + b['p'], off[b['chrom']] + b['q']) for b in B if b['chrom'] in off and b['path'].split('#')[0] in who}
    R |= {(f'rnd:{c}:{a}-{z}', off[c] + a, off[c] + z) for c in cs for a, z in rnd[c]}
    with open(f'{w}/reg', 'w') as o:
        for r in sorted(R): print(*r, sep='\t', file=o)
    def cut(s, names, to): subprocess.run(['samtools', 'faidx', '--fai-idx', f'idx/{sp}.{s}.fai', f'{D}/{s}.pansn.fa', '-o', to] + names, check=True)
    cut(ref, [refname[c] for c in cs], f'{w}/{ref}.fa')
    for s, names in who.items(): cut(s, names, f'{w}/{s}.fa')
    out = subprocess.run(['./copies', f'{w}/reg', f'{w}/{ref}.fa'] + [f'{w}/{s}.fa' for s in who], capture_output=True, text=True, check=True).stdout
    shutil.rmtree(w); return out
with ThreadPool(W) as pool: T = ''.join(pool.imap_unordered(run, sorted(jobs.items(), key=lambda j: -len(j[1]))))
open(f'{sp}.cn.tsv', 'w').write(T)
C, base = {}, collections.defaultdict(list)
for l in T.splitlines():
    i, f, n, r, d, lost = l.split('\t'); s = f[:-3]; C[i, s] = (int(n), int(r), float(d))
    if i[:3] == 'rnd' and int(n) > 500 and int(r) == 1: base[s].append(float(d))
def verdict(i, s):
    n, r, d = C.get((i, s), (0, 0, 0))
    if n < 200 or len(base[s]) < 8: return 'cannot count'
    d -= st.median(base[s]) * r; return 'fewer' if d <= -.5 else 'more' if d >= .5 else 'same'
ctl = collections.Counter(verdict(i, s) for (i, s), v in C.items() if i[:3] == 'rnd' and v[0] > 500 and v[1] == 1)
print(sp, 'skips with no gap', len(B), 'in', len({b['path'].split('#')[0] for b in B}), 'strains; median span', st.median(b['q'] - b['p'] for b in B))
print('  random one-copy stretches called:', dict(ctl), ' median change by strain', round(min(map(st.median, base.values())), 2), '..', round(max(map(st.median, base.values())), 2))
with open(f'{sp}.scored.tsv', 'w') as o:
    for b in B:
        i = f"brk:{b['chrom']}:{b['p']}-{b['q']}"; s = b['path'].split('#')[0]; b['v'] = verdict(i, s); x = C.get((i, s), (0, 0, 0))
        print(b['id'], b['chrom'], b['p'], b['q'], b['own'], b['path'], b['times'], b['v'], *x, sep='\t', file=o)
g = {'fewer': 'real', 'same': 'not lost', 'more': 'not lost', 'cannot count': '?'}; N = collections.Counter(g[b['v']] for b in B)
print('  by copies:', dict(N))
for t in (.5, .6, .75, .9, 1.0): print(f'  walked {t} or more:', {k: f"{sum(b['times'] >= t and g[b['v']] == k for b in B)} of {N[k]}" for k in ('not lost', 'real', '?')})

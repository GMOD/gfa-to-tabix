# from-gaf's graph leaves a haplotype's own segments without bases: take them from the assembly, where the walk says they are
import re, os
C = os.environ['HOME'] + '/claude-scratch/one-recipe/b/common'
M = '/mnt/sdb/cdiesh/mousePangenome/chrom/chr1'
S = {}; W = []
for l in open(C + '/mg.chr1.gfa'):
    c = l.rstrip('\n').split('\t')
    if c[0] == 'S':
        S[c[1]] = [c[2], len(c[2]) if c[2] != '*' else int(next(v for v in c[3:] if v.startswith('LN:i:'))[5:])]
    else: W.append(c)
T = str.maketrans('ACGTNacgtn', 'TGCANtgcan')
seq = {}; filled = 0
for c in W:
    at = int(c[4])
    for o, s in re.findall(r'([<>])([^<>]+)', c[6]):
        n = S[s][1]
        if S[s][0] == '*':
            if c[1] not in seq: seq[c[1]] = ''.join(open(f'{M}/{c[1]}.chr1.fa').read().split('\n')[1:])
            b = seq[c[1]][at:at + n]; assert len(b) == n, (c[1], s, at)
            S[s][0] = b if o == '>' else b[::-1].translate(T); filled += 1
        at += n
    assert at == int(c[5]), (c[1], at, c[5])
with open(C + '/mg.chr1.filled.gfa', 'w') as f:
    for k, (b, n) in S.items():
        if b != '*': f.write(f'S\t{k}\t{b}\n')
    for c in W: f.write('\t'.join(c) + '\n')
print('segments filled', filled, '| left without bases', sum(b == '*' for b, _ in S.values()))

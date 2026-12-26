# Deletions of 10 kb or more whose carriers hold that much of their own sequence beside the skip.
# dump.py variant of beside.py. usage: zcat graph.gfa.gz | python3 -I beside.py REFSAMPLE CHROM
# A skip is two consecutive steps of a contig on the reference chromosome, one strand, forward, with
# 10 kb or more of reference between them. It is a deletion here when both steps are in one W line
# (a break between W lines is counted apart: viewers don't draw it as one). A carrier is flagged when,
# in the contig window from L before the skip to L after it (L = skip length), bases not on the
# chromosome's reference nodes (unaligned and clipped ones included) add up to 0.9 L or more.
import sys, re, bisect, collections
ref, want = sys.argv[1], sys.argv[2].encode()
ln = {}; pos = {}; lines = collections.defaultdict(list); step = re.compile(rb'([<>])(\d+)')
for l in sys.stdin.buffer:
    if l[0] == 83:
        f = l.rstrip(b'\n').split(b'\t')
        n = len(f[2])
        if f[2] == b'*':
            n = next(int(x[5:]) for x in f[3:] if x.startswith(b'LN:i:'))
        ln[f[1]] = n
    elif l[0] == 87:
        f = l.rstrip(b'\n').split(b'\t')
        if f[1].decode() == ref:
            if f[3].split(b'#')[-1] != want: continue
            at = int(f[4])
            for o, i in step.findall(f[6]):
                pos[i] = (at, o == b'<'); at += ln[i]
        else:
            lines[(f[1] + b'#' + f[2], f[3])].append((int(f[4]), int(f[5]), f[6]))
dels = collections.defaultdict(list); breaks = 0
for (path, contig), L in lines.items():
    L.sort()
    S = []  # contig start, contig end, ref start, ref end, strand, line
    for li, (start, end, walk) in enumerate(L):
        c = start
        for o, i in step.findall(walk):
            n = ln[i]
            if i in pos:
                a, rrev = pos[i]; S.append((c, c + n, a, a + n, (o == b'<') != rrev, li))
            c += n
    if not S: continue
    starts = [s[0] for s in S]; cum = [0]
    for s in S: cum.append(cum[-1] + s[1] - s[0])
    def onref(x, y):
        i = bisect.bisect_right(starts, x) - 1; i = max(i, 0); j = bisect.bisect_left(starts, y)
        if j <= i: return 0
        t = cum[j] - cum[i]
        t -= max(0, min(x, S[i][1]) - S[i][0]); t -= max(0, S[j-1][1] - max(y, S[j-1][0]))
        return t
    M = []
    for a, b in sorted((s[2], s[3]) for s in S):
        if M and a <= M[-1][1]: M[-1][1] = max(M[-1][1], b)
        else: M.append([a, b])
    for a, b in M: print('R', path.decode(), a, b, sep='\t')
    lo, hi = L[0][0], max(x[1] for x in L)
    for u, v in zip(S, S[1:]):
        if u[4] != v[4]: continue
        P, Q = (v[3], u[2]) if u[4] else (u[3], v[2])
        K = Q - P
        if K < 10000: continue
        miss = 0
        if u[5] != v[5]: miss = sum(L[k+1][0] - L[k][1] for k in range(u[5], v[5]))
        kind = 'break' if u[5] != v[5] else 'del'
        x, y = max(lo, u[1] - K), min(hi, v[0] + K)
        own = (y - x) - onref(x, y)
        print('S', kind, P, Q, path.decode(), u[1], v[0], round(own / K, 3), miss, sep='\t')

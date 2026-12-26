# Inversions of 10 kb or more of reference in a GFA's W lines, and how many turns each has.
# usage: pigz -dc graph.gfa.gz | python3 -I inv.py REFSAMPLE [min_bp]
# A contig's steps on reference nodes, in contig order, are cut into runs of one strand; runs under
# min_bp of reference are folded into their neighbours. A run on the contig's minority strand is an
# inversion. Each of its two sides is a turn (the next run is in the same W line), a break (the next
# run is in another W line) or an end (no further step on the reference).
import sys, array, collections, re
ref = sys.argv[1]; MIN = int(sys.argv[2]) if len(sys.argv) > 2 else 10000
ln = {}; pos = {}; lines = collections.defaultdict(list); step = re.compile(rb'([<>])(\d+)')
for l in sys.stdin.buffer:
    if l[0] == 83:  # S
        f = l.rstrip(b'\n').split(b'\t', 3)
        ln[int(f[1])] = len(f[2])
    elif l[0] == 87:  # W
        f = l.rstrip(b'\n').split(b'\t')
        s, chrom, start = f[1].decode(), f[3].decode(), int(f[4])
        if s == ref:
            at = start
            for o, i in step.findall(f[6]):
                i = int(i); pos[i] = (chrom, at, o == b'<'); at += ln[i]
        else:
            lines[(s + '#' + f[2].decode(), chrom)].append((start, f[6]))
total = collections.Counter(); out = []
for (path, contig), L in lines.items():
    L.sort()
    runs = collections.defaultdict(list)  # ref chrom -> [strand, line, lo, hi, bp]
    for li, (start, walk) in enumerate(L):
        for o, i in step.findall(walk):
            p = pos.get(int(i))
            if p is None: continue
            chrom, a, rrev = p; b = a + ln[int(i)]; rev = (o == b'<') != rrev
            R = runs[chrom]
            if R and R[-1][0] == rev and R[-1][1] == li:
                r = R[-1]; r[2] = min(r[2], a); r[3] = max(r[3], b); r[4] += b - a
            else: R.append([rev, li, a, b, b - a])
    for chrom, R in runs.items():
        # fold short runs into the run before them, then rejoin equal neighbours of one line
        M = []
        for r in R:
            if r[4] < MIN: continue
            if M and M[-1][0] == r[0] and M[-1][1] == r[1]:
                m = M[-1]; m[2] = min(m[2], r[2]); m[3] = max(m[3], r[3]); m[4] += r[4]
            else: M.append(r[:])
        bp = [0, 0]
        for r in M: bp[r[0]] += r[4]
        major = bp[1] > bp[0]
        # neighbouring minority runs split by a break are separate inversions, each with its own sides
        for k, r in enumerate(M):
            if r[0] == major: continue
            sides = []
            for n in (k - 1, k + 1):
                if n < 0 or n >= len(M): sides.append('end')
                elif M[n][1] != r[1]: sides.append('break')
                elif M[n][0] != r[0]: sides.append('turn')
                else: sides.append('same')
            turns = sides.count('turn'); total[turns] += 1
            out.append((path, contig, chrom, r[2], r[3], r[4], turns, '+'.join(sorted(sides))))
print('inversions of %d bp or more, by turns:' % MIN, dict(sorted(total.items())))
print('by sides:', dict(collections.Counter(x[7] for x in out)))
for x in sorted(out, key=lambda x: (x[2], x[3])):
    print(*x, sep='\t')

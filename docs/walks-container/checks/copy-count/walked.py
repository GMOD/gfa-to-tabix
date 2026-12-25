"""Share of each skipped stretch, and its mean depth, that the same contig's drawn walks (W lines, no base used twice) step elsewhere. 
usage: zcat walks.gfa.gz | walked.py breaks.jsonl reference-sample   prints id, gap, share walked, mean times walked"""
import sys, json, re, collections
D = collections.defaultdict(list)
for l in open(sys.argv[1]):
    b = json.loads(l)
    if b['forward']: D[b['path']].append(b)
ln, at, A = {}, {}, collections.defaultdict(list); step = re.compile(r'[<>](\d+)')
for l in sys.stdin:
    if l[0] == 'S': c = l.rstrip('\n').split('\t'); m = [t for t in c[3:] if t.startswith('LN:i:')]; ln[int(c[1])] = int(m[0][5:]) if m else len(c[2])
    elif l[0] == 'W':
        c = l.rstrip('\n').split('\t'); name = '#'.join(c[1:4])
        if c[1] == sys.argv[2]:
            o = int(c[4])
            for n in map(int, step.findall(c[6])): at[n] = (c[3], o); o += ln[n]
        elif name in D:
            v = A[name]; ch = c[3]
            for n in map(int, step.findall(c[6])):
                x = at.get(n)
                if x and x[0] == ch:
                    if v and v[-1][1] == x[1]: v[-1][1] = x[1] + ln[n]
                    else: v.append([x[1], x[1] + ln[n]])
for p, v in D.items():
    iv = sorted(A[p])
    for b in v:
        P, Q = b['p'], b['q']; cov = dep = 0; end = P
        for x, y in iv:
            if x >= Q: break
            x, y = max(x, P), min(y, Q)
            if x < y: dep += y - x; cov += max(0, y - max(x, end)); end = max(end, y)
        print(b['id'], int(b['gap']), round(cov / (Q - P), 3), round(dep / (Q - P), 3), sep='\t')

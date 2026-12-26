# how many of a coarse tier's marks of 10 kb or more have an event with the same two ends, and so a count
import gzip,sys,collections,bisect
tier,events=sys.argv[1:3]; TOL=1000
ev=collections.defaultdict(list)
for l in gzip.open(events,'rt'):
    if l[0]=='#': continue
    q=l.rstrip('\n').split('\t')
    if q[3]!='event': continue
    ev[q[0]].append((min(int(q[4]),int(q[6])),max(int(q[4]),int(q[6])),int(q[8]),int(q[9]),q[5]!=q[7],q[5]=='-',frozenset(q[10].split(','))))
for k in ev: ev[k].sort()
N={}; L=[]
for l in gzip.open(tier,'rt'):
    if l[0]=='#': continue
    q=l.rstrip('\n').split('\t')
    if q[3]=='N': N[q[4]]=(int(q[5]),q[6],int(q[7]),int(q[8]))
    elif q[3]=='L': L.append((q[0],q[4],q[5]))
flip={'+':'-','-':'+'}
adj=collections.defaultdict(set)
for ref,a,b in set(L):
    adj[a].add(b); adj[b[:-1]+flip[b[-1]]].add(a[:-1]+flip[a[-1]])
def out(n):  # reference base a step leaves at
    r,_,s,e=N[n[:-1]]; return e if n[-1]=='+' else s
def into(n):
    r,_,s,e=N[n[:-1]]; return s if n[-1]=='+' else e
marks={}
for n in list(adj):
    if n[:-1] not in N or N[n[:-1]][0]!=0: continue
    ref=N[n[:-1]][1]
    for m in adj[n]:
        if m[:-1] not in N: continue
        if N[m[:-1]][0]==0:
            if N[m[:-1]][1]==ref: way=(m,0)
            else: continue
            ways=[way]
        else:
            own=N[m[:-1]][3]-N[m[:-1]][2]
            ways=[(k,own) for k in adj[m] if k[:-1] in N and N[k[:-1]][0]==0 and N[k[:-1]][1]==ref]
        for k,own in ways:
            a,b=out(n),into(k); turn=n[-1]!=k[-1]
            if not turn and own==0 and a==b: continue
            lo,hi=min(a,b),max(a,b)
            if max(hi-lo,own)<10000: continue
            if not turn and ((n[-1]=='+' and b<a) or (n[-1]=='-' and b>a)): kind='back'
            else: kind='turn' if turn else 'skip' if hi-lo-own>=10000 else 'gain' if own-(hi-lo)>=10000 else 'swap'
            marks[(ref,lo,hi,own,kind)]=1
C=collections.Counter(); G=collections.Counter(); H=collections.Counter()
for ref,lo,hi,own,kind in marks:
    C[kind]+=1; e=ev[ref]; i=bisect.bisect_left(e,(lo-TOL,)); hs=set()
    while i<len(e) and e[i][0]<=lo+TOL:
        x=e[i]; i+=1
        if abs(x[1]-hi)<=TOL and (kind=='turn')==x[4] and abs(x[2]-own)<=max(TOL,.1*own): hs|=x[6]
    if hs: G[kind]+=1; H[len(hs)]+=1
print(tier.split('/')[-1]); 
for k in C: print(f'  {k}: {G[k]} of {C[k]} marks have a count ({100*G[k]//C[k]}%)')
print('  carriers of the counted:',sorted(H.items())[:20])

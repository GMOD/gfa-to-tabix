"""Sets jumpcall's haplotypes beside PAV, dipcall and SVIM-asm, haplotype by haplotype.
usage: compare.py <known-variants.tsv> <calls dir> <out dir of one.sh>
A caller's deletion matches a jump where its size is within 2% and it starts within the jump's length of it: a deletion
in a repeat can be set down anywhere along it. A deletion of the place's own pieces adding to 80% of it is `pieces`."""
import sys,glob,os,re
from collections import Counter,defaultdict
table,calls,out=sys.argv[1:]
rows=[l.rstrip('\n').split('\t') for l in open(table) if l.strip() and l[0]!='#']
ev=defaultdict(dict); bed={}
for p in glob.glob(calls+'/*.tsv'):
    for l in open(p):
        if l[0]=='#': continue
        c=l.rstrip('\n').split('\t'); k=(c[0],int(c[1]),int(c[2])); 
        if ev[k].get(c[3])!='lost': ev[k][c[3]]=c[9]
        bed[k]=os.path.basename(p)[:-4]
sv=defaultdict(list); have=defaultdict(set)
for p in glob.glob(out+'/*.tsv'):
    caller,s=os.path.basename(p)[:-4].split('.',1); ls=open(p).read().split('\n')
    if '#done' not in ls: continue
    have[caller].add(s)
    for l in ls:
        c=l.split('\t')
        if len(c)<9: continue
        pos,r,a=int(c[1]),int(c[2]),int(c[3]); m=re.search(r'SVLEN=(-?\d+)',c[6]); 
        d=(r-1) if r>a else 0
        if not d: continue
        gt=re.split(r'[|/]',c[8].split(':')[0])
        hs=[f'{s}#{i+1}' for i,g in enumerate(gt) if g not in('0','.')] if len(gt)==2 else [f'{s}#{i}' for i in(1,2) if gt[0] not in '0.']
        for h in hs: sv[caller,h].append((c[0],pos,pos+d,c[5]))
known={(r[1].split('#')[2],int(r[6]),int(r[7])):r for r in rows if r[0]=='human' and r[6]!='.' and r[4]!='tier'}
def says(caller,h,k):
    ch,s,e=k; n=e-s; ds=[x for x in sv[caller,h] if x[0]==ch]
    if any(abs((b-a)-n)<=.02*n and abs(a-s)<=n for _,a,b,_ in ds): return 'del'
    cov=sum(max(0,min(b,e)-max(a,s)) for _,a,b,_ in ds)
    return 'pieces' if cov>=.8*n else 'no'
C=['PAV','dipcall','SVIM-asm']; print({c:len(have[c]) for c in C})
print('place                       | table | jumpcall |', ' | '.join(f'{c}: called, both, only ours, only theirs' for c in C))
tot=Counter()
which=[k for k in ev if k in known]; extra=[k for k in ev if k not in known and 'lost' in ev[k].values()]
for name,ks in(('known',which),('not in the table',extra)):
    print('--',name)
    for k in sorted(ks):
        cells=[]
        for c in C:
            hs=[f'{s}#{i}' for s in have[c] for i in(1,2)]
            ours={h for h in hs if ev[k].get(h)=='lost'}; ans={h:says(c,h,k) for h in hs}
            theirs={h for h in hs if ans[h]!='no'}; pcs=sum(v=='pieces' for v in ans.values())
            cells.append(f"{len(theirs):4} {len(ours&theirs):4} {len(ours-theirs):4} {len(theirs-ours):4}{f' ({pcs} in pieces)' if pcs else ''}")
            if name=='known': tot[c,'both']+=len(ours&theirs); tot[c,'ours']+=len(ours-theirs); tot[c,'theirs']+=len(theirs-ours)
        r=known.get(k); said=(r[8] if r[5]=='deleted' else 'none') if r else ''
        print(f"{bed[k]+' '+k[0]+':'+str(k[1])+' '+str(k[2]-k[1]):28}|{said:>6} |{sum(v=='lost' for v in ev[k].values()):5} of {len(ev[k]):3} | "+' | '.join(cells))
print(dict(tot))

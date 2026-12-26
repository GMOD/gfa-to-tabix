"""Sets jumpcall's evidence beside the known-variants table and what bandage-core 40.3.0 draws.

usage: score.py <known-variants.tsv> <dir of evidence .tsv and .vcf> <check-deletions.sh output for the viewer>"""
import sys, re
from pathlib import Path
from collections import Counter
rows=[l.rstrip('\n').split('\t') for l in open(sys.argv[1]) if l.strip() and l[0]!='#']
ev=[]
for p in Path(sys.argv[2]).glob('*.tsv'): ev+=[l.rstrip('\n').split('\t')+[p.stem] for l in open(p) if l[0]!='#']
view={}
for l in open(sys.argv[3]):
    c=l.split('\t'); m=re.match(r'GRCh38#0#(.+):(\d+)-(\d+)$',c[1]) if len(c)>3 and c[0]=='human' else None
    if m: view[m[1],int(m[2]),int(m[3])]='right' if c[2]=='right now' else c[3].split(' | ')[0]
print(f"{'place':30}{'table':>6}{'jump':>6}  what jumpcall says  |  share of words short, by tenths  |  viewer 40.3.0")
for r in rows:
    if r[0]!='human' or r[4]=='tier' or r[5] not in('deleted','skipped') or r[6]=='.': continue
    ch,s,e=r[1].split('#')[2],int(r[6]),int(r[7]); js=[x for x in ev if x[0]==ch and int(x[1])==s and int(x[2])==e]
    if not js: continue
    by={}
    for x in js: by.setdefault(x[3],[]).append(x)
    c=Counter('lost' if any(x[9]=='lost' for x in v) else v[0][9] for v in by.values()); h=Counter(min(9,int(float(v[0][8])*10)) for v in by.values())
    print(f"{js[0][-1]+' '+ch+':'+str(s):30}{r[8] if r[5]=='deleted' else 'none':>6}{len(by):>6}  {dict(c)}  |  {' '.join(str(h.get(i,'.')) for i in range(10))}  |  {view.get((ch,s,e),'right')}")

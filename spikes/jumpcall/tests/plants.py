"""Small graphs whose answer is known, one trap each.  usage: plants.py <jumpcall>"""
import random, subprocess, sys, tempfile, os
R=random.Random(7); seq=lambda n:''.join(R.choice('ACGT') for _ in range(n))
rc=lambda s:s[::-1].translate(str.maketrans('ACGTN','TGCAN'))
A,D,B,C,X=seq(9000),seq(5000),seq(4000),seq(9000),seq(5000)      # ref is A D B C. D is what gets jumped
near=''.join(R.choice('ACGT') if R.random()<.005 else c for c in D)  # D's copy, 1 letter in 200 other
N=D[:2000]+'N'*1000+D[3000:]
nodes=dict(A=A,D=D,B=B,C=C,X=X,E=near,F=rc(near),G='N'*5000,H=D[:2500],J=seq(300))
REF='>A>D>B>C'
def case(name,walks,want,kind=None,ref=REF): return name,walks,want,kind,ref
cases=[
 case('a clean deletion','>A>B>C','lost'),
 case('a contig written from its other end','<C<B<A','lost'),
 case('its copy set down 4 kb on','>A>B>E>C','kept'),
 case('its copy set down before it','>E>A>B>C','kept'),
 case('its copy set down turned round','>A>B>F>C','turned'),
 case('the same, contig from its other end','<C<F<B<A','turned'),
 case('other DNA of the same length beside it','>A>B>X>C','lost'),
 case('other DNA in place of it','>A>X>B>C','lost'),
 case('N in place of it','>A>G>B>C','unknown'),
 case('half of it still there','>A>H>B>C','part'),
 case('its copy on another contig',['>A>B>C','>J>E>J'],'kept'),
 case('contig left out of the graph there',[('c1',0,'>A'),('c1',14000,'>B>C')],'unknown'),
 case('no jump','>A>D>B>C',None),
 case('an inversion','>A>D<B>C',None,'INV'),
 case('an inversion, contig from its other end','<C>B<D<A',None,'INV'),
 case('two copies in the reference, one left','>A>B>D>C','lost',None,'>A>D>B>D>C'),
]
bad=0
for name,walks,want,kind,ref in cases:
    if isinstance(walks,str): walks=[walks]
    L=lambda w:sum(len(nodes[c]) for c in w[1::2])
    ws=[('ref','0','chr1',0,ref)]
    for i,w in enumerate(walks): ws.append(('s','1',*((f'ctg{i}',0,w) if isinstance(w,str) else w)))
    with tempfile.TemporaryDirectory() as d:
        open(d+'/g.gfa','w').write('\n'.join([f'S\t{k}\t{v}' for k,v in nodes.items()]+[f'W\t{a}\t{h}\t{c}\t{s}\t{s+L(w)}\t{w}' for a,h,c,s,w in ws])+'\n')
        r=subprocess.run([sys.argv[1],d+'/g.gfa','--reference','ref','--evidence',d+'/e.tsv'],capture_output=True,text=True)
        got=[l.split('\t')[9].strip() for l in open(d+'/e.tsv') if l[0]!='#'] if r.returncode==0 else [r.stderr]
        calls=[l.split('\t')[4].strip('<>') for l in r.stdout.split('\n') if l and l[0]!='#' and l.split('\t')[9]=='1']
    wantcalls=['DEL'] if want=='lost' else [kind] if kind else []
    ok=got==([want] if want else []) and calls==wantcalls; bad+=not ok
    print('ok   ' if ok else 'WRONG',name,'|',got,calls,'' if ok else f'wanted {want} {wantcalls}')
print(f'{len(cases)-bad} of {len(cases)}'); sys.exit(bool(bad))

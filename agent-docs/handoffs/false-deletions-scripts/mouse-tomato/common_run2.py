# the common test on the places my judge read (real.tsv), one --changes list a graph
import csv, gzip, subprocess, os, re, sys
D = os.environ['HOME'] + '/claude-scratch/one-recipe/b'; C = D + '/common'
M = '/mnt/sdb/cdiesh/mousePangenome/chrom/chr1'
rows = list(csv.DictReader(open(D + '/real.tsv'), delimiter='\t'))
# the second version of the common test: which cases (all, or the five named) and where its outputs go
TAG = sys.argv[1]
FIVE = {('C3H_HeJ', '63013946'), ('A_J', '170895680'), ('FVB_NJ', '46422265'), ('A_J', '177885523'), ('PWK_PhJ', '108957146')}
if TAG == 'five': rows = [r for r in rows if (r['strain'], r['P']) in FIVE]
# minigraph's graph cut to chr1: the whole genome's bases would be read otherwise
src = '/mnt/sdb/cdiesh/mousePangenome/walks-parted-2026-12-25/walks.gfa.gz'
mg = C + '/mg.chr1.gfa'
if not os.path.exists(mg):
    W = [l for l in gzip.open(src, 'rt') if l.startswith('W') and l.split('\t')[3].split('#')[-1] == 'chr1']
    need = {s for l in W for s in re.findall(r'[<>]([^<>\t\n]+)', l.split('\t')[6])}
    with open(mg + '.tmp', 'w') as f:
        for l in gzip.open(src, 'rt'):
            if l.startswith('S') and l.split('\t')[1] in need: f.write(l)
        f.writelines(W)
    os.rename(mg + '.tmp', mg)
gfas = {'minigraph': C + '/mg.chr1.filled.gfa', 'pilot': '/mnt/sdb/cdiesh/mc/mouse-mm39-chr1-pilot/out/mouse-mm39-chr1-pilot.gfa.gz'}
for g, gfa in gfas.items():
    R = [r for r in rows if r['graph'] == g]
    with open(f'{C}/{TAG}.{g}.changes.tsv', 'w') as f:
        for r in R:
            print(r['strain'] + '#1', 'chr1', r['P'], r['Q'], abs(int(r['cr']) - int(r['cl'])), sep='\t', file=f)
    fa = [v for s in sorted({r['strain'] for r in R}) for v in ('--fasta', f'{s}={M}/{s}.chr1.fa')]
    subprocess.run(['python3', C + '/v2/judgeChanges.py', '--gfa', gfa, '--ref', 'mm39', *fa, '--changes', f'{C}/{TAG}.{g}.changes.tsv',
                    '--out', f'{C}/{TAG}.{g}.judged.tsv', '--jobs', '3', '--work', f'{C}/work.{TAG}.{g}'], check=True)

# python3 -I strict-table.py VERDICTS GW_10MB_TSV GW_10MB_ROWS: each mark the 10 Mb views draw under the strict file, once,
# with the VCF records that confirm it: haplotypes confirmed of counted, the records (POS, REF bp, LV), the
# largest |ALT-REF - row|
import csv, sys
from collections import defaultdict
verdicts, gw, gw_rows = sys.argv[1:4]
# the rows each mark draws, by their own bp
drawn_rows = set()
for line in open(gw_rows):
    f = line.rstrip('\n').split('\t')
    drawn_rows.add((f[1], int(f[2]), int(f[4]), int(f[6])))
drawn = {}
for line in open(gw):
    if line.startswith('#'):
        continue
    f = line.rstrip('\n').split('\t')
    chrom = f[0].split(':')[0]
    vs, ve = (int(v.replace(',', '')) for v in f[0].split(':')[1].split('-'))
    for m in (f[7].split(' ') if f[7] else []):
        span, kind, haps = m.split(':')
        lv, rj = map(int, span.split('-'))
        drawn.setdefault((f'GRCh38#0#{chrom}', lv, rj), (kind, int(haps), []))[2].append((f[0], rj >= vs - 1 and lv <= ve))
info = defaultdict(lambda: {'n': 0, 'ok': 0, 'records': set(), 'diff': 0, 'own': set()})
rows = csv.DictReader((l.lstrip('#') for l in open(verdicts)), delimiter='\t')
for r in rows:
    key = (r['seq'], int(r['leavePos']), int(r['rejoinPos']))
    if key not in drawn or (key[0], key[1], key[2], int(r['ownBp'])) not in drawn_rows:
        continue
    d = info[key]
    d['n'] += 1
    d['own'].add(int(r['ownBp']))
    if r['altMinusRef']:
        diff = abs(int(r['altMinusRef']) - int(r['rowDelta']))
        ok = diff <= max(0.01 * abs(int(r['rowDelta'])), 1000)
        d['ok'] += ok
        d['diff'] = max(d['diff'], diff)
        d['records'].add(f"{r['recordPos']}/{int(r['recordRef']):,}bp/LV{r['LV']}")
print('place\tspan\town\tkind\thaplotypes\tVCF: confirmed of counted, records, largest |ALT-REF - row|\tdrawn in view at')
for key in sorted(drawn, key=lambda k: (int(k[0].split('chr')[-1].replace('X', '23').replace('Y', '24')), k[1])):
    kind, haps, views = drawn[key]
    d = info[key]
    own = sorted(d['own'])
    print(f"{key[0].split('#')[-1]}:{key[1]+1:,}-{key[2]:,}\t{key[2]-key[1]:,}\t{own[0]:,}..{own[-1]:,}\t{kind}\t{haps}\t{d['ok']}/{d['n']}, {' '.join(sorted(d['records']))}, {d['diff']:,} bp\t{' '.join(v for v, inview in views if inview) or '(in cuts only)'}")

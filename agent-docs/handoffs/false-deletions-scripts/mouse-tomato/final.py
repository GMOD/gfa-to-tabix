import csv, os, collections
exec(open('ngaps.py').read().split('for g in')[0])
rows = list(csv.DictReader(open('both_judges.tsv'), delimiter='\t'))
for r in rows:
    a, b = sorted((int(r['cl']), int(r['cr'])))
    r['overN'] = r['graph'] == 'pilot' and any(x < b and y > a for x, y in N(r['strain']))
T = collections.Counter(); D = collections.Counter()
for r in rows:
    if r['overN']: T[r['set'], 'over N, not drawn'] += 1; continue
    T[r['set'], 'common ' + r['common']] += 1; T[r['set'], 'mine ' + r['verdict']] += 1
    D[r['common'], float(r['direct']) >= .5] += 1
for k in sorted(T): print(*k, T[k], sep='\t')
print('direct test drops (common verdict, dropped):', dict(D))
for r in rows:
    if r['common'] == 'true' and float(r['direct']) >= .5: print('common true but stretch is between the flanks:', r['set'], r['strain'], r['P'], r['Q'], r['direct'])
for k in 'abcd':
    w = [r for r in rows if r['kind'] == k and not r['overN']]
    print('kind', k, len(w), '; '.join(f"{r['strain']} {r['P']}-{r['Q']} contig {r['contig_at']} ({r['set']}, common {r['common']})" for r in w[:3]))

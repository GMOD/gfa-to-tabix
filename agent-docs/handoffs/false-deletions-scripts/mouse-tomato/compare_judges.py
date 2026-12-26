import csv, os, collections
D = os.environ['HOME'] + '/claude-scratch/one-recipe/b'
J = {}
for g in ('minigraph', 'pilot'):
    f = f'{D}/common/{g}.judged.tsv'
    for r in csv.DictReader(open(f), delimiter='\t'):
        J[g, r['path'].split('#')[0], r['from'], r['to']] = (r['verdict'], r['why'], r.get('stretch_left_out', ''))
rows = list(csv.DictReader(open(D + '/real.tsv'), delimiter='\t'))
mine = {'right': 'true', 'wrong': 'false', 'undecidable': "can't tell"}
T = collections.Counter(); X = collections.Counter(); diff = []; miss = 0
with open(D + '/both_judges.tsv', 'w') as out:
    w = csv.DictWriter(out, list(rows[0]) + ['common', 'common_why'], delimiter='\t', extrasaction='ignore'); w.writeheader()
    for r in rows:
        c = J.get((r['graph'], r['strain'], r['P'], r['Q']))
        if not c: miss += 1; continue
        r['common'], r['common_why'] = c[0], c[1]; w.writerow(r)
        T[r['set'], c[0]] += 1; X[mine[r['verdict']], c[0]] += 1
        if mine[r['verdict']] != c[0] and "can't tell" not in (mine[r['verdict']], c[0]): diff.append(r)
print('missing', miss)
print('common test by set'); [print(' ', *k, v, sep='\t') for k, v in sorted(T.items())]
print('mine x common'); [print(' ', *k, v, sep='\t') for k, v in sorted(X.items())]
print('why'); [print(' ', *k, v) for k, v in sorted(collections.Counter((r['set'], v[0], v[1]) for r in rows for v in [J.get((r['graph'], r['strain'], r['P'], r['Q']))] if v).items())]
print('flat disagreements', len(diff))
for r in diff: print(r['set'], r['strain'], r['P'], r['Q'], 'mine', r['verdict'], r['inside'], r['kind'], '| common', r['common'], r['common_why'], sep='\t')

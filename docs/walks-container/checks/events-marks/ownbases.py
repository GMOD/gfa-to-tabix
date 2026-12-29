"""What each haplotype of a mark has of the stretch the mark says it skips, by its own bases.

Usage: python3 -I ownbases.py WALKS SEGMENTS HAPLOTYPES CANDIDATES.tsv OUT.tsv [PARTS]

The VCF that markcheck.py holds a mark to is made from the same graph, so it says how long a change is and not
what the bases are: 155 haplotypes skip chr11:50,154,879-50,324,222 with 169 kb of their own in its place, which
is that stretch turned round. This reads each haplotype's walk and the graph's segments (segments.py's store)
and asks, for each row of candidates.py and each haplotype it lists, whether the skipped stretch is gone:

  elsewhere    its walks step on more than 5% of the stretch, on whichever contig. The steps are counted, not
               the rows' spans: a walk that spans the stretch and jumps it has none of it
  in place     its own bases between the two sides hold 40% or more of the stretch, the same way round or turned
  beside       it has 40% or more of the stretch within the stretch's length on its contig, as far from the outer
               side of the two places as the reference has it: a copy the graph set down beside its place
  not told     its contig does not follow the reference for 20 kb of the 200 kb on both sides of the stretch, the
               same way round, so the graph alone puts it there. A break in the contig on the way is no matter
  gone         none of these, or the row skips under 1,000 bp and only adds sequence

Bases are the same where they lie in a 25-mer both have. confirmed.py takes a haplotype out of a mark unless it
is `gone`. OUT.tsv has a line a row and haplotype: seq, leavePos, rejoinPos, ownBp, haplotype number, name,
verdict, and the shares it rests on: stepped, in place the same way, in place turned, in line, and the bp of
reference the contig steps in the 200 kb before and after.
"""

import collections
import os
import sys
from multiprocessing import Pool

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from segments import COMPLEMENT, Segments
from walk_runs import Runs, copy_of

WORD = 25
STEPS = 0.05
HAS = 0.4
WHOLE = 0.8
FLANK = 200_000
FOLLOWED = 20_000
LEAST = 1_000


def words(bases):
    return {bases[i : i + WORD] for i in range(len(bases) - WORD + 1)}


def held(reference, own):
    """How much of the reference lies in words that are in `own`"""
    bases = upto = 0
    for i in range(len(reference) - WORD + 1):
        if reference[i : i + WORD] in own:
            bases += i + WORD - max(i, upto)
            upto = i + WORD
    return bases / len(reference)


def in_line(reference, own, start, end):
    """How much of reference[start:end] is in `own` as far from its start or its end, give or take 2%"""
    near = max(100, (end - start) // 50)
    at = collections.defaultdict(list)
    for i in range(len(own) - WORD + 1):
        at[own[i : i + WORD]].append(i)
    longer = len(own) - len(reference)
    bases = upto = 0
    for i in range(start, end - WORD + 1):
        if any(abs(p - i) <= near or abs(p - i - longer) <= near for p in at.get(reference[i : i + WORD], ())):
            bases += i + WORD - max(i, upto)
            upto = i + WORD
    return bases / (end - start)


def judge(runs, told, haplotype, start, end):
    size = end - start
    across = [r for r in runs.runs.get(haplotype, ()) if r[0] < start and r[1] > end and (start == end or (start, end) in r[2])]
    if not across:
        # the row's own walk has to be there
        raise SystemExit(f'{haplotype} has no walk from {start} to {end}')
    _, _, _, along, path, first, last = across[0]
    # the contig's other runs the same way round, before this one on the contig and after it
    same_way = [r for r in runs.runs[haplotype] if r[4] == path and r[3] == along]
    left = [r for r in same_way if (r[6] <= first if along else r[5] >= last)] + across[:1]
    right = [r for r in same_way if (r[5] >= last if along else r[6] <= first)] + across[:1]
    before = runs.stepped(haplotype, max(0, start - FLANK), start, sorted(left, key=lambda r: r[0]))
    after = runs.stepped(haplotype, end, end + FLANK, sorted(right, key=lambda r: r[0]))
    stepped = runs.stepped(haplotype, start, end) / size if size else 0
    same = turned = line = 0
    if size >= LEAST:
        near = runs.beside(haplotype, start, end, enough=HAS) or []
        first, _, reference, _ = runs.bases(haplotype, start, end)
        lost = reference[start - first :][:size]
        question = start, end, tuple(near)
        if near and question not in told:
            place = [bases for _, bases, inside in near if inside]
            shares = [held(lost, set().union(*map(words, way))) for way in (place, [b.translate(COMPLEMENT)[::-1] for b in place])]
            left, right, have = start, end, set()
            for share, at, bases in sorted(((held(lost, words(b)), at, b) for at, b, _ in near), key=lambda x: -x[0]):
                if share < 0.05:
                    break
                left, right, have = min(left, at), max(right, at), have | words(bases)
                if held(lost, have) >= WHOLE:
                    break
            between = runs.bases(haplotype, max(1, left), right) if have else None
            told[question] = *shares, in_line(between[2], between[3], start - between[0], end - between[0]) if between else 0
        same, turned, line = told.get(question, (0, 0, 0))
    verdict = (
        'gone' if size < LEAST
        else 'elsewhere' if stepped > STEPS
        else 'in place' if max(same, turned) >= HAS
        else 'beside' if line >= HAS
        else 'not told' if min(before, after) < FOLLOWED
        else 'gone'
    )
    return verdict, *(round(x, 4) for x in (stepped, same, turned, line)), before, after


def one(job):
    walks, segments, names, seq, rows = job
    wanted = collections.defaultdict(set)
    for start, end, _, haps in rows:
        reach = max(FLANK, 2 * (end - start))
        wanted[max(1, start - reach), end + reach].update(copy_of(names[h] + '#') for h in haps)
    runs, told, out = Runs(walks, seq, wanted, Segments(segments)), {}, []
    for start, end, own, haps in rows:
        for h in haps:
            out.append([seq, start, end, own, h, names[h], *judge(runs, told, copy_of(names[h] + '#'), start, end)])
    return seq, out


def main():
    walks, segments, haplotypes, candidates, path = sys.argv[1:6]
    parts = int(sys.argv[6]) if len(sys.argv) > 6 else 8
    names = [line.strip() for line in open(haplotypes)]
    rows = collections.defaultdict(list)
    for line in open(candidates):
        f = line.rstrip('\n').split('\t')
        rows[f[1]].append((int(f[2]), int(f[4]), int(f[6]), [int(h.split('*')[0]) for h in f[8].split(',')]))
    # a long sequence's rows apart, so that no part waits for one
    jobs = [(walks, segments, names, seq, v[i : i + 200]) for seq, v in rows.items() for i in range(0, len(v), 200)]
    count = collections.Counter()
    with Pool(parts) as pool, open(path + '.part', 'w') as f:
        f.write('#seq\tleavePos\trejoinPos\townBp\thap\tname\tverdict\tstepped\tsame in place\tturned in place\tin line\tbefore\tafter\n')
        for _, out in pool.imap(one, jobs):
            for line in out:
                f.write('\t'.join(map(str, line)) + '\n')
                count[line[6]] += 1
    os.rename(path + '.part', path)
    print('haplotypes of candidate rows by their own bases: ' + ', '.join(f'{n} {k}' for k, n in count.most_common()))


if __name__ == '__main__':
    main()

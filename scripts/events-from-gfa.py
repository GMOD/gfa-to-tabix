#!/usr/bin/env python3
# Events and cover computed from a GFA alone, by docs/events-format.md,
# without a walk file: each line's steps placed on the reference's nodes,
# its departures from step to step, and the tiles its steps fall in. Written
# by a reviewer of ADR 0019; shares no code with the writer or with
# check-events.py. `gen` writes a random GFA of a reference cut into lines
# with holes, and haplotypes that skip, insert, turn, jump back, change
# sequence and break into lines; `cmp` compares an events file's rows with
# those computed from the GFA, exiting 1 on any difference.
# Usage: events-from-gfa.py gen SEED OUT.gfa
#        events-from-gfa.py cmp G.gfa REF TILE EVENTS.events.gz
import gzip, random, sys
from collections import defaultdict

FLOOR = 1000
COARSE = 100_000


def gen(seed, out):
    rnd = random.Random(seed)
    lines = ['H\tVN:Z:1.1']
    nid = 0
    seqs = []
    for contig in ['chrA', 'chrB'][:rnd.choice([1, 2, 2])]:
        n = rnd.randint(8, 40)
        nodes = []
        for _ in range(n):
            nid += 1
            ln = rnd.choice([1, 40, 300, 700, 1000, 1500, 2500, 6000])
            lines.append(f'S\t{nid}\t*\tLN:i:{ln}')
            nodes.append((nid, ln))
        # cut into 1-3 lines with gaps
        cuts = sorted(rnd.sample(range(1, n), rnd.choice([0, 0, 1, 2]))) if n > 3 else []
        at = rnd.choice([0, 0, 0, 3000])
        prev = 0
        for c in cuts + [n]:
            part = nodes[prev:c]
            bp = sum(l for _, l in part)
            lines.append(f'W\tREF\t0\t{contig}\t{at}\t{at + bp}\t' + ''.join(f'>{i}' for i, _ in part))
            at += bp + rnd.choice([0, 500, 2000, 9000])
            prev = c
        seqs.append([i for i, _ in nodes])
    length = {}
    for l in lines:
        f = l.split('\t')
        if f[0] == 'S':
            length[int(f[1])] = int(f[3][5:])
    off = []
    for _ in range(12):
        nid += 1
        ln = rnd.choice([1, 30, 400, 999, 1000, 1001, 2600, 8000, 99999, 100000])
        lines.append(f'S\t{nid}\t*\tLN:i:{ln}')
        length[nid] = ln
        off.append(nid)
    for s in range(rnd.randint(3, 8)):
        sample = f'S{s:02d}'
        for contig in ['c1', 'c2'][:rnd.choice([1, 1, 2])]:
            si = rnd.randrange(len(seqs))
            i = rnd.randrange(len(seqs[si]))
            d = rnd.choice([1, 1, -1])
            cur = []
            done = []  # (start, steps)
            at = rnd.choice([0, 0, 5000])
            if rnd.random() < 0.2:
                cur.append((rnd.choice(off), '>'))
            def emit():
                cur.append((seqs[si][i], '>' if d == 1 else '<'))
            emit()
            for _ in range(rnd.randint(5, 60)):
                r = rnd.random()
                if r < 0.62:
                    i += d
                elif r < 0.70:
                    for _ in range(rnd.randint(1, 3)):
                        cur.append((rnd.choice(off), rnd.choice('><')))
                    i += d
                elif r < 0.76:
                    i += d * rnd.randint(2, 6)
                elif r < 0.81:
                    i -= d * rnd.randint(0, 6)
                elif r < 0.86:
                    d = -d
                    i += rnd.randint(-3, 3)
                elif r < 0.89:
                    si = rnd.randrange(len(seqs))
                    i = rnd.randrange(len(seqs[si]))
                elif r < 0.94:
                    for _ in range(rnd.randint(1, 2)):
                        cur.append((rnd.choice(off), rnd.choice('><')))
                    i += d * rnd.randint(2, 5)
                else:
                    # a line break, with or without a gap, perhaps a line off the reference between
                    done.append((at, cur))
                    at += sum(length[n] for n, _ in cur) + rnd.choice([0, 0, 700, 50000])
                    cur = []
                    if rnd.random() < 0.25:
                        o = [(rnd.choice(off), '>')]
                        done.append((at, o))
                        at += length[o[0][0]] + rnd.choice([0, 1200])
                    i += d * rnd.choice([1, 1, 3])
                if not 0 <= i < len(seqs[si]):
                    break
                emit()
            if rnd.random() < 0.2:
                cur.append((rnd.choice(off), '>'))
            if cur:
                done.append((at, cur))
            for start, steps in done:
                if not steps:
                    continue
                bp = sum(length[n] for n, _ in steps)
                lines.append(f'W\t{sample}\t1\t{contig}\t{start}\t{start + bp}\t' + ''.join(o + str(n) for n, o in steps))
    open(out, 'w').write('\n'.join(lines) + '\n')


def steps_of(walk):
    out, cur, o = [], '', None
    for ch in walk:
        if ch in '><':
            if o:
                out.append((int(cur), o))
            o, cur = ch, ''
        else:
            cur += ch
    out.append((int(cur), o))
    return out


def listed_under(p):
    f = p.split('#')
    return f[0] + '#' + f[1] if len(f) >= 3 else f[0]


def expect(gfa, ref, tile):
    length, wl = {}, []
    for l in open(gfa):
        f = l.rstrip('\n').split('\t')
        if f[0] == 'S':
            length[int(f[1])] = int(f[3][5:])
        elif f[0] == 'W':
            wl.append((f[1], f[2], f[3], int(f[4]), int(f[5]), steps_of(f[6])))
    where = {}  # node -> (seq, start, end)
    seqlines = defaultdict(list)
    for s, h, c, a, b, st in wl:
        if s == ref:
            name = f'{s}#{h}#{c}'
            at = a
            for n, o in st:
                assert o == '>' and n not in where
                where[n] = (name, at, at + length[n])
                at += length[n]
            seqlines[name].append((a, b))
    holes, seqlen = {}, {}
    for name, ls in seqlines.items():
        ls.sort()
        hs, prev = [], 0
        for a, b in ls:
            if a > prev:
                hs.append((prev, a))
            prev = b
        holes[name], seqlen[name] = hs, prev
    contigs = defaultdict(list)
    for s, h, c, a, b, st in wl:
        if s != ref:
            contigs[f'{s}#{h}#{c}'].append((a, b, st))
    # haplotype numbers: the listed-under names of lines with a step on the reference
    names = set()
    for p, ls in contigs.items():
        if any(n in where for _, _, st in ls for n, _ in st):
            names.add(listed_under(p))
    num = {n: i for i, n in enumerate(sorted(names, key=lambda x: x.encode()))}
    events = defaultdict(lambda: defaultdict(lambda: defaultdict(int)))
    tiles = defaultdict(lambda: defaultdict(set))
    ext = defaultdict(dict)
    for n, (name, a, b) in where.items():
        k = a // tile * tile
        lo, hi = ext[name].get(k, (a, b))
        ext[name][k] = (min(lo, a), max(hi, b))
        tiles[name][k]
    for p, ls in contigs.items():
        ls.sort(key=lambda t: t[0])
        hap = num.get(listed_under(p))
        flat = []  # (node, orient, start on contig, end on contig, line number)
        for li, (a, b, st) in enumerate(ls):
            at = a
            for n, o in st:
                flat.append((n, o, at, at + length[n], li))
                at += length[n]
        gaps = [ls[i + 1][0] - ls[i][1] for i in range(len(ls) - 1)]
        for name in seqlines:
            last = None
            for n, o, a, b, li in flat:
                if n not in where or where[n][0] != name:
                    continue
                _, ra, rb = where[n]
                tiles[name][ra // tile * tile].add(hap)
                if last is not None:
                    ln, lo, la, lb, lli = last
                    _, pa, pb = where[ln]
                    lv, ls_ = (pb, '+') if lo == '>' else (pa, '-')
                    rj, rs = (ra, '+') if o == '>' else (rb, '-')
                    own = a - lb
                    miss = sum(gaps[lli:li])
                    def inh(x, y):
                        return sum(max(0, min(y, v) - max(x, u)) for u, v in holes[name])
                    adjacent = own == 0 and ls_ == rs and (
                        (ls_ == '+' and rj >= lv and rj - lv - inh(lv, rj) == 0) or
                        (ls_ == '-' and lv >= rj and lv - rj - inh(rj, lv) == 0))
                    if not adjacent:
                        flip = {'+': '-', '-': '+'}
                        key = min((lv, ls_, rj, rs), (rj, flip[rs], lv, flip[ls_])) + (own, miss)
                        klv, kls, krj, krs = key[:4]
                        size = max(own - miss, krj - klv - inh(klv, krj))
                        if kls != krs or size >= FLOOR:
                            events[name][key][hap] += 1
                last = (n, o, a, b, li)
    out = {}
    for name in sorted(seqlines, key=lambda x: x.encode()):
        rows = []
        cov = []
        for k in sorted(tiles[name]):
            a, b = ext[name][k]
            present = tuple(sorted(tiles[name][k]))
            if cov and cov[-1][2] == present:
                cov[-1][1] = b
            else:
                cov.append([a, b, present])
        for a, b, p in cov:
            rows.append(f'{name}\t{a}\t{b}\tcover\t' + (','.join(map(str, p)) or '.'))
        ev = []
        for key, counts in events[name].items():
            lv, ls_, rj, rs, own, miss = key
            s, e = max(lv - 1, 0), min(rj + 1, seqlen[name])
            haps = ','.join(f'{h}*{k}' if k > 1 else f'{h}' for h, k in sorted(counts.items()))
            ev.append((s, e, f'{name}\t{s}\t{e}\tevent\t{lv}\t{ls_}\t{rj}\t{rs}\t{own}\t{miss}\t{haps}'.encode()))
        ev.sort()
        rows += [t[2].decode() for t in ev]
        out[name] = rows
    return out, holes


def cmp(gfa, ref, tile, events):
    want, holes = expect(gfa, ref, int(tile))

    def inside(name, x, y):
        return sum(max(0, min(y, v) - max(x, u)) for u, v in holes.get(name, []))
    got = defaultdict(list)
    bad = 0
    kind = None
    for l in gzip.open(events, 'rt'):
        l = l.rstrip('\n')
        if l.startswith('#unit'):
            kind = l.split('\t')[4]
            if kind in ('coarse', 'fine'):
                got[l.split('\t')[1]]
        elif not l.startswith('#'):
            f = l.split('\t')
            if f[3] == 'event':
                large = max(int(f[8]) - int(f[9]), int(f[6]) - int(f[4]) - inside(f[0], int(f[4]), int(f[6]))) >= COARSE
                if kind != ('coarse' if large else 'fine'):
                    bad = 1
                    print(f'  in the {kind} unit:', l)
            got[f[0]].append(l)
    # cover rows first, then event rows of both units in one order
    for name, rows in got.items():
        cover = [r for r in rows if r.split('\t')[3] == 'cover']
        ev = [r for r in rows if r.split('\t')[3] == 'event']
        ev.sort(key=lambda r: (int(r.split('\t')[1]), int(r.split('\t')[2]), r.encode()))
        got[name] = cover + ev
    for name in sorted(set(want) | set(got)):
        w, g = want.get(name, []), got.get(name, [])
        if w != g:
            bad = 1
            for r in sorted(set(w) - set(g)):
                print('  only from the GFA:', r)
            for r in sorted(set(g) - set(w)):
                print('  only in the file: ', r)
            if set(w) == set(g):
                print('  order differs in', name)
    return bad


if __name__ == '__main__':
    if sys.argv[1] == 'gen':
        gen(int(sys.argv[2]), sys.argv[3])
    else:
        sys.exit(cmp(*sys.argv[2:6]))

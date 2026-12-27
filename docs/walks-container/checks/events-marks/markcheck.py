"""Holds every events row a wide view of the graph track draws to HPRC's raw vg deconstruct VCF.

Usage: python3 -I markcheck.py VCF EVENTS HAPLOTYPES DRAWN.tsv OUT.tsv [--plant NAME] [--tolerance BP]

DRAWN.tsv holds one events row per line as the drawing used it: view seq leavePos leaveStrand rejoinPos
rejoinStrand ownBp missingBp haps; lines starting '#' are skipped. HAPLOTYPES names each haplotype index, line
i+1 for index i. Haplotype S#k is the k-th allele of sample S's GT, and CHM13#0 the first, as the VCF writes
CHM13 a|. . The VCF's chrom is the part of seq after its last '#'.

A record holds a row when s0 <= leavePos and rejoinPos <= s1, where s0 = POS-1 and s1 = s0 + len(REF):
leavePos and rejoinPos are boundaries between bases as in BED, and vg deconstruct pads REF with the base before
its site, so s0 can be leavePos-1. A haplotype's record is the innermost record holding the row (smallest
REF) whose GT calls it (not '.'). For each drawn row and each haplotype it lists, one verdict:
  no-record  red: no record holds the row
  uncalled   red: records hold the row, none calls the haplotype
  ref        red: its record calls allele 0
  nested     its record calls an ALT and holds another events row of the haplotype: any row of EVENTS,
             coarse or fine, listing the haplotype, with s0 <= its leavePos and its rejoinPos <= s1 (the
             drawn row itself again for each repeat past one, `i*k`). ALT-REF sums several changes there, so
             only the ALT is held
  size       its record calls an ALT, holds no other row, and ALT-REF is within TOLERANCE of ownBp -
             (rejoinPos - leavePos)
  size-off   red: the same, further than TOLERANCE
Changes under 1 kb have no events row, so TOLERANCE (default 1,000 bp, strict) allows for them. A drawn row's
own line in EVENTS is matched on every column but haps; a drawn row not found there is listed.

For a no-record verdict, insideCalls tallies the haplotype's calls ('.', ref, ALT) at the top-level (LV=0)
records whose REF lies wholly inside [leavePos, rejoinPos]: '.' only is a VCF silent on the change, a ref or
ALT call is sequence of the haplotype (on this path or another of it) placed inside what the row skips. It
changes no verdict.

Prints one line per mark (drawn rows with the same seq, ends and strands): view, ends, span, own range, rows,
haplotypes, verdict counts; then each view's counts, the |ALT-REF - row| distribution over size and size-off,
every red haplotype, and timings. Writes one line per row and haplotype to OUT.tsv. Exits 1 if any verdict is
red.

PLANT appends a real events row, which must go red, with view plant:NAME:
  missing     chr9's row with missingBp above 0, an end within 41.0-41.4 Mb and ownBp nearest 36 Mb (the
              36,062,198 bp, all-missing `+ -` row at 41,181,682)
  centromere  the first `+ +` row (missingBp 0 if one exists, else any) spanning the longest stretch chr17's
              cover rows mark '.' between 20 and 30 Mb
  size        the first drawn row with a haplotype judged size, its ownBp raised by 50,000; its line in EVENTS is
              still its own, as an events file stating that size would hold it
Records are read with tabix, one line at a time (the longest near these views is 1.8 GB); a record's ALT and GT
are parsed only where it holds a row or lies inside a span no record holds.
"""

import bisect
import gzip
import re
import subprocess
import sys
import time
from collections import Counter, defaultdict

RED = ('no-record', 'uncalled', 'ref', 'size-off')
VERDICTS = ('size', 'nested', 'no-record', 'uncalled', 'ref', 'size-off')
GT_SPLIT = re.compile(rb'[|/]')
PLANTS = ('missing', 'centromere', 'size')


def parse_haps(s):
    out = {}
    if s == '.':
        return out
    for x in s.split(','):
        i, _, k = x.partition('*')
        out[int(i)] = int(k) if k else 1
    return out


def read_events(path):
    rows, cover = defaultdict(list), defaultdict(list)
    with gzip.open(path, 'rt') as f:
        for line in f:
            if line[0] == '#':
                continue
            x = line.rstrip('\n').split('\t')
            if x[3] == 'cover':
                cover[x[0]].append((int(x[1]), int(x[2]), x[4]))
            elif x[3] == 'event':
                rows[x[0]].append((int(x[4]), x[5], int(x[6]), x[7], int(x[8]), int(x[9]), x[10]))
    for v in rows.values():
        v.sort()
    return rows, cover


class Row:
    def __init__(self, view, seq, lv, ls, rj, rs, own, miss, haps, line):
        self.view, self.seq, self.lv, self.ls, self.rj, self.rs = view, seq, lv, ls, rj, rs
        self.own, self.miss, self.haps_text, self.line = own, miss, haps, line
        self.haps = parse_haps(haps)
        self.chrom = seq.rsplit('#', 1)[-1]
        self.self_key = (lv, ls, rj, rs, own, miss)


def read_drawn(path):
    out = []
    for n, line in enumerate(open(path), 1):
        if line[0] == '#' or not line.strip():
            continue
        x = line.rstrip('\n').split('\t')
        out.append(Row(x[0], x[1], int(x[2]), x[3], int(x[4]), x[5], int(x[6]), int(x[7]), x[8], n))
    return out


class Vcf:
    def __init__(self, path):
        self.path = path
        header = subprocess.run(['tabix', '-H', path], capture_output=True, check=True).stdout
        names = header.rstrip(b'\n').split(b'\n')[-1].decode().split('\t')
        self.col = {s: i - 9 for i, s in enumerate(names) if i >= 9}
        self.held = {}  # (chrom, lv, rj) -> records holding it
        self.inside = {}  # (chrom, lv, rj) -> name -> calls at LV=0 records inside it
        self.lines = 0
        self.bytes = 0
        self.longest = 0

    def fetch(self, chrom, spans):
        """Fills self.held for every (lv, rj) of spans, a dict of (lv, rj) -> haplotype names, reading each
        stretch of overlapping spans once. Where no record holds a span yet, tallies each of its haplotypes'
        calls at the top-level (LV=0) records whose REF lies wholly inside it, in self.inside."""
        todo = sorted(s for s in spans if (chrom,) + s not in self.held)
        clusters = []
        for lv, rj in todo:
            a, b = max(0, lv - 1), rj + 1
            if clusters and a <= clusters[-1][1]:
                clusters[-1][1] = max(clusters[-1][1], b)
                clusters[-1][2].append((lv, rj))
            else:
                clusters.append([a, b, [(lv, rj)]])
        for a, b, group in clusters:
            for s in group:
                self.held[(chrom,) + s] = []
                self.inside[(chrom,) + s] = {n: Counter() for n in spans[s]}
            lvs = [s[0] for s in group]
            proc = subprocess.Popen(['tabix', self.path, f'{chrom}:{a + 1}-{b}'], stdout=subprocess.PIPE)
            for line in proc.stdout:
                self.lines += 1
                self.bytes += len(line)
                self.longest = max(self.longest, len(line))
                t, i = [], -1
                for _ in range(4):
                    i = line.find(b'\t', i + 1)
                    t.append(i)
                s0 = int(line[t[0] + 1:t[1]]) - 1
                s1 = s0 + (t[3] - t[2] - 1)
                j = bisect.bisect_left(lvs, s0)
                hits = []
                while j < len(group) and group[j][0] <= s1:
                    if group[j][1] <= s1:
                        hits.append(group[j])
                    j += 1
                within = [s for s in group[:bisect.bisect_right(lvs, s0)]
                          if s1 <= s[1] and not self.held[(chrom,) + s]]
                if hits or within:
                    record = self.parse(line, t, s0, s1)
                    for s in hits:
                        self.held[(chrom,) + s].append(record)
                    if record['lv'] == 0:
                        for s in within:
                            for name, tally in self.inside[(chrom,) + s].items():
                                a_ = self.allele(record, name)
                                tally['.' if a_ is None else 'ref' if a_ == 0 else 'alt'] += 1
            if proc.wait() != 0:
                sys.exit(f'tabix failed on {chrom}:{a + 1}-{b}')

    @staticmethod
    def parse(line, t, s0, s1):
        i = t[-1]
        for _ in range(5):
            i = line.find(b'\t', i + 1)
            t.append(i)
        alts = []
        if line[t[3] + 1:t[4]] != b'.':
            i = t[3] + 1
            while True:
                j = line.find(b',', i, t[4])
                if j < 0:
                    alts.append(t[4] - i)
                    break
                alts.append(j - i)
                i = j + 1
        info_a, info_b = t[6] + 1, t[7]
        lv = None
        j = line.find(b'LV=', info_a, info_b)
        while j >= 0 and j > info_a and line[j - 1] != ord(';'):
            j = line.find(b'LV=', j + 1, info_b)
        if j >= 0:
            k = line.find(b';', j, info_b)
            lv = int(line[j + 3:k if k >= 0 else info_b])
        conflict = set()
        j = line.find(b'CONFLICT=', info_a, info_b)
        if j >= 0 and (j == info_a or line[j - 1] == ord(';')):
            k = line.find(b';', j, info_b)
            conflict = set(line[j + 9:k if k >= 0 else info_b].decode().split(','))
        gts = [g.split(b':', 1)[0] for g in line[t[8] + 1:].rstrip(b'\r\n').split(b'\t')]
        return {'s0': s0, 's1': s1, 'pos': s0 + 1, 'ref': s1 - s0, 'lv': lv, 'alts': alts, 'gts': gts,
                'conflict': conflict}

    def allele(self, record, name):
        sample, _, k = name.partition('#')
        if sample not in self.col:
            return None
        parts = GT_SPLIT.split(record['gts'][self.col[sample]])
        i = max(int(k or 1) - 1, 0)
        if i >= len(parts) or parts[i] in (b'.', b''):
            return None
        return int(parts[i])


class Events:
    def __init__(self, rows):
        self.rows = rows
        self.lvs = {seq: [r[0] for r in v] for seq, v in rows.items()}
        self.keys = {seq: Counter(r[:6] for r in v) for seq, v in rows.items()}

    def has(self, seq, key):
        return self.keys.get(seq, Counter())[key] > 0

    def taken(self, seq, s0, s1, hap):
        """How many times hap takes an events row lying inside [s0, s1], every row counted."""
        v, lvs = self.rows.get(seq, []), self.lvs.get(seq, [])
        n = 0
        j = bisect.bisect_left(lvs, s0)
        while j < len(v) and v[j][0] <= s1:
            r = v[j]
            if r[2] <= s1:
                n += parse_haps(r[6]).get(hap, 0)
            j += 1
        return n


def judge(row, hap, names, vcf, events, tolerance):
    name = names[hap]
    out = {'name': name, 'k': row.haps[hap], 'pos': '', 'ref': '', 'lv': '', 'allele': '', 'delta': '',
           'want': row.own - (row.rj - row.lv), 'diff': '', 'others': '', 'records': 0, 'conflict': '',
           'inside': ''}
    recs = sorted(vcf.held[(row.chrom, row.lv, row.rj)], key=lambda r: (r['ref'], -(r['lv'] or 0), r['pos']))
    out['records'] = len(recs)
    if not recs:
        c = vcf.inside[(row.chrom, row.lv, row.rj)][name]
        out['inside'] = f'.{c["."]} ref{c["ref"]} alt{c["alt"]}'
        out['verdict'] = 'no-record'
        return out
    for r in recs:
        a = vcf.allele(r, name)
        if a is not None:
            break
    else:
        out['verdict'] = 'uncalled'
        return out
    out.update(pos=r['pos'], ref=r['ref'], lv=r['lv'], allele=a,
               conflict='yes' if name.split('#')[0] in r['conflict'] else '')
    if a == 0:
        out['verdict'] = 'ref'
        return out
    out['delta'] = r['alts'][a - 1] - r['ref']
    found = events.has(row.seq, row.self_key)
    others = events.taken(row.seq, r['s0'], r['s1'], hap) - (1 if found else 0)
    out['others'] = others
    if others > 0:
        out['verdict'] = 'nested'
        return out
    out['diff'] = out['delta'] - out['want']
    out['verdict'] = 'size' if abs(out['diff']) < tolerance else 'size-off'
    return out


def plant_row(name, rows, cover):
    if name == 'missing':
        seq = 'GRCh38#0#chr9'
        near = [r for r in rows[seq] if r[5] > 0 and (41_000_000 <= r[0] <= 41_400_000 or 41_000_000 <= r[2] <= 41_400_000)]
        r = min(near, key=lambda r: (abs(r[4] - 36_000_000), r))
    else:
        seq = 'GRCh38#0#chr17'
        gaps = [(e - s, s, e) for s, e, h in cover[seq] if h == '.' and s < 30_000_000 and e > 20_000_000]
        _, gs, ge = max(gaps)
        crossing = [r for r in rows[seq] if r[1] == '+' and r[3] == '+' and r[0] <= gs and r[2] >= ge]
        clean = [r for r in crossing if r[5] == 0]
        r = (clean or crossing)[0]
    return Row(f'plant:{name}', seq, r[0], r[1], r[2], r[3], r[4], r[5], r[6], 0)


def fmt_mark(view, rows, verdicts):
    r0 = rows[0]
    owns = [r.own for r in rows]
    haps = {h for r in rows for h in r.haps}
    counts = Counter(v['verdict'] for v in verdicts)
    red = sum(counts[v] for v in RED)
    vc = ' '.join(f'{v}={counts[v]}' for v in VERDICTS if counts[v])
    return (f'{"RED  " if red else "ok   "}{view}\t{r0.chrom}:{r0.lv:,}{r0.ls}..{r0.rj:,}{r0.rs}\tspan {r0.rj - r0.lv:,}'
            f'\town {min(owns):,}..{max(owns):,}\trows {len(rows)}\thaps {len(haps)}\t{vc}')


def main():
    args = sys.argv[1:]
    plant, tolerance = None, 1000
    if '--plant' in args:
        i = args.index('--plant')
        plant = args[i + 1]
        del args[i:i + 2]
        if plant not in PLANTS:
            sys.exit(f'--plant is one of {", ".join(PLANTS)}')
    if '--tolerance' in args:
        i = args.index('--tolerance')
        tolerance = int(args[i + 1])
        del args[i:i + 2]
    if len(args) != 5:
        sys.exit(__doc__)
    vcf_path, events_path, hap_path, drawn_path, out_path = args
    clock = time.time()
    names = [line.strip() for line in open(hap_path)]
    rows, cover = read_events(events_path)
    events = Events(rows)
    drawn = read_drawn(drawn_path)
    if plant in ('missing', 'centromere'):
        drawn.append(plant_row(plant, rows, cover))
    t_events = time.time() - clock

    vcf = Vcf(vcf_path)
    clock = time.time()
    by_chrom = defaultdict(lambda: defaultdict(set))
    for r in drawn:
        by_chrom[r.chrom][(r.lv, r.rj)].update(names[h] for h in r.haps)
    for chrom, spans in by_chrom.items():
        vcf.fetch(chrom, spans)
    t_vcf = time.time() - clock

    results = [(r, [judge(r, h, names, vcf, events, tolerance) for h in sorted(r.haps)]) for r in drawn]
    if plant == 'size':
        first = next((r for r, vs in results if any(v['verdict'] == 'size' for v in vs)), None)
        if first is None:
            sys.exit('plant size: no drawn row has a haplotype judged size')
        p = Row('plant:size', first.seq, first.lv, first.ls, first.rj, first.rs, first.own + 50_000, first.miss,
                first.haps_text, 0)
        p.self_key = first.self_key
        results.append((p, [judge(p, h, names, vcf, events, tolerance) for h in sorted(p.haps)]))

    with open(out_path, 'w') as out:
        cols = ['view', 'seq', 'leavePos', 'leaveStrand', 'rejoinPos', 'rejoinStrand', 'ownBp', 'missingBp', 'hap',
                'name', 'k', 'verdict', 'recordPos', 'recordRef', 'LV', 'allele', 'altMinusRef', 'rowDelta', 'diff',
                'otherRows', 'recordsHolding', 'conflict', 'insideCalls', 'inEvents']
        out.write('#' + '\t'.join(cols) + '\n')
        for r, vs in results:
            found = 'yes' if events.has(r.seq, r.self_key) else 'no'
            for h, v in zip(sorted(r.haps), vs):
                out.write('\t'.join(str(x) for x in [
                    r.view, r.seq, r.lv, r.ls, r.rj, r.rs, r.own, r.miss, h, v['name'], v['k'], v['verdict'],
                    v['pos'], v['ref'], v['lv'], v['allele'], v['delta'], v['want'], v['diff'], v['others'],
                    v['records'], v['conflict'], v['inside'], found]) + '\n')

    marks = defaultdict(list)
    for r, vs in results:
        marks[(r.view, r.seq, r.lv, r.ls, r.rj, r.rs)].append((r, vs))
    per_view = defaultdict(Counter)
    marks_per_view = Counter()
    red_marks = 0
    for key in marks:
        group = marks[key]
        verdicts = [v for _, vs in group for v in vs]
        line = fmt_mark(key[0], [r for r, _ in group], verdicts)
        red_marks += line.startswith('RED')
        print(line)
        per_view[key[0]].update(v['verdict'] for v in verdicts)
        marks_per_view[key[0]] += 1
    missing_rows = [r for r, _ in results if not events.has(r.seq, r.self_key)]
    for r in missing_rows:
        print(f'not in EVENTS: {r.view} {r.seq} {r.lv} {r.ls} {r.rj} {r.rs} {r.own} {r.miss} (line {r.line})')

    print()
    total = Counter()
    for view, c in per_view.items():
        total.update(c)
        print(f'{view}: marks {marks_per_view[view]}, ' + ' '.join(f'{v}={c[v]}' for v in VERDICTS if c[v]))
    print('all: ' + ' '.join(f'{v}={total[v]}' for v in VERDICTS))
    diffs = sorted(abs(v['diff']) for _, vs in results for v in vs if v['verdict'] in ('size', 'size-off'))
    bins = [(0, 0), (1, 1), (2, 9), (10, 99), (100, 999), (1000, 9999), (10000, None)]
    hist = ' '.join(f'{a}{"" if b == a else "+" if b is None else "-" + str(b)}:'
                    f'{sum(1 for d in diffs if d >= a and (b is None or d <= b))}' for a, b in bins)
    print(f'|ALT-REF - row| over {len(diffs)} size calls (tolerance < {tolerance}): {hist}; '
          f'max {diffs[-1] if diffs else "-"}')
    for r, vs in results:
        for v in vs:
            if v['verdict'] in RED:
                print(f'red: {r.view} {r.chrom}:{r.lv}{r.ls}..{r.rj}{r.rs} own {r.own} {v["name"]} {v["verdict"]}'
                      f' record {v["pos"]} ref {v["ref"]} LV {v["lv"]} allele {v["allele"]} ALT-REF {v["delta"]}'
                      f' row {v["want"]}' + (f' inside {v["inside"]}' if v['inside'] else ''))
    no_record = [v for _, vs in results for v in vs if v['verdict'] == 'no-record']
    if no_record:
        called = sum(1 for v in no_record if not v['inside'].endswith(' ref0 alt0'))
        print(f'no-record: {len(no_record)} haplotypes; {called} called ref or ALT at a top-level record inside the'
              f' span, {len(no_record) - called} called only "." there')
    if plant:
        pv = Counter(v['verdict'] for r, vs in results if r.view == f'plant:{plant}' for v in vs)
        p = next(r for r, _ in results if r.view == f'plant:{plant}')
        print(f'plant {plant}: {p.chrom}:{p.lv}{p.ls}..{p.rj}{p.rs} own {p.own} missing {p.miss} haps {p.haps_text}: '
              + ' '.join(f'{v}={pv[v]}' for v in VERDICTS if pv[v]))
    red = sum(total[v] for v in RED)
    print(f'rows {len(results)}, marks {len(marks)}, red marks {red_marks}, red verdicts {red}; '
          f'events {t_events:.1f}s, VCF {t_vcf:.1f}s over {vcf.lines:,} lines, {vcf.bytes / 1e6:,.0f} MB, '
          f'longest {vcf.longest / 1e6:,.1f} MB')
    sys.exit(1 if red else 0)


main()

#!/usr/bin/env python3
# Checks an events file against the walk file it is built from, from
# docs/events-format.md and docs/walks-format.md alone: it shares no code
# with gfa-to-tabix's writer (src/events.rs). It recomputes every row from
# the walk file's directory, header, tables, tile, detail and departures
# units, and compares:
# - the header line, `#events walks:Z:`, FNV-1a 64 over every byte of the
#   walk directory;
# - the directory: line 1 the header line with bytes:i: the data file's
#   length, #header, and per walk sequence, in the walk file's order, its
#   table's line and a #length line stating the walk file's length;
# - the data file: BGZF blocks end to end; the header unit, then per
#   sequence its units and its table, which lists them, each starting a
#   block, then the BGZF EOF block, with no gap;
# - per sequence a coarse unit, of its cover rows and its event rows of
#   100 kb or more, then a fine unit of its other event rows where it has
#   any, which its table lists in that order: each unit's #unit line and
#   rows, row by row, and the order of its event rows (start, end, bytes);
# - after those, in a file whose header states floor:i:, a changes and a lines
#   unit per sequence: that the table lists them and where they are. Their
#   rows are check-lines.py's to check.
# A route's leave and rejoin come from the tile's ref rows, a walk row takes
# a route once per choice that names it, and a departure record counts once
# per path, hapStart, leavePos and rejoinPos, whatever bins repeat it, and
# not at all where it has nBp:i:.
# Refuses a walk file whose directory's first line or header unit's #walks
# line does not state format:i:8 and revisited:i:0.
# Prints what disagreed, at most --show of each kind, and exits 1 on any
# disagreement.
#
# Usage: check-events.py WALKS.walks.gz EVENTS.events.gz [--procs N] [--show N]
import gzip
import os
import sys
import zlib
from collections import defaultdict
from multiprocessing import Pool

FLOOR = 1000
COARSE = 100_000
EOF = bytes.fromhex('1f8b08040000000000ff0600424302001b0003000000000000000000')


def fnv(data):
    h = 0xcbf29ce484222325
    for b in data:
        h = ((h ^ b) * 0x100000001b3) & 0xFFFFFFFFFFFFFFFF
    return '%016x' % h


def bgzf_blocks(data):
    """The byte offsets where BGZF blocks start, the end included, and what is
    wrong, if anything: each member must carry the BC extra field, its BSIZE
    must give its length, and it must inflate to its ISIZE and CRC."""
    starts, at = {0}, 0
    while at < len(data):
        head = data[at:at + 18]
        if (len(head) < 18 or head[:4] != b'\x1f\x8b\x08\x04' or head[10:12] != b'\x06\x00'
                or head[12:14] != b'BC' or head[14:16] != b'\x02\x00'):
            return starts, f'the member at byte {at} is not a BGZF block'
        size = int.from_bytes(head[16:18], 'little') + 1
        block = data[at:at + size]
        try:
            body = zlib.decompress(block[18:-8], -15)
        except zlib.error:
            return starts, f'the BGZF block at byte {at} does not inflate'
        if (len(block) != size or len(body) != int.from_bytes(block[-4:], 'little')
                or zlib.crc32(body) != int.from_bytes(block[-8:-4], 'little')):
            return starts, f'the BGZF block at byte {at} has the wrong length or CRC'
        at += size
        starts.add(at)
    return starts, None


def piece(path, offset, length):
    with open(path, 'rb') as f:
        f.seek(offset)
        return f.read(length)


def text(path, offset, length):
    return gzip.decompress(piece(path, offset, length)).decode()


def listed_under(path):
    parts = path.split('#')
    if len(parts) >= 3:
        return parts[0] + '#' + parts[1]
    return parts[0]


def ids(column, previous):
    """Delta tokens chained from previous: (handles, last id)."""
    out = []
    if column != '.':
        for tok in column.split(','):
            t = int(tok)
            previous += t // 2
            out.append(2 * previous + (t - 2 * (t // 2)))
    return out, previous


def other_way(s):
    return {'+': '-', '-': '+'}[s]


def event_key(lv, ls, rj, rs, own, miss):
    a = (lv, ls, rj, rs)
    b = (rj, other_way(rs), lv, other_way(ls))
    return min(a, b) + (own, miss)


def inside_holes(holes, a, b):
    return sum(max(0, min(b, y) - max(a, x)) for x, y in holes)


def size(key, holes):
    lv, ls, rj, rs, own, miss = key
    return max(own - miss, rj - lv - inside_holes(holes, lv, rj))


def keep(key, holes):
    return key[1] != key[3] or size(key, holes) >= FLOOR


W = {}


class Refuse(Exception):
    pass


def setup(walks, haps, holes):
    W['walks'], W['haps'], W['holes'] = walks, haps, holes


def hap_of(path, where):
    h = W['haps'].get(listed_under(path))
    if h is None:
        raise Refuse(f'{where}: path {path} is listed under no #haplotype line')
    return h


def unit_rows(seq, entry):
    _, s, a, b, kind, name, off, ln = entry
    lines = text(W['walks'], int(off), int(ln)).split('\n')
    assert lines[0] == f'#unit\t{seq}\t{a}\t{b}\t{kind}\t{name}', (lines[0], entry)
    assert lines[-1] == ''
    return [l.split('\t') for l in lines[1:-1]]


def one_tile(task):
    seq, tile, details = task
    holes = W['holes'].get(seq, [])
    rows = unit_rows(seq, tile)
    refs = sorted((r for r in rows if r[3] == 'ref'), key=lambda r: int(r[6]))
    where = {}  # node id -> (handle on R, start, end)
    for r in refs:
        at = int(r[6])
        hs, _ = ids(r[9], 0)
        for h, l in zip(hs, r[10].split(',')):
            where.setdefault(h >> 1, (h, at, at + int(l)))
            at += int(l)
    present = set()
    taken = defaultdict(int)  # (key, hap) -> times
    for unit in [rows] + [unit_rows(seq, d) for d in details]:
        length, routes, prev = {}, [], 0
        for r in unit:
            kind = r[3]
            if kind == 'nodes':
                node = 0
                for d, l in zip(r[4].split(','), r[5].split(',')):
                    node += int(d)
                    length[node] = int(l)
            elif kind == 'route':
                entry, prev = ids(r[4], prev)
                inner, prev = ids(r[5], prev)
                exit_, prev = ids(r[6], prev)
                if not entry or not exit_:
                    routes.append(None)
                    continue
                e, x = entry[0], exit_[0]
                he, se, ee = where[e >> 1]
                hx, sx, ex = where[x >> 1]
                lv, ls = (ee, '+') if he == e else (se, '-')
                rj, rs = (sx, '+') if hx == x else (ex, '-')
                key = event_key(lv, ls, rj, rs, sum(length[h >> 1] for h in inner), 0)
                routes.append(key if keep(key, holes) else None)
            elif kind == 'walk':
                h = hap_of(r[4], f'{seq} tile {tile[5]}')
                present.add(h)
                if r[10] == '.':
                    continue
                rid = 0
                for tok in r[10].split(','):
                    rid += int(tok) // 2
                    if routes[rid] is not None:
                        taken[(routes[rid], h)] += 1
            elif kind == 'abridged':
                present.add(hap_of(r[4], f'{seq} tile {tile[5]}'))
    return 'tile', seq, (int(tile[2]), int(tile[3]), tuple(sorted(present))), dict(taken)


def one_bin(task):
    seq, entry = task
    out = []
    for r in unit_rows(seq, entry):
        # one with nBp:i: is over a gap in the assembly, and no event
        if r[3] == 'departure' and not any(tag.startswith('nBp:i:') for tag in r[15:]):
            hap_of(r[4], f'{seq} departures {entry[2]}')
            out.append((r[4], int(r[5]), int(r[6]), int(r[7]), int(r[8]), r[9], int(r[11]), r[12]))
    return 'bin', seq, None, out


def run_task(task):
    return one_tile(task[1:]) if task[0] == 'tile' else one_bin(task[1:])


def haps_column(counts):
    if not counts:
        return '.'
    return ','.join(f'{h}*{k}' if k > 1 else f'{h}' for h, k in sorted(counts.items()))


def expected(walks, procs):
    """The header line and, per sequence in the walk file's order, (length, rows)."""
    raw = open(walks + '.idx', 'rb').read()
    idx = [l.split('\t') for l in raw.decode().split('\n') if l]
    head = next(l for l in idx if l[0] == '#header')
    hlines = text(walks, int(head[1]), int(head[2])).splitlines()
    for place, line in (('directory', idx[0]), ('header', hlines[0].split('\t'))):
        tags = dict(t.split(':', 1) for t in line[1:] if ':' in t)
        if line[0] != '#walks' or tags.get('format') != 'i:8':
            raise Refuse(f'the walk file\'s {place} does not state format:i:8')
        if tags.get('revisited') != 'i:0':
            raise Refuse(f'the walk file\'s {place} does not state revisited:i:0')
    haps = {}
    holes = defaultdict(list)
    for l in hlines:
        f = l.split('\t')
        if f[0] == '#haplotype':
            haps[f[1]] = len(haps)
        elif f[0] == '#hole':
            holes[f[1]].append((int(f[2]), int(f[3])))
    seqs = [l for l in idx if not l[0].startswith('#')]
    tasks, lengths = [], {}
    for seq, off, ln in seqs:
        table = text(walks, int(off), int(ln)).splitlines()
        lengths[seq] = int(table[0].split('\t')[3])
        entries = [e.split('\t') for e in table[1:]]
        details = defaultdict(list)
        for e in entries:
            if e[4] == 'detail':
                details[e[5].split(':')[0]].append(e)
        for e in entries:
            if e[4] == 'tile':
                tasks.append(('tile', seq, e, details[e[5]]))
            elif e[4] == 'departures':
                tasks.append(('bin', seq, e))
    cover = defaultdict(list)
    found = defaultdict(lambda: defaultdict(lambda: defaultdict(int)))
    seen = defaultdict(set)
    with Pool(procs, initializer=setup, initargs=(walks, haps, dict(holes))) as pool:
        for kind, seq, tilecover, got in pool.imap(run_task, tasks, chunksize=8):
            if kind == 'tile':
                a, b, present = tilecover
                c = cover[seq]
                if c and c[-1][2] == present:
                    c[-1][1] = b
                else:
                    c.append([a, b, present])
                for (key, h), k in got.items():
                    found[seq][key][h] += k
            else:
                for path, hs, own, miss, lv, ls, rj, rs in got:
                    if (path, hs, lv, rj) in seen[seq]:
                        continue
                    seen[seq].add((path, hs, lv, rj))
                    key = event_key(lv, ls, rj, rs, own, miss)
                    if keep(key, holes.get(seq, [])):
                        found[seq][key][haps[listed_under(path)]] += 1
    result = []
    for seq, _, _ in seqs:
        n = lengths[seq]
        rows = [f'{seq}\t{a}\t{b}\tcover\t' + (','.join(map(str, p)) or '.') for a, b, p in cover[seq]]
        ev = []
        for key, counts in found[seq].items():
            lv, ls, rj, rs, own, miss = key
            s, e = max(lv - 1, 0), min(rj + 1, n)
            ev.append((s, e, f'{seq}\t{s}\t{e}\tevent\t{lv}\t{ls}\t{rj}\t{rs}\t{own}\t{miss}\t{haps_column(counts)}',
                       size(key, holes.get(seq, [])) >= COARSE))
        ev.sort(key=lambda t: (t[0], t[1], t[2].encode()))
        units = [('coarse', rows + [t[2] for t in ev if t[3]])]
        fine = [t[2] for t in ev if not t[3]]
        if fine:
            units.append(('fine', fine))
        result.append((seq, n, units))
    header = f'#events\twalks:Z:{fnv(raw)}'
    return header, result


def main():
    args = sys.argv[1:]
    procs, show = os.cpu_count() or 4, 10
    if '--procs' in args:
        i = args.index('--procs'); procs = int(args[i + 1]); del args[i:i + 2]
    if '--show' in args:
        i = args.index('--show'); show = int(args[i + 1]); del args[i:i + 2]
    walks, events = args
    try:
        header, want = expected(walks, procs)
    except Refuse as e:
        print(f'check-events: refused: {e}')
        return 1
    bad = defaultdict(list)

    def disagree(kind, message):
        bad[kind].append(message)

    data = open(events, 'rb').read()
    blocks, problem = bgzf_blocks(data)
    if problem:
        disagree('BGZF', problem)
    idx = [l.split('\t') for l in open(events + '.idx').read().split('\n')[:-1]]
    # the tags of a file with lines, whose values are check-lines.py's to check
    lined = any(t.startswith('floor:i:') for t in idx[0])
    if lined:
        header += ''.join('\t' + t for t in idx[0] if t.split(':')[0] in ('floor', 'apart', 'nRuns'))
    if idx[0] != header.split('\t') + [f'bytes:i:{len(data)}']:
        disagree('directory line 1', f'{idx[0]} != {header} bytes:i:{len(data)}')
    if idx[1][0] != '#header' or idx[1][1] != '0':
        disagree('directory', f'line 2 is {idx[1]}')
    at = int(idx[1][2])
    if gzip.decompress(data[:at]).decode() != header + '\n':
        disagree('header', f'header unit is {gzip.decompress(data[:at])!r}, want {header!r}')
    lines = idx[2:]
    if len(lines) != 2 * len(want):
        disagree('directory', f'{len(lines)} sequence and #length lines for {len(want)} sequences')
    for k, (seq, n, units) in enumerate(want):
        if 2 * k + 1 >= len(lines):
            break
        line, length = lines[2 * k], lines[2 * k + 1]
        if line[0] != seq or length != ['#length', seq, str(n)]:
            disagree('directory', f'{line} {length} for {seq} of {n} bp')
            continue
        toff, tlen = int(line[1]), int(line[2])
        table = gzip.decompress(data[toff:toff + tlen]).decode().split('\n')
        entries = [e.split('\t') for e in table[1:-1]]
        units = units + [(k, None) for k in ('changes', 'lines') if lined]
        kinds = [k for k, _ in units]
        if (table[0] != f'#unit\t{seq}\t0\t{n}\ttable\t.' or table[-1] != ''
                or [e[:6] for e in entries] != [['#entry', seq, '0', str(n), k, '.'] for k in kinds]):
            disagree('table', f'{seq}: {table}, want units {kinds}')
            continue
        for name, a in (('table', toff), ('end of table', toff + tlen)):
            if a not in blocks:
                disagree('BGZF', f'{seq}: the {name} at byte {a} does not start a BGZF block')
        for entry, (kind, rows) in zip(entries, units):
            uoff, ulen = int(entry[6]), int(entry[7])
            if uoff not in blocks:
                disagree('BGZF', f'{seq}: the {kind} unit at byte {uoff} does not start a BGZF block')
            if uoff != at:
                disagree('table', f'{seq}: the {kind} unit at {uoff} does not follow byte {at}')
            at = uoff + ulen
            got = gzip.decompress(data[uoff:uoff + ulen]).decode().split('\n')
            if got[0] != f'#unit\t{seq}\t0\t{n}\t{kind}\t.' or got[-1] != '':
                disagree('unit', f'{seq}: #unit line {got[0]!r}')
            got = got[1:-1]
            if rows is None:
                continue
            ev = [r.split('\t') for r in got if r.split('\t')[3:4] == ['event']]
            order = [(int(r[1]), int(r[2]), '\t'.join(r).encode()) for r in ev]
            if order != sorted(order):
                i = next(i for i in range(1, len(order)) if order[i] < order[i - 1])
                disagree('order', f'{seq} {kind}: event row {i} comes before the one above it')
            if got != rows:
                gs, ws = set(got), set(rows)
                for r in sorted(ws - gs, key=lambda r: (r.split('\t')[3], r)):
                    disagree(f'missing {r.split(chr(9))[3]} in {kind}', f'{seq}: {r}')
                for r in sorted(gs - ws, key=lambda r: (r.split('\t')[3], r)):
                    disagree(f'extra {r.split(chr(9))[3]} in {kind}', f'{seq}: {r}')
                if gs == ws:
                    disagree('order', f'{seq} {kind}: the rows are right and their order is not')
        if at != toff:
            disagree('table', f'{seq}: the table at {toff} does not follow byte {at}')
        at = toff + tlen
    if data[at:] != EOF:
        disagree('file', f'bytes from {at} are not the BGZF EOF block alone')
    count = defaultdict(int)
    for _, _, units in want:
        for kind, rows in units:
            for r in rows:
                count[kind, r.split('\t')[3]] += 1
    print(f'{len(want)} sequences, {count["coarse", "cover"]} cover rows, {count["coarse", "event"]} event rows '
          f'in coarse units and {count["fine", "event"]} in fine units expected; {header.split(chr(9))[1]}')
    if not bad:
        print('agreed: every row, the order, the header, the hash, the tables and the directory')
        return 0
    for kind, items in sorted(bad.items()):
        print(f'== {kind}: {len(items)}')
        for m in items[:show]:
            print('  ' + m)
    return 1


if __name__ == '__main__':
    sys.exit(main())

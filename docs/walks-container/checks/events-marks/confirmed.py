"""Writes the events file a graph track draws its walk-event marks from: the full file's rows less every mark
HPRC's raw VCF does not confirm by size, and less every haplotype that has the stretch all the same.

Usage: python3 -I confirmed.py EVENTS EVENTS_IDX VERDICTS OWN GAPS OUT_EVENTS [SHARE] [MIN_BP]

VERDICTS is markcheck.py's per-haplotype output for candidates.py's rows: every row a cut of a coarse tier
can draw at any zoom, with the haplotypes it would count. A mark is the candidate rows of one sequence with
one leavePos and one rejoinPos. A haplotype of a mark is confirmed where the innermost VCF record holding the
row that calls it calls an ALT whose length less REF's, ALT-REF, is the row's ownBp less the reference
between its ends, within 1% of that or 1,000 bp, whichever is larger: in a record that holds other changes
of the haplotype too, as chr1:120.46 Mb's 691,850 bp site does, ALT-REF sums them, and the haplotype is
confirmed only where they sum to under that. A mark is confirmed where SHARE (0.9) of its haplotypes are, each
row's haplotypes counted apart. A haplotype the VCF leaves uncalled, calls REF or holds in no record is not
confirmed. Nor is a mark over reference at least half N, by GAPS (scripts/assembly-gaps/), since that skips a gap
in the reference and no sequence.

The VCF is made from the graph the events are of, so it cannot tell a gap in a haplotype's assembly from a
deletion. EVENTS has to come from a walk file with those gaps marked (nRuns:i:), whose events leave them out.
Nor can it tell what the bases are, which OWN does, ownbases.py's output for the same rows: a haplotype that is
not `gone` there has the stretch, in its place, turned round, beside it or on another contig, and is no part of
the mark. A mark whose haplotypes all have it is not written.

OUT_EVENTS holds, in the events file container (docs/events-format.md), the full file's header line, every
cover row, and the event rows of confirmed marks, each the full file's line less the haplotypes that are no part
of the mark; no other event row, so no cut can draw an unconfirmed mark from it. Rows under MIN_BP (60,000) are never drawn and are not kept.
Writes OUT_EVENTS, OUT_EVENTS.idx, OUT_EVENTS.marks.tsv (each mark, confirmed or not, with its counts) and
prints the manifest line's rule and counts.
"""

import gzip
import struct
import sys
import zlib
from collections import defaultdict

events_path, idx_path, verdicts_path, own_path, gaps_path, out_path = sys.argv[1:7]
share = float(sys.argv[7]) if len(sys.argv) > 7 else 0.9
min_bp = int(sys.argv[8]) if len(sys.argv) > 8 else 60_000

gaps = defaultdict(list)
for line in open(gaps_path):
    if not line.startswith('#'):
        chrom, start, end = line.split('\t')[:3]
        gaps[chrom].append((int(start), int(end)))


def over_gap(mark):
    """Whether at least half the reference a mark skips is N"""
    seq, leave, rejoin = mark
    n = sum(max(0, min(end, rejoin) - max(start, leave)) for start, end in gaps[seq.split('#')[-1]])
    return rejoin > leave and 2 * n >= rejoin - leave

CALLED = {'size', 'nested', 'size-off'}


def within(alt_minus_ref, row_delta):
    return abs(alt_minus_ref - row_delta) <= max(0.01 * abs(row_delta), 1000)


# what each haplotype of a row has of the stretch it skips
own = {}
for line in open(own_path):
    if not line.startswith('#'):
        x = line.split('\t')
        own[x[0], int(x[1]), int(x[2]), int(x[3]), int(x[4])] = x[6]

# each mark's haplotype verdicts
marks = defaultdict(lambda: {'n': 0, 'ok': 0, 'verdicts': defaultdict(int), 'own': defaultdict(int), 'rows': set()})
with open(verdicts_path) as f:
    header = None
    for line in f:
        x = line.rstrip('\n').split('\t')
        if line.startswith('#'):
            header = [h.lstrip('#') for h in x]
            continue
        r = dict(zip(header, x))
        key = (r['seq'], int(r['leavePos']), int(r['rejoinPos']))
        m = marks[key]
        has = own[key[0], key[1], key[2], int(r['ownBp']), int(r['hap'])]
        m['own'][has] += 1
        m['rows'].add(int(r['ownBp']))
        if has != 'gone':
            continue
        m['n'] += 1
        ok = r['verdict'] in CALLED and r['altMinusRef'] != '' and within(int(r['altMinusRef']), int(r['rowDelta']))
        m['ok'] += ok
        m['verdicts'][r['verdict'] if r['verdict'] not in CALLED else ('confirmed' if ok else 'off')] += 1
over_gaps = {key for key in marks if over_gap(key)}
confirmed = {key for key, m in marks.items() if m['n'] > 0 and m['ok'] >= share * m['n']} - over_gaps

with open(f'{out_path}.marks.tsv', 'w') as f:
    f.write('#seq\tleavePos\trejoinPos\townBp\thaplotypeVerdicts\tconfirmedVerdicts\tconfirmed\tverdicts\townBases\n')
    for key in sorted(marks):
        m = marks[key]
        sizes = sorted(m['rows'])
        f.write('\t'.join([key[0], str(key[1]), str(key[2]), f'{sizes[0]}..{sizes[-1]}', str(m['n']), str(m['ok']),
                           'yes' if key in confirmed else 'over a gap' if key in over_gaps else 'has the bases' if not m['n'] else 'no',
                           ' '.join(f'{k}={v}' for k, v in sorted(m['verdicts'].items())) or '.',
                           ' '.join(f'{k.replace(" ", "-")}={v}' for k, v in sorted(m['own'].items()))]) + '\n')

# the full file's sequences in its order, with their lengths, and its rows by unit
order = []
lengths = {}
header_line = None
for line in open(idx_path):
    x = line.rstrip('\n').split('\t')
    if x[0] == '#events':
        header_line = '\t'.join(x[:-1]) if x[-1].startswith('bytes:i:') else '\t'.join(x)
    elif x[0] == '#length':
        lengths[x[1]] = int(x[2])
    elif not x[0].startswith('#') and len(x) == 3:
        order.append(x[0])
cover = defaultdict(list)
kept = defaultdict(lambda: {'coarse': [], 'fine': []})
with gzip.open(events_path, 'rt') as f:
    unit = None
    for line in f:
        if line.startswith('#unit'):
            unit = line.split('\t')[4]
            continue
        if line.startswith('#'):
            continue
        x = line.rstrip('\n').split('\t')
        if x[3] == 'cover':
            cover[x[0]].append(line.rstrip('\n'))
        elif x[3] == 'event' and (x[0], int(x[4]), int(x[6])) in confirmed:
            lv, rj, bp, miss = int(x[4]), int(x[6]), int(x[8]), int(x[9])
            if x[5] == '+' and x[7] == '+' and miss == 0 and max(bp, rj - lv) >= min_bp:
                gone = [h for h in x[10].strip().split(',') if own.get((x[0], lv, rj, bp, int(h.split('*')[0]))) == 'gone']
                if gone:
                    kept[x[0]][unit].append('\t'.join([*x[:10], ','.join(gone)]))


# BGZF: gzip members of at most 64 KiB of text, each with its BC extra field; then the EOF block
def bgzf(text):
    data = text.encode()
    out = bytearray()
    for i in range(0, max(len(data), 1), 65280):
        chunk = data[i:i + 65280]
        c = zlib.compressobj(6, zlib.DEFLATED, -15)
        body = c.compress(chunk) + c.flush()
        out += struct.pack('<4BI2BH2BHH', 0x1f, 0x8b, 8, 4, 0, 0, 0xff, 6, 66, 67, 2, len(body) + 25)
        out += body + struct.pack('<II', zlib.crc32(chunk) & 0xffffffff, len(chunk))
    return bytes(out)


EOF_BLOCK = bytes.fromhex('1f8b08040000000000ff0600424302001b0003000000000000000000')
blob = bytearray()
directory = []
head = bgzf(header_line + '\n')
blob += head
directory.append(f'#header\t0\t{len(head)}')
counts = defaultdict(int)
for seq in order:
    n = lengths[seq]
    entries = []
    units = [('coarse', cover[seq] + kept[seq]['coarse'])]
    if kept[seq]['fine']:
        units.append(('fine', kept[seq]['fine']))
    for kind, lines in units:
        start = len(blob)
        blob += bgzf('\n'.join([f'#unit\t{seq}\t0\t{n}\t{kind}\t.'] + lines) + '\n')
        entries.append(f'#entry\t{seq}\t0\t{n}\t{kind}\t.\t{start}\t{len(blob) - start}')
    counts['rows'] += len(kept[seq]['coarse']) + len(kept[seq]['fine'])
    start = len(blob)
    blob += bgzf('\n'.join([f'#unit\t{seq}\t0\t{n}\ttable\t.'] + entries) + '\n')
    directory.append(f'{seq}\t{start}\t{len(blob) - start}')
    directory.append(f'#length\t{seq}\t{n}')
blob += EOF_BLOCK
open(out_path, 'wb').write(blob)
open(f'{out_path}.idx', 'w').write('\n'.join([f'{header_line}\tbytes:i:{len(blob)}'] + directory) + '\n')
print(f'rule\tthe innermost VCF record holding a row that calls its haplotype calls an ALT with ALT-REF within '
      f'max(1%, 1,000 bp) of ownBp less the span, for {share:.0%} of a mark\'s haplotypes, and under half the span '
      f'is N; a haplotype with 40% or more of the skipped bases in place of them, turned round, in line beside them or on another contig is no part of a mark; marks are + + rows '
      f'with missingBp 0, under half their span uncovered, of {min_bp:,} bp or more, by their haplotypes stepping '
      f'no reference inside')
print(f'counts\t{len(marks)} candidate marks, {len(over_gaps)} over a gap in the reference, {sum(not m["n"] for m in marks.values())} whose haplotypes all have the bases, {len(confirmed)} confirmed, {counts["rows"]} event rows kept')

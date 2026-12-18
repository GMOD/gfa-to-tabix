#!/usr/bin/env bash
# Shows check-events.py fails a broken events file. Builds the walk file of
# tests/data/events.gfa and its events file, which the checker must pass;
# then plants one fault at a time in a copy, repacked so that its units,
# table and directory are right and only the planted fault differs, and
# fails unless the checker fails each by its exit status, without a
# traceback:
#   a dropped event, a shifted breakpoint, a changed haplotype index, a
#   dropped *k, missingBp zeroed, a strand switch under 1 kb removed, a
#   cover row dropped, two cover rows merged, a wrong walks:Z: hash, and
#   two event rows swapped, a unit written as a plain gzip member rather
#   than BGZF blocks, an event of 100 kb or more moved to the fine unit, and
#   one under 100 kb moved to the coarse unit.
# Last, two broken walk files, which the writer and the checker must each
# refuse: one #haplotype line renamed, so that a path is listed under none;
# and a header unit stating revisited:i:1 under a directory that states
# revisited:i:0.
# Exits 1 on any failure, naming it.
# Usage: scripts/broken-events.sh target/release/gfa-to-tabix
set -u
REPO=$(cd "$(dirname "$0")/.." && pwd)
B=$(readlink -f "${1:?the gfa-to-tabix binary}")
CHECK=$REPO/scripts/check-events.py
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
failed=0
if ! "$B" "$REPO/tests/data/events.gfa" --walks --refs GRCh38 --tile 10000 -o "$dir/w" > "$dir/log" 2>&1 ||
   ! "$B" events "$dir/w.GRCh38.walks.gz" -o "$dir/good" > "$dir/log" 2>&1; then
  echo "broken-events: BUILD $(tail -1 "$dir/log")"; exit 1
fi
W=$dir/w.GRCh38.walks.gz
if ! out=$(python3 -I "$CHECK" "$W" "$dir/good.events.gz" --procs 2 2>&1); then
  echo "broken-events: check-events.py fails the file as written:"; echo "$out"; exit 1
fi
cat > "$dir/plant.py" <<'EOF'
# plant.py IN OUT FAULT: IN's events file with FAULT planted, repacked
import gzip, struct, sys, zlib
src, dst, fault = sys.argv[1:]
data = open(src, 'rb').read()
idx = [l.split('\t') for l in open(src + '.idx').read().split('\n')[:-1]]
header = gzip.decompress(data[:int(idx[1][2])]).decode()
seqs = []  # [seq, length, {kind: [#unit line, rows]}]
for line, length in zip(idx[2::2], idx[3::2]):
    o, n = int(line[1]), int(line[2])
    units = {}
    for entry in gzip.decompress(data[o:o + n]).decode().split('\n')[1:-1]:
        e = entry.split('\t')
        unit = gzip.decompress(data[int(e[6]):int(e[6]) + int(e[7])]).decode().split('\n')
        units[e[4]] = [unit[0], [r.split('\t') for r in unit[1:-1]]]
    seqs.append([line[0], int(length[2]), units])
coarse, fine = seqs[0][2]['coarse'][1], seqs[0][2]['fine'][1]
ev = [(rows, r) for rows in (coarse, fine) for r in rows if r[3] == 'event']
cov = [r for r in coarse if r[3] == 'cover']
def first(test):
    return next((rows, r) for rows, r in ev if test(r))
def size(r):
    return max(int(r[8]) - int(r[9]), int(r[6]) - int(r[4]))
def insert(rows, r):
    rows.append(r)
    rows.sort(key=lambda r: (r[3] != 'cover', int(r[1]), int(r[2]), '\t'.join(r).encode()))
if fault == 'dropped-event':
    rows, r = first(lambda r: r[5] == r[7] and int(r[8]) == 0); rows.remove(r)
elif fault == 'shifted-breakpoint':
    _, r = first(lambda r: r[5] == r[7]); r[4] = str(int(r[4]) + 1)
elif fault == 'haplotype-index':
    _, r = first(lambda r: r[10].isdigit()); r[10] = str(int(r[10]) + 1)
elif fault == 'dropped-k':
    _, r = first(lambda r: '*' in r[10]); r[10] = r[10].split('*')[0]
elif fault == 'missing-zeroed':
    _, r = first(lambda r: r[9] != '0'); r[9] = '0'
elif fault == 'small-switch-removed':
    rows, r = first(lambda r: r[5] != r[7] and int(r[6]) - int(r[4]) < 1000); rows.remove(r)
elif fault == 'cover-dropped':
    coarse.remove(cov[-1])
elif fault == 'cover-merged':
    cov[0][2] = cov[1][2]; coarse.remove(cov[1])
elif fault == 'wrong-hash':
    h = header.rstrip('\n').rsplit(':', 1)[1]
    header = header.replace(h, '%016x' % (int(h, 16) ^ 1))
elif fault == 'out-of-order':
    i, j = fine.index(ev[-2][1]), fine.index(ev[-1][1]); fine[i], fine[j] = fine[j], fine[i]
elif fault == 'large-row-in-fine':
    rows, r = first(lambda r: size(r) >= 100000); rows.remove(r); insert(fine, r)
elif fault == 'small-row-in-coarse':
    rows, r = first(lambda r: size(r) < 100000); rows.remove(r); insert(coarse, r)
elif fault not in ('none', 'plain-gzip'):
    sys.exit(f'plant.py: no fault {fault}')
def bgzf(text):
    out = b''
    for k in range(0, len(text), 0xff00):
        chunk = text[k:k + 0xff00]
        c = zlib.compressobj(6, zlib.DEFLATED, -15)
        body = c.compress(chunk) + c.flush()
        out += (b'\x1f\x8b\x08\x04\x00\x00\x00\x00\x00\xff\x06\x00BC\x02\x00'
                + struct.pack('<H', len(body) + 25) + body
                + struct.pack('<II', zlib.crc32(chunk), len(chunk)))
    return out
packed = bgzf(header.encode())
directory = [header.rstrip('\n'), f'#header\t0\t{len(packed)}']
for seq, n, units in seqs:
    table = f'#unit\t{seq}\t0\t{n}\ttable\t.\n'
    for kind, (line, rs) in units.items():
        unit = (line + '\n' + ''.join('\t'.join(r) + '\n' for r in rs)).encode()
        unit = gzip.compress(unit, mtime=0) if fault == 'plain-gzip' else bgzf(unit)
        table += f'#entry\t{seq}\t0\t{n}\t{kind}\t.\t{len(packed)}\t{len(unit)}\n'
        packed += unit
    table = bgzf(table.encode())
    directory += [f'{seq}\t{len(packed)}\t{len(table)}', f'#length\t{seq}\t{n}']
    packed += table
packed += bytes.fromhex('1f8b08040000000000ff0600424302001b0003000000000000000000')
directory[0] += f'\tbytes:i:{len(packed)}'
open(dst, 'wb').write(packed)
open(dst + '.idx', 'w').write('\n'.join(directory) + '\n')
EOF
for fault in dropped-event shifted-breakpoint haplotype-index dropped-k missing-zeroed small-switch-removed \
             cover-dropped cover-merged wrong-hash out-of-order plain-gzip large-row-in-fine small-row-in-coarse; do
  if ! python3 -I "$dir/plant.py" "$dir/good.events.gz" "$dir/$fault.events.gz" "$fault" > "$dir/log" 2>&1; then
    echo "broken-events: $fault: could not plant it: $(tail -1 "$dir/log")"; failed=1; continue
  fi
  if cmp -s "$dir/good.events.gz" "$dir/$fault.events.gz"; then
    echo "broken-events: $fault: the planted file is the same bytes"; failed=1; continue
  fi
  out=$(python3 -I "$CHECK" "$W" "$dir/$fault.events.gz" --procs 2 2>&1)
  if [ $? = 0 ] || grep -q Traceback <<< "$out"; then
    echo "broken-events: check-events.py passes $fault:"; echo "$out"; failed=1
  else
    echo "broken-events: $fault fails: $(grep -m1 '^== ' <<< "$out")"
  fi
done
# the repack with no fault planted must pass, so that each failure above is its fault's
if ! python3 -I "$dir/plant.py" "$dir/good.events.gz" "$dir/none.events.gz" none > "$dir/log" 2>&1 ||
   ! out=$(python3 -I "$CHECK" "$W" "$dir/none.events.gz" --procs 2 2>&1); then
  echo "broken-events: the repack alone fails:"; echo "$out"; failed=1
fi
# a path listed under no #haplotype line
if python3 -I "$REPO/docs/departures/scripts/broken/corrupt.py" "$W" "$dir/unlisted.walks.gz" \
     $'#haplotype\tG#1\n' $'#haplotype\tG#2\n' > "$dir/log" 2>&1; then
  if "$B" events "$dir/unlisted.walks.gz" -o "$dir/unlisted" > "$dir/log" 2>&1; then
    echo "broken-events: the writer takes a path listed under no #haplotype line"; failed=1
  elif ! grep -q 'listed under no #haplotype line' "$dir/log"; then
    echo "broken-events: the writer refuses an unlisted path without saying so: $(tail -1 "$dir/log")"; failed=1
  else
    echo "broken-events: the writer refuses a path listed under no #haplotype line"
  fi
  out=$(python3 -I "$CHECK" "$dir/unlisted.walks.gz" "$dir/good.events.gz" --procs 2 2>&1)
  if [ $? = 0 ] || grep -q Traceback <<< "$out"; then
    echo "broken-events: check-events.py takes a path listed under no #haplotype line:"; echo "$out"; failed=1
  fi
else
  echo "broken-events: corrupt.py: $(tail -1 "$dir/log")"; failed=1
fi
# a header unit that states revisited:i:1 under a directory that states revisited:i:0
if python3 -I "$REPO/docs/departures/scripts/broken/corrupt.py" "$W" "$dir/revisited.walks.gz" \
     --all $'\trevisited:i:0\t' $'\trevisited:i:1\t' --idx $'\trevisited:i:1\t' $'\trevisited:i:0\t' > "$dir/log" 2>&1; then
  if "$B" events "$dir/revisited.walks.gz" -o "$dir/revisited" > "$dir/log" 2>&1 ||
     ! grep -q 'header does not state revisited:i:0' "$dir/log"; then
    echo "broken-events: the writer takes a header that does not state revisited:i:0: $(tail -1 "$dir/log")"; failed=1
  else
    echo "broken-events: the writer refuses a header that does not state revisited:i:0"
  fi
  out=$(python3 -I "$CHECK" "$dir/revisited.walks.gz" "$dir/good.events.gz" --procs 2 2>&1)
  if [ $? = 0 ] || grep -q Traceback <<< "$out"; then
    echo "broken-events: check-events.py takes a header that does not state revisited:i:0:"; echo "$out"; failed=1
  fi
else
  echo "broken-events: corrupt.py: $(tail -1 "$dir/log")"; failed=1
fi
exit $failed

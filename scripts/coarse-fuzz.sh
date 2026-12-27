#!/usr/bin/env bash
# For each seed from FROM to TO, a random GFA from events-from-gfa.py gen, its reference
# made whole, and a random list of runs of N in its haplotypes. Its coarse files, with a
# floor of 1,000 and of 100 bp, have to
#   - pass check-coarse.py, made with an empty list, with that one, and from the walk file
#     that was built with it
#   - have the same rows from the walk files of four tile and abridging settings
#   - have the same rows from the list given to `coarse` as from the walk file built with it
#   - have the events of their walk files, row for row
# With files after TO, those GFAs too, as they are. Prints what differs and exits 1 on any
# difference. CI runs it in scripts/check-walks.sh.
# Usage: scripts/coarse-fuzz.sh target/release/gfa-to-tabix FROM TO [GFA...]
set -u
REPO=$(cd "$(dirname "$0")/.." && pwd)
B=$(readlink -f "${1:?the gfa-to-tabix binary}")
from=${2:?FROM}; to=${3:?TO}; shift 3
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
failed=0; agree=0; refused=0
: > "$dir/none.bed"
cat > "$dir/gapped.py" <<'EOF'
# gapped.py SEED G.gfa OUT.gfa OUT.bed: G.gfa with each reference sequence in one line from
# 0, and runs of N on some steps of its other lines and between them. A node with the
# greatest id is on a line of its own, since a coarse file's ids start past the greatest its
# walk file has, and one built with a list may lack a node that has a run
import random, re, sys
seed, source, out, bed = sys.argv[1:]
rnd = random.Random(int(seed))
rows = [l.split('\t') for l in open(source).read().splitlines()]
bp = {c[1]: int(c[3][5:]) for c in rows if c[0] == 'S'}
steps = lambda c: re.findall(r'\d+', c[6])
reference, others = {}, []
for c in rows:
    if c[0] == 'W' and c[1] == 'REF':
        reference.setdefault(c[3], []).extend(steps(c))
    elif c[0] == 'W':
        others.append(c)
on = {n for held in reference.values() for n in held}
most = max(map(int, bp)) + 1
rows = [c for c in rows if c[0] != 'W'] + [['S', str(most), '*', 'LN:i:5']]
for contig, held in reference.items():
    rows.append(['W', 'REF', '0', contig, '0', str(sum(bp[n] for n in held)), ''.join('>' + n for n in held)])
first = next(iter(on))
rows += others + [['W', 'ZZ', '1', 'z', '0', str(bp[first] + 5), f'>{first}>{most}']]
runs, last = [], {}
for c in others:
    name, at = '#'.join(c[1:4]), int(c[4])
    if last.get(name, at) < at and rnd.random() < 0.5:
        start = rnd.randrange(last[name], at)
        runs.append((name, start, rnd.randint(start + 1, at)))
    last[name] = int(c[5])
    for n in steps(c):
        if on.intersection(steps(c)) and rnd.random() < 0.06:
            start = rnd.randrange(at, at + bp[n])
            runs.append((name, start, rnd.randint(start + 1, at + bp[n] + rnd.choice([0, 0, 200]))))
            runs[-1] = (*runs[-1][:2], min(runs[-1][2], int(c[5])))
        at += bp[n]
open(out, 'w').write('\n'.join('\t'.join(c) for c in rows) + '\n')
open(bed, 'w').write(''.join('\t'.join(map(str, r)) + '\n' for r in runs))
EOF
say() { echo "coarse-fuzz: $*"; failed=1; }
rows() { gunzip -c "$1" | grep -v '^#coarse-walks\|^#entry'; }
# the event rows, and each line's name, start and end
events() { gunzip -c "$1" | awk -F'\t' '$4 == "event"' | sort; }
# <label> <walk file> <coarse file> [--gaps BED]: check-coarse.py and the events
held() {
  local label=$1 w=$2 c=$3 out
  shift 3
  out=$(python3 -I "$REPO/scripts/check-coarse.py" "$w" "$c" "$@" --procs 2 2>&1) || { say "$label:"; echo "$out" | head -20; }
  if [ $# = 0 ] || [ ! -s "$2" ]; then
    if ! python3 -I "$REPO/scripts/coarse-as-walks.py" "$c" "$dir/c.walks.gz" 2> "$dir/log" ||
       ! "$B" events "$w" -o "$dir/a" 2> "$dir/log" || ! "$B" events "$dir/c.walks.gz" -o "$dir/b" 2> "$dir/log"; then
      say "$label: $(tail -1 "$dir/log")"
    elif ! diff <(events "$dir/a.events.gz") <(events "$dir/b.events.gz") > "$dir/diff"; then
      say "$label: events differ"; head -6 "$dir/diff"
    fi
  fi
}
check() { # <label> <gfa> <reference sample> <--below> [BED]
  local label="$1 --refs $3 --below $4" below=$4 bed=${5:-} cfg tile extra w first=
  for cfg in "1000" "7000" "1000000" "7000 --abridge-bytes=1"; do
    read -r tile extra <<< "$cfg"
    rm -f "$dir"/t.*
    "$B" "$2" --walks --refs "$3" --tile "$tile" ${extra:+"$extra"} -o "$dir/t" > "$dir/log" 2>&1 || return
    w=$dir/t.$3.walks.gz
    if ! "$B" coarse "$w" --gaps "$dir/none.bed" --below "$below" -o "$dir/t" > "$dir/log" 2>&1; then
      grep -qE "revisited:i:0|has a hole|has holes|no reference sequence of the file" "$dir/log" ||
        say "$label tile $cfg: $(tail -1 "$dir/log")"
      refused=$((refused + 1)); return
    fi
    held "$label tile $cfg" "$w" "$dir/t.coarse.gz" --gaps "$dir/none.bed"
    rows "$dir/t.coarse.gz" > "$dir/rows"
    if [ -z "$first" ]; then
      first=1; mv "$dir/rows" "$dir/first"
    else
      cmp -s "$dir/rows" "$dir/first" || say "$label tile $cfg: not the rows of tile 1000"
    fi
    agree=$((agree + 1))
  done
  [ -s "$bed" ] || return
  if ! "$B" coarse "$w" --gaps "$bed" --below "$below" -o "$dir/late" > "$dir/log" 2>&1 ||
     ! "$B" "$2" --walks --refs "$3" --tile 7000 --gaps "$bed" -o "$dir/built" > "$dir/log" 2>&1 ||
     ! "$B" coarse "$dir/built.$3.walks.gz" --below "$below" -o "$dir/early" > "$dir/log" 2>&1; then
    say "$label with gaps: $(tail -1 "$dir/log")"; return
  fi
  held "$label --gaps" "$w" "$dir/late.coarse.gz" --gaps "$bed"
  held "$label built with gaps" "$dir/built.$3.walks.gz" "$dir/early.coarse.gz"
  diff <(rows "$dir/late.coarse.gz") <(rows "$dir/early.coarse.gz") > "$dir/diff" ||
    { say "$label: the list makes other rows given to coarse than to --walks"; head -6 "$dir/diff" | cut -c1-300; }
  agree=$((agree + 2))
}
for seed in $(seq "$from" "$to"); do
  python3 -I "$REPO/scripts/events-from-gfa.py" gen "$seed" "$dir/g.gfa"
  python3 -I "$dir/gapped.py" "$seed" "$dir/g.gfa" "$dir/w.gfa" "$dir/n.bed"
  check "seed $seed" "$dir/w.gfa" REF 1000 "$dir/n.bed"
  check "seed $seed" "$dir/w.gfa" REF 100 "$dir/n.bed"
done
for gfa in "$@"; do
  for sample in $(grep '^[WP]' "$gfa" | cut -f2 | sed 's/#.*//' | sort -u | head -3); do
    check "$(basename "$gfa")" "$gfa" "$sample" 100
  done
done
echo "coarse-fuzz: $agree coarse files checked, $refused graphs refused"
exit $failed

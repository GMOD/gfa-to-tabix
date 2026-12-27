#!/usr/bin/env bash
# For each seed from FROM to TO, a random GFA from events-from-gfa.py gen,
# its walk file at tiles 1000, 7000 and 1000000 and at 7000 with every tile
# abridged, the events file of each, check-events.py and check-lines.py on it,
# and the rows against those events-from-gfa.py computes from the GFA alone. The
# four have to have the same rows in their changes and lines units. Then the
# same graph with its reference whole, three more haplotypes whose lines take
# turns on two sequences, four with small changes close together and a random list
# of runs of N, whose walk file is built with that list, and both checks on its
# events file. Prints what
# differs and exits 1 on any difference or failed build.
# Usage: scripts/events-fuzz.sh target/release/gfa-to-tabix FROM TO
set -u
REPO=$(cd "$(dirname "$0")/.." && pwd)
B=$(readlink -f "${1:?the gfa-to-tabix binary}")
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
failed=0; agree=0; lines=0
cat > "$dir/gapped.py" <<'EOF'
# gapped.py SEED G.gfa OUT.gfa OUT.bed: G.gfa with each reference sequence in one line from
# 0, haplotypes ALT0 to ALT2 on them and one more sequence by turns, and runs of N on some
# steps of its other lines and between them, and one sequence more of short nodes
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
rows = [c for c in rows if c[0] != 'W']
most = max(map(int, bp))
off = [n for n in bp if n not in {n for held in reference.values() for n in held}]
def node(length):
    global most
    most += 1
    bp[str(most)] = length
    rows.append(['S', str(most), '*', f'LN:i:{length}'])
    return str(most)
reference['alt'] = [node(rnd.choice([40, 300, 700, 1500, 6000])) for _ in range(10)]
for h in range(3):
    at, on_now = rnd.choice([0, 500]), rnd.choice(list(reference))
    for _ in range(rnd.randint(4, 9)):
        held = reference[on_now]
        first = rnd.randrange(len(held))
        taken = held[first:first + rnd.randint(1, 3)]
        if rnd.random() < 0.3:
            taken = [rnd.choice(off)] + taken
        way = '>' if rnd.random() < 0.8 else '<'
        end = at + sum(bp[n] for n in taken)
        others.append(['W', f'ALT{h}', '1', 'x', str(at), str(end), ''.join(way + n for n in taken)])
        at = end + rnd.choice([0, 0, 100, 700])
        if h and rnd.random() < 0.4:
            n = rnd.choice(off)
            others.append(['W', f'ALT{h}', '1', 'x', str(at), str(at + bp[n]), '>' + n])
            at += bp[n] + rnd.choice([0, 0, 1200])
        if rnd.random() < 0.7:
            on_now = rnd.choice([name for name in reference if name != on_now])
# a sequence of short nodes, and haplotypes with small changes close to each other, near the ends of
# runs and over what another run reads, for each clause of which changes a line keeps
short = reference['short'] = [node(rnd.choice([1, 20, 40, 49, 50, 51, 300, 600, 700])) for _ in range(80)]
own = [node(rnd.choice([1, 40, 300, 600, 999])) for _ in range(12)]
for h in range(4):
    k, back, path = 0, False, ''
    for _ in range(rnd.randint(40, 120)):
        if not 0 <= k < len(short):
            break
        path += '<>'[not back] + short[k]
        way = -1 if back else 1
        r = rnd.random()
        k += way
        if r < 0.15:
            k += way * rnd.choice([1, 1, 2])
        elif r < 0.25:
            path += '>' + rnd.choice(own)
        elif r < 0.28:
            k -= way * rnd.randint(5, 30)
        elif r < 0.31:
            back = not back
        k = max(k, 0)
    end = sum(bp[n] for n in re.findall(r'\d+', path))
    others.append(['W', f'SHORT{h}', '1', 's', '0', str(end), path])
on = {n for held in reference.values() for n in held}
for contig, held in reference.items():
    rows.append(['W', 'REF', '0', contig, '0', str(sum(bp[n] for n in held)), ''.join('>' + n for n in held)])
rows += others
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
# <label> <walk file> <events file>: both checks
held() {
  local out check
  for check in check-events check-lines; do
    out=$(python3 -I "$REPO/scripts/$check.py" "$2" "$3" --procs 2 2>&1) ||
      { echo "events-fuzz: $1: $check:"; echo "$out" | cut -c1-400; failed=1; }
  done
}
# the changes and lines units, row for row
units() { gunzip -c "$1" | awk -F'\t' '/^#unit/ { on = $5 == "changes" || $5 == "lines" } on'; }
for seed in $(seq "${2:?FROM}" "${3:?TO}"); do
  python3 -I "$REPO/scripts/events-from-gfa.py" gen "$seed" "$dir/g.gfa"
  for cfg in "1000" "7000" "1000000" "7000 --abridge-bytes=1"; do
    read -r tile extra <<< "$cfg"
    p=$dir/t
    if ! "$B" "$dir/g.gfa" --walks --refs REF --tile "$tile" ${extra:+"$extra"} -o "$p" > "$dir/log" 2>&1 ||
       ! "$B" events "$p.REF.walks.gz" -o "$p" > "$dir/log" 2>&1; then
      echo "events-fuzz: seed $seed tile $cfg: $(tail -1 "$dir/log")"; failed=1; continue
    fi
    held "seed $seed tile $cfg" "$p.REF.walks.gz" "$p.events.gz"
    units "$p.events.gz" > "$dir/units"
    if [ "$cfg" = 1000 ]; then
      mv "$dir/units" "$dir/first"
    elif cmp -s "$dir/units" "$dir/first"; then
      lines=$((lines + 1))
    else
      echo "events-fuzz: seed $seed tile $cfg: not the lines of tile 1000"; failed=1
    fi
    if out=$(python3 -I "$REPO/scripts/events-from-gfa.py" cmp "$dir/g.gfa" REF "$tile" "$p.events.gz" 2>&1); then
      agree=$((agree + 1))
    else
      echo "events-fuzz: seed $seed tile $cfg: differs from the GFA:"; echo "$out" | head -12; failed=1
    fi
    rm -f "$p".*
  done
  python3 -I "$dir/gapped.py" "$seed" "$dir/g.gfa" "$dir/w.gfa" "$dir/n.bed"
  gaps=(); [ -s "$dir/n.bed" ] && gaps=(--gaps "$dir/n.bed")
  if ! "$B" "$dir/w.gfa" --walks --refs REF --tile 7000 "${gaps[@]}" -o "$dir/n" > "$dir/log" 2>&1 ||
     ! "$B" events "$dir/n.REF.walks.gz" -o "$dir/n" > "$dir/log" 2>&1; then
    echo "events-fuzz: seed $seed with gaps: $(tail -1 "$dir/log")"; failed=1
  else
    held "seed $seed with gaps" "$dir/n.REF.walks.gz" "$dir/n.events.gz"
    lines=$((lines + 1))
  fi
  rm -f "$dir"/n.*
done
echo "events-fuzz: $agree events files agree with their GFA"
echo "events-fuzz: $lines more files' lines checked against another tile size or with gaps"
exit $failed

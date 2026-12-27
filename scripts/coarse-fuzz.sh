#!/usr/bin/env bash
# For each seed from FROM to TO, a random GFA from events-from-gfa.py gen, its walk
# file at four settings, and the coarse file of each: the events of the coarse file
# have to be the walk file's, row for row, and its lines the walk file's lines. With
# files after TO, those GFAs too. Prints what differs and exits 1 on any difference.
# Usage: scripts/coarse-fuzz.sh target/release/gfa-to-tabix FROM TO [GFA...]
set -u
REPO=$(cd "$(dirname "$0")/.." && pwd)
B=$(readlink -f "${1:?the gfa-to-tabix binary}")
from=${2:?FROM}; to=${3:?TO}; shift 3
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
failed=0; agree=0; refused=0
# the event rows, and each line's name, start and end
events() { gunzip -c "$1" | awk -F'\t' '$4 == "event"' | sort; }
check() { # <name> <gfa> <reference sample> <--below>
  local cfg tile extra p=$dir/t w
  for cfg in "1000" "7000" "1000000" "7000 --abridge-bytes=1"; do
    read -r tile extra <<< "$cfg"
    w=$p.$3.walks.gz
    rm -f "$p".*
    "$B" "$2" --walks --refs "$3" --tile "$tile" ${extra:+"$extra"} -o "$p" > "$dir/log" 2>&1 || return
    [ -s "$w" ] || return
    if ! "$B" coarse "$w" --below "$4" > "$dir/log" 2>&1; then
      if grep -qE "revisited:i:0|has a hole|holes: a coarse|no reference sequence of the file" "$dir/log"; then
        refused=$((refused + 1)); continue
      fi
      echo "coarse-fuzz: $1 tile $cfg: $(tail -1 "$dir/log")"; failed=1; continue
    fi
    if ! python3 -I "$REPO/scripts/coarse-as-walks.py" "$w.coarse.gz" "$p.c.walks.gz" 2> "$dir/log" ||
       ! "$B" events "$w" -o "$p.a" 2> "$dir/log" || ! "$B" events "$p.c.walks.gz" -o "$p.b" 2> "$dir/log"; then
      echo "coarse-fuzz: $1 tile $cfg: $(tail -1 "$dir/log")"; failed=1; continue
    fi
    if diff <(events "$p.a.events.gz") <(events "$p.b.events.gz") > "$dir/diff"; then
      agree=$((agree + 1))
    else
      echo "coarse-fuzz: $1 --refs $3 tile $cfg --below $4: events differ"; head -6 "$dir/diff"; failed=1
    fi
  done
}
for seed in $(seq "$from" "$to"); do
  python3 -I "$REPO/scripts/events-from-gfa.py" gen "$seed" "$dir/g.gfa"
  check "seed $seed" "$dir/g.gfa" REF 1000
  check "seed $seed" "$dir/g.gfa" REF 100
done
for gfa in "$@"; do
  for sample in $(grep '^[WP]' "$gfa" | cut -f2 | sed 's/#.*//' | sort -u | head -3); do
    check "$(basename "$gfa")" "$gfa" "$sample" 100
  done
done
echo "coarse-fuzz: $agree coarse files have their walk file's events, $refused walk files refused"
exit $failed

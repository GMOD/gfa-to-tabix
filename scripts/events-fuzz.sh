#!/usr/bin/env bash
# For each seed from FROM to TO, a random GFA from events-from-gfa.py gen,
# its walk file at tiles 1000, 7000 and 1000000 and at 7000 with every tile
# abridged, the events file of each, check-events.py on it, and the rows
# against those events-from-gfa.py computes from the GFA alone. Prints what
# differs and exits 1 on any difference or failed build.
# Usage: scripts/events-fuzz.sh target/release/gfa-to-tabix FROM TO
set -u
REPO=$(cd "$(dirname "$0")/.." && pwd)
B=$(readlink -f "${1:?the gfa-to-tabix binary}")
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
failed=0; agree=0
for seed in $(seq "${2:?FROM}" "${3:?TO}"); do
  python3 -I "$REPO/scripts/events-from-gfa.py" gen "$seed" "$dir/g.gfa"
  for cfg in "1000" "7000" "1000000" "7000 --abridge-bytes=1"; do
    read -r tile extra <<< "$cfg"
    p=$dir/t
    if ! "$B" "$dir/g.gfa" --walks --refs REF --tile "$tile" ${extra:+"$extra"} -o "$p" > "$dir/log" 2>&1 ||
       ! "$B" events "$p.REF.walks.gz" -o "$p" > "$dir/log" 2>&1; then
      echo "events-fuzz: seed $seed tile $cfg: $(tail -1 "$dir/log")"; failed=1; continue
    fi
    if ! out=$(python3 -I "$REPO/scripts/check-events.py" "$p.REF.walks.gz" "$p.events.gz" --procs 2 2>&1); then
      echo "events-fuzz: seed $seed tile $cfg: check-events:"; echo "$out"; failed=1
    fi
    if out=$(python3 -I "$REPO/scripts/events-from-gfa.py" cmp "$dir/g.gfa" REF "$tile" "$p.events.gz" 2>&1); then
      agree=$((agree + 1))
    else
      echo "events-fuzz: seed $seed tile $cfg: differs from the GFA:"; echo "$out" | head -12; failed=1
    fi
    rm -f "$p".*
  done
done
echo "events-fuzz: $agree events files agree with their GFA"
exit $failed

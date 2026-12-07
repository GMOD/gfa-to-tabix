#!/bin/bash
# full.sh <stack dir> <out dir> [windows.jsonl] [parts]: the sweep over every window of windows.jsonl (default the 480
# beside this script), in <parts> runs side by side (default 6), then summarize.mjs over them into <out dir>/summary.json.
# JB2HUBS=<dir> adds the jb2hubs routes; WALKS is the walk file. Exits 1 when any part finds a claim no row of
# expected-red.tsv covers, a string unlisted, or a check against the walk rows wrong; 0 when every part passes.
set -u
stack=$1
out=$2
list=${3:-$(dirname "$0")/windows.jsonl}
parts=${4:-6}
here=$(cd "$(dirname "$0")" && pwd)
export PATH=$HOME/.local/node/bin:$PATH
mkdir -p "$out"
split -n "l/$parts" -d -a 2 "$list" "$out/windows-"
status=0
pids=()
for part in "$out"/windows-??; do
  n=${part##*-}
  WINDOWS=$part bash "$here/run.sh" "$stack" "$n" 100000 "$out/part-$n.jsonl" > "$out/part-$n.log" 2>&1 &
  pids+=($!)
done
for pid in "${pids[@]}"; do wait "$pid" || status=1; done
node "$here/summarize.mjs" "$out"/part-??.jsonl > "$out/summary.json"
for log in "$out"/part-??.log; do echo "$(basename "$log" .log): $(tail -1 "$log" | cut -c1-300)"; done
exit $status

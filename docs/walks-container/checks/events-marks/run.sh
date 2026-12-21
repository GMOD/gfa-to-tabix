#!/bin/bash
# run.sh OUT_DIR [DRAWN.tsv]: runs markcheck.py on the drawn rows (default fixture.tsv), then once with each
# plant, on ada. VCF, EVENTS and HAPS name its inputs. Writes OUT_DIR/results.txt and verdicts.tsv for the drawn
# rows, results-plant-NAME.txt and verdicts-plant-NAME.tsv for each plant, and summary.txt, its own lines. A plant
# passes when its run exits 1, its planted row has a red verdict, and every other row's red verdicts are the
# drawn rows' own. Exits 1 if the drawn rows are red or a plant does not pass.
set -u
out=$1
here=$(cd "$(dirname "$0")" && pwd)
drawn=${2:-$here/fixture.tsv}
export PATH=$HOME/.local/bin:$PATH
VCF=${VCF:-/mnt/sdb/cdiesh/vcfcheck/vcf/hprc-v2.1-mc-grch38.raw.vcf.gz}
EVENTS=${EVENTS:-$HOME/work/events-reader-1218/hosted/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz.events.gz}
HAPS=${HAPS:-$HOME/claude-scratch/events-marks/haplotypes.txt}
mkdir -p "$out"
: > "$out/summary.txt"
say() { echo "$*" | tee -a "$out/summary.txt"; }
red() { # red verdicts in a verdicts file, of the view named ($2) or of every other view (!$2)
  awk -F'\t' -v v="$2" '!/^#/ && $12 ~ /^(no-record|uncalled|ref|size-off)$/ {
    if (substr(v, 1, 1) == "!" ? $1 != substr(v, 2) : $1 == v) n++ } END { print n + 0 }' "$1"
}
failed=0
start=$SECONDS
python3 -I "$here/markcheck.py" "$VCF" "$EVENTS" "$HAPS" "$drawn" "$out/verdicts.tsv" > "$out/results.txt"
status=$?
base=$(red "$out/verdicts.tsv" '!none')
say "drawn: exit $status, $((SECONDS - start)) s: $(tail -1 "$out/results.txt")"
[ $status = 0 ] || failed=1
for plant in missing centromere size; do
  start=$SECONDS
  python3 -I "$here/markcheck.py" "$VCF" "$EVENTS" "$HAPS" "$drawn" "$out/verdicts-plant-$plant.tsv" --plant $plant \
    > "$out/results-plant-$plant.txt"
  status=$?
  planted=$(red "$out/verdicts-plant-$plant.tsv" "plant:$plant")
  others=$(red "$out/verdicts-plant-$plant.tsv" "!plant:$plant")
  line=$(grep "^plant $plant:" "$out/results-plant-$plant.txt")
  if [ $status = 1 ] && [ "$planted" -gt 0 ] && [ "$others" = "$base" ]; then
    say "$plant: red, $((SECONDS - start)) s: $line"
  else
    say "$plant: NOT red on its row alone (exit $status, planted red $planted, others red $others of $base): $line"
    failed=1
  fi
done
exit $failed

#!/bin/bash
# confirm.sh OUT_DIR: the events file a graph track's walk-event marks are drawn from, holding only the marks
# HPRC's raw VCF confirms by size, and the manifest line saying how it was built. On ada:
#   candidates.py  every row a cut of a coarse tier can draw at any zoom, with the haplotypes it would count
#   markcheck.py   each of those haplotypes held to the VCF
#   confirmed.py   the marks confirmed by size, written as an events file with its .idx
# EVENTS, VCF and HAPS name the inputs; OUT_DIR gets <events file name>.confirmed.events.gz and .idx, its
# .marks.tsv, the candidates and verdicts, and manifest.tsv, one line per build.
set -u
out=$1
here=$(cd "$(dirname "$0")" && pwd)
export PATH=$HOME/.local/bin:$PATH
EVENTS=${EVENTS:-$HOME/work/events-reader-1218/hosted/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz.events.gz}
VCF=${VCF:-/mnt/sdb/cdiesh/vcfcheck/vcf/hprc-v2.1-mc-grch38.raw.vcf.gz}
HAPS=${HAPS:-$here/confirmed-20261221/haplotypes.txt}
GAPS=${GAPS:-$here/../../../../scripts/assembly-gaps/hg38.tsv}
mkdir -p "$out"
name=$(basename "$EVENTS" .events.gz).confirmed.events.gz
python3 -I "$here/candidates.py" "$EVENTS" > "$out/candidates.tsv" || exit 1
python3 -I "$here/markcheck.py" "$VCF" "$EVENTS" "$HAPS" "$out/candidates.tsv" "$out/verdicts.tsv" > "$out/markcheck.txt"
[ -s "$out/verdicts.tsv" ] || exit 1
python3 -I "$here/confirmed.py" "$EVENTS" "$EVENTS.idx" "$out/verdicts.tsv" "$GAPS" "$out/$name" > "$out/confirmed.txt" || exit 1
sha() { sha256sum "$1" | cut -c1-64; }
rule=$(awk -F'\t' '$1 == "rule" { print $2 }' "$out/confirmed.txt")
counts=$(awk -F'\t' '$1 == "counts" { print $2 }' "$out/confirmed.txt")
[ -s "$out/manifest.tsv" ] || printf '#file\tsha256\tidx sha256\tinputs\tcommand\trule\tcounts\tbuilt\n' > "$out/manifest.tsv"
printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$name" "$(sha "$out/$name")" "$(sha "$out/$name.idx")" \
  "events $(basename "$EVENTS") $(sha "$EVENTS"); events.idx $(sha "$EVENTS.idx"); vcf $(basename "$VCF") $(sha "$VCF"); haplotypes $(sha "$HAPS"); gaps $(sha "$GAPS"); scripts $(cat "$here/candidates.py" "$here/markcheck.py" "$here/confirmed.py" | sha256sum | cut -c1-64)" \
  "EVENTS=$EVENTS VCF=$VCF HAPS=$HAPS $here/confirm.sh $out" "$rule" "$counts" "$(date -u +%Y-%m-%dT%H:%MZ)" >> "$out/manifest.tsv"
tail -1 "$out/manifest.tsv"

#!/bin/bash
# confirm.sh OUT_DIR: the events file a graph track's walk-event marks are drawn from, holding only the marks
# HPRC's raw VCF confirms by size and only the haplotypes whose own bases bear the mark out, and the manifest line
# saying how it was built. On ada:
#   candidates.py  every row a cut of a coarse tier can draw at any zoom, with the haplotypes it would count
#   markcheck.py   each of those haplotypes held to the VCF
#   ownbases.py    each of them held to its own bases: does it have the stretch it is said to skip
#   confirmed.py   the marks confirmed, written as an events file with its .idx
# EVENTS, WALKS, VCF, HAPS and GRAPH name the inputs. SEGMENTS names a store of the graph's segments
# (segments.py), made from GRAPH where it is missing. OUT_DIR gets <walk file name>.confirmed-by-bases.events.gz
# and .idx, its .marks.tsv, the candidates and verdicts, and manifest.tsv, one line per build.
set -u
out=$1
here=$(cd "$(dirname "$0")" && pwd)
export PATH=$HOME/.local/bin:$PATH
WALKS=${WALKS:-/mnt/sdb/cdiesh/hprcCatGenes/walks-gapmarks-2026-12-25/hprc-v2.1-mc-grch38.gapmarks.GRCh38.walks.gz}
EVENTS=${EVENTS:-$WALKS.events.gz}
GRAPH=${GRAPH:-/mnt/sdb/cdiesh/one-recipe-2026-12-25/hprc/hprc-v2.1-mc-grch38.gfa.gz}
SEGMENTS=${SEGMENTS:-$out/segments}
JOBS=${JOBS:-8}
VCF=${VCF:-/mnt/sdb/cdiesh/vcfcheck/vcf/hprc-v2.1-mc-grch38.raw.vcf.gz}
HAPS=${HAPS:-$here/confirmed-20261221/haplotypes.txt}
GAPS=${GAPS:-$here/../../../../scripts/assembly-gaps/hg38.tsv}
mkdir -p "$out"
name=$(basename "$EVENTS" .events.gz).confirmed-by-bases.events.gz
if [ ! -s "$SEGMENTS.size" ]; then
  bgzip -dc -@ "$JOBS" "$GRAPH" | LC_ALL=C grep -a '^S' | python3 -I "$here/segments.py" "$SEGMENTS" || exit 1
fi
python3 -I "$here/candidates.py" "$EVENTS" > "$out/candidates.tsv" || exit 1
python3 -I "$here/markcheck.py" "$VCF" "$EVENTS" "$HAPS" "$out/candidates.tsv" "$out/verdicts.tsv" > "$out/markcheck.txt"
[ -s "$out/verdicts.tsv" ] || exit 1
python3 -I "$here/ownbases.py" "$WALKS" "$SEGMENTS" "$HAPS" "$out/candidates.tsv" "$out/own.tsv" "$JOBS" > "$out/own.txt" || exit 1
python3 -I "$here/confirmed.py" "$EVENTS" "$EVENTS.idx" "$out/verdicts.tsv" "$out/own.tsv" "$GAPS" "$out/$name" > "$out/confirmed.txt" || exit 1
sha() { sha256sum "$1" | cut -c1-64; }
rule=$(awk -F'\t' '$1 == "rule" { print $2 }' "$out/confirmed.txt")
counts=$(awk -F'\t' '$1 == "counts" { print $2 }' "$out/confirmed.txt")
[ -s "$out/manifest.tsv" ] || printf '#file\tsha256\tidx sha256\tinputs\tcommand\trule\tcounts\tbuilt\n' > "$out/manifest.tsv"
printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$name" "$(sha "$out/$name")" "$(sha "$out/$name.idx")" \
  "events $(basename "$EVENTS") $(sha "$EVENTS"); events.idx $(sha "$EVENTS.idx"); walks $(basename "$WALKS") $(sha "$WALKS"); graph $(basename "$GRAPH") $(cut -c1-64 "$GRAPH.sha256" 2>/dev/null || sha "$GRAPH"); vcf $(basename "$VCF") $(sha "$VCF"); haplotypes $(sha "$HAPS"); gaps $(sha "$GAPS"); scripts $(cat "$here"/{candidates,markcheck,segments,walk_runs,ownbases,confirmed}.py | sha256sum | cut -c1-64)" \
  "EVENTS=$EVENTS WALKS=$WALKS GRAPH=$GRAPH VCF=$VCF HAPS=$HAPS $here/confirm.sh $out" "$rule" "$counts" "$(date -u +%Y-%m-%dT%H:%MZ)" >> "$out/manifest.tsv"
tail -1 "$out/manifest.tsv"

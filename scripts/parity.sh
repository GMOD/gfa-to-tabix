#!/usr/bin/env bash
# parity.sh <jbrowse-components/scripts dir> <gfa-to-tabix binary> <rgfa|paths> <gfa> [reference]
# Builds the JBrowse shell scripts' two BED files, nodes and links, and this
# tool's one index, and fails unless index-rows.py prints the index's rows of
# each kind as the scripts write them, and htslib's tabix returns the same rows
# from both for every sequence. The order of an SM:Z: list's names may differ.
# Requires: gfatools, gawk, python3, sort, bgzip, tabix
set -euo pipefail

here=$(dirname "$0")
scripts=$1
binary=$2
route=$3
gfa=$4
reference=${5:-}

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

case "$route" in
  rgfa) bash "$scripts/build_rgfa_tabix.sh" "$gfa" "$work/old" >/dev/null 2>&1 ;;
  paths) bash "$scripts/build_pggb_tabix.sh" "$gfa" "$work/old" ${reference:+"$reference"} >/dev/null 2>&1 ;;
  *) echo "route is rgfa or paths" >&2; exit 2 ;;
esac
"$binary" "$gfa" --layout contig -o "$work/new" ${reference:+--reference "$reference"} 2>/dev/null

new=$work/new.graph.bed.gz
names() { "$here/index-rows.py" names; }
rows() { "$here/index-rows.py" "$@"; }
status=0
for kind in segs links; do
  old=$work/old.$kind.bed.gz
  if ! cmp -s <(gzip -dc "$old" | names) <(rows $kind "$new"); then
    echo "FAIL $kind rows differ: $gfa $reference"
    diff <(gzip -dc "$old" | names) <(rows $kind "$new") | head -6
    status=1
  fi
  while read -r name; do
    for region in "$name" "$name:1-1000" "$name:5000-20000" "$name:100000-2000000"; do
      if ! cmp -s <(tabix "$old" "$region" | names) <(rows $kind "$new" "$region"); then
        echo "FAIL $kind query $region differs: $gfa $reference"
        status=1
      fi
    done
  done < <(tabix -l "$old")
done
if ! cmp -s <({ tabix -l "$work/old.segs.bed.gz"; tabix -l "$work/old.links.bed.gz"; } | LC_ALL=C sort -u) <(tabix -l "$new" | LC_ALL=C sort); then
  echo "FAIL index sequence names differ: $gfa $reference"
  status=1
fi
[ $status -eq 0 ] && echo "ok   $(basename "$gfa") $reference ($(rows segs "$new" | wc -l) nodes, $(rows links "$new" | wc -l) link rows)"
exit $status

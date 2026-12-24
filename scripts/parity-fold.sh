#!/usr/bin/env bash
# parity-fold.sh <gfa-to-tabix binary> [bandage-core version]
# The coarse tier through bandage-core's `bandage-fold`, the fold the graph
# track runs on each cut it draws, and through `gfa-to-tabix fold`. Fails unless
# the rows match byte for byte at several sizes, in both layouts. A case marked
# `either-end` holds links the two folds may state from opposite ends, `a+ b+`
# or `b- a-`: its rows are compared with every link read from one end.
# Requires: node (npx), gzip, awk
set -uo pipefail

binary=$1
version=${2:-40.0.0}
data=$(dirname "$0")/../tests/data
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
status=0

# The rows of an index; under `either-end`, each link from the end whose
# handles sort first, its two nodes' coordinates and carriers turned with it
rows() {
  if [ "$2" = either-end ]; then
    gzip -dc "$1" | LC_ALL=C awk -F'\t' -v OFS='\t' '
      function turned(handle) {
        return substr(handle, 1, length(handle) - 1) (handle ~ /\+$/ ? "-" : "+")
      }
      function swap(i, j, held) { held = $i; $i = $j; $j = held }
      $4 == "L" {
        source = turned($6)
        target = turned($5)
        if (source "\t" target < $5 "\t" $6) {
          $5 = source
          $6 = target
          for (k = 7; k <= 10; k++) swap(k, k + 4)
          if (NF > 15) swap(15, 16)
        }
      }
      { print }' | LC_ALL=C sort
  else
    gzip -dc "$1"
  fi
}

# One fixture at every size and layout
fixture() {
  local gfa=$1 reference=$2 ends=$3 work=$4 failed=0 below layout case
  for below in 1 5 50 1000 10000; do
    # the fold the two layouts share
    if ! npx -y -p "@jbrowse/bandage-core@$version" bandage-fold "$data/$gfa" --below "$below" \
      ${reference:+--reference "$reference"} > "$work/js.gfa" 2> /dev/null; then
      echo "FAIL bandage-fold $gfa $reference below $below"
      failed=1
      continue
    fi
    for layout in contig anchored; do
      rm -f "$work"/js.graph* "$work"/rs.graph*
      case="$gfa $reference below $below $layout"
      if ! "$binary" - --layout "$layout" -o "$work/js" < "$work/js.gfa" > /dev/null 2>&1; then
        echo "FAIL gfa-to-tabix of bandage-fold $case"
        failed=1
        continue
      fi
      if ! "$binary" fold "$data/$gfa" --below "$below" --layout "$layout" \
        ${reference:+--reference "$reference"} -o "$work/rs" > /dev/null 2>&1; then
        echo "FAIL gfa-to-tabix fold $case"
        failed=1
        continue
      fi
      if ! cmp -s <(rows "$work/js.graph.bed.gz" "$ends") <(rows "$work/rs.graph.bed.gz" "$ends"); then
        echo "FAIL $case"
        diff <(rows "$work/js.graph.bed.gz" "$ends") <(rows "$work/rs.graph.bed.gz" "$ends") | head -4
        failed=1
      fi
    done
  done
  [ $failed -eq 0 ] && echo "ok   $gfa $reference"
  return $failed
}

# npx installs the package once, before the fixtures share it
npx -y -p "@jbrowse/bandage-core@$version" bandage-fold "$data/rgfa.gfa" --below 1 > /dev/null || exit 1

jobs=()
while read -r gfa reference ends; do
  [ "$reference" = - ] && reference=
  dir=$work/${#jobs[@]}
  mkdir "$dir"
  fixture "$gfa" "$reference" "$ends" "$dir" &
  jobs+=($!)
done <<'CASES'
rgfa.gfa - same-end
ecoli_rgfa_slice.gfa - either-end
cactus.gfa GI262359905 either-end
fold.gfa - same-end
fold-chained-deletion.gfa - same-end
fold-chained-insertion.gfa - same-end
fold-small-skip.gfa - same-end
ecoli_pggb_subgraph.gfa K12 same-end
paths.gfa ref same-end
CASES
for job in "${jobs[@]}"; do
  wait "$job" || status=1
done
exit $status

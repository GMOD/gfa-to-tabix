#!/bin/bash
# hubs-plant.sh <dir> <fault>: plants one fault in the jb2hubs website source hubs-stack.sh installed in <dir>
#   nocaption    a graph that folds and says nothing of it: foldCaption returns nothing
#   nocrossing   a change running past the read's edge never takes its haplotype out of the reference row, as at
#                chr7:73.08 Mb read over 50 kb, where 377 whose 28 kb deletion runs past the read were counted
#                as GRCh38's structure
#   crossingnet  a change running past the read's edge judged by its net length, not its sides
set -eu
dir=$1
case $2 in
  nocaption) f=$dir/src/pangenome/pangenomeProse.ts from='belowBp > 0 ? `Differences under' to='false ? `Differences under' ;;
  nocrossing) f=$dir/src/pangenome/pangenomeWalkForms.ts from=': sides.refLength >= floorBp || sides.altLength >= floorBp' to=': sides.refLength < 0' ;;
  crossingnet) f=$dir/src/pangenome/pangenomeWalkForms.ts from=': sides.refLength >= floorBp || sides.altLength >= floorBp' to=': Math.abs(run.delta) >= floorBp' ;;
  *) echo "no fault $2" >&2; exit 2 ;;
esac
test "$(grep -cF "$from" "$f")" = 1
FROM=$from TO=$to perl -0pi -e 's/\Q$ENV{FROM}\E/$ENV{TO}/' "$f"
test "$(grep -cF "$to" "$f")" = 1
echo "planted $2 in $f"

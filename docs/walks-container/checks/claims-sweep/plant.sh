#!/bin/bash
# plant.sh <stack dir> <fault>: installs <stack dir> from stack/package.json with copied files, so a
# fault planted in its graph-fold touches no shared store, and plants one fault in graph-fold's esm and
# dist builds:
#   cut     a piece's own bp past its last reference step drawn as a lead or tail branch at every end,
#           as before graph-fold 1.3.0: a number the read's cut sets
#   length  an insertion node's length clamped to the reference between it and the read's last base,
#           the length hover and labels print (the clamp on a branch's size this replaces is gone
#           with Branch.length, which nothing printed once the event sentences went)
#   range   a cluster's longest allele reported as its shortest, so a node of several lengths heads
#           its hover with one
# The stack is stack/package.json and its lockfile, with the tarballs they name in stack/pack, or in PACK
# (stack/pack/manifest.tsv gives each one's commit and sha256)
# The new-string plant is PLANT=new-string on claims-sweep.mjs, with no stack of its own
set -eu
dir=$1
fault=$2
here=$(cd "$(dirname "$0")" && pwd)
export PATH=$HOME/.local/node/bin:$PATH
mkdir -p "$dir"
cp "$here/stack/package.json" "$dir/package.json"
cp "$here/stack/pnpm-lock.yaml" "$dir/pnpm-lock.yaml"
mkdir -p "$dir/pack" && cp "${PACK:-$here/stack/pack}"/*.tgz "$dir/pack/"
(cd "$dir" && nice -n 10 npx -y pnpm@10 install --frozen-lockfile --package-import-method copy --store-dir "${STORE:?}" >/dev/null)
fold=$(ls -d "$dir"/node_modules/.pnpm/@jbrowse+graph-fold@*/node_modules/@jbrowse/graph-fold)
case $fault in
  cut) from='read: kinds.map(kind => kind !== undefined),' to='read: kinds.map(() => false),' ;;
  length) from='branchNode(name, detour.inserted, detour)' to='branchNode(name, Math.min(detour.inserted, refPos(refNames.length) - refPos(detour.left)), detour)' ;;
  range) from='haplotypes: haplotypesIn(tally.walks),' to='haplotypes: haplotypesIn(tally.walks), maxLength: sizes.reduce((a, b) => Math.min(a, b), Infinity),' ;;
  *) echo "no fault $fault" >&2; exit 2 ;;
esac
for f in "$fold/esm/fold.js" "$fold/dist/fold.js"; do
  test "$(grep -cF "$from" "$f")" = 1
  FROM=$from TO=$to perl -0pi -e 's/\Q$ENV{FROM}\E/$ENV{TO}/' "$f"
  test "$(grep -cF "$to" "$f")" = 1
done
echo "planted $fault in $fold"

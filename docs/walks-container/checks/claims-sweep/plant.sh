#!/bin/bash
# plant.sh <stack dir> <fault>: installs <stack dir> from stack/package.json with copied files, so a
# fault planted in its graph-fold touches no shared store, and plants one fault in graph-fold's esm and
# dist builds:
#   cut    a piece's own bp past its last reference step drawn as a lead or tail branch at every end,
#          as before graph-fold 1.3.0: a number the read's cut sets
#   clamp  a closed site's size clamped to the reference between it and the read's last base
set -eu
dir=$1
fault=$2
here=$(cd "$(dirname "$0")" && pwd)
export PATH=$HOME/.local/node/bin:$PATH
mkdir -p "$dir"
cp "$here/stack/package.json" "$dir/package.json"
cp "$here/stack/pnpm-lock.yaml" "$dir/pnpm-lock.yaml"
(cd "$dir" && nice -n 10 npx -y pnpm@10 install --frozen-lockfile --package-import-method copy --store-dir "${STORE:?}" >/dev/null)
fold=$dir/node_modules/.pnpm/@jbrowse+graph-fold@1.3.0/node_modules/@jbrowse/graph-fold
case $fault in
  cut) from='read: kinds.map(kind => kind !== undefined),' to='read: kinds.map(() => false),' ;;
  clamp) from='length: Math.max(drawnSite.inserted, deletedBp),' to='length: Math.min(Math.max(drawnSite.inserted, deletedBp), refPos(refNames.length) - refPos(drawnSite.left)),' ;;
  *) echo "no fault $fault" >&2; exit 2 ;;
esac
for f in "$fold/esm/fold.js" "$fold/dist/fold.js"; do
  test "$(grep -cF "$from" "$f")" = 1
  FROM=$from TO=$to perl -0pi -e 's/\Q$ENV{FROM}\E/$ENV{TO}/' "$f"
  test "$(grep -cF "$to" "$f")" = 1
done
echo "planted $fault in $fold"

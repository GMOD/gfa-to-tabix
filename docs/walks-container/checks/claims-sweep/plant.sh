#!/bin/bash
# plant.sh <stack dir> <fault>: installs <stack dir> from stack/package.json with copied files, so a
# fault planted in it touches no shared store, and plants one fault:
#   cut     a piece's own bp past its last reference step drawn as a lead or tail branch at every end,
#           as before graph-fold 1.3.0: a number the read's cut sets
#   length  an insertion node's length clamped to the reference between it and the read's last base,
#           the length hover and labels print (the clamp on a branch's size this replaces is gone
#           with Branch.length, which nothing printed once the event sentences went)
#   range   a cluster's longest allele reported as its shortest, so a node of several lengths heads
#           its hover with one
#   sitelength  (bandage-core) each length a collapsed site's haplotypes have counted 1 bp long, so
#           its hover's "L bp: n haplotypes" lines name lengths no walk row has
#   sharecount  (bandage-core) a folded node's share counts one haplotype fewer than walk it, run with
#           SHARES=on
#   hollowbp  (@gmod/gfa-tabix) a hollow node 1 bp longer than its walk's steps there, so its hover
#           says bp the walk does not have
# The stack is stack/package.json and its lockfile, the published packages stack/manifest.tsv names
# The new-string plant is PLANT=new-string on claims-sweep.mjs, and the shares plant SHARES=on with
# UNABRIDGED=none, a folded cut whose hollow walks lose their guard against shares (bandage-core
# graphLabels.ts:281-285), with no stack of their own
set -eu
dir=$1
fault=$2
here=$(cd "$(dirname "$0")" && pwd)
export PATH=$HOME/.local/node/bin:$PATH
mkdir -p "$dir"
cp "$here/stack/package.json" "$dir/package.json"
cp "$here/stack/pnpm-lock.yaml" "$dir/pnpm-lock.yaml"
(cd "$dir" && nice -n 10 npx -y pnpm@10 install --frozen-lockfile --package-import-method copy --store-dir "${STORE:?}" >/dev/null)
pnpm=$dir/node_modules/.pnpm
fold=$(ls -d "$pnpm"/@jbrowse+graph-fold@*/node_modules/@jbrowse/graph-fold)
core=$(ls -d "$pnpm"/@jbrowse+bandage-core@*/node_modules/@jbrowse/bandage-core)
reader=$(ls -d "$pnpm"/@gmod+gfa-tabix@*/node_modules/@gmod/gfa-tabix)
case $fault in
  cut) from='read: kinds.map(kind => kind !== undefined),' to='read: kinds.map(() => false),' files="$fold/esm/fold.js $fold/dist/fold.js" ;;
  length) from='branchNode(name, detour.inserted, detour)' to='branchNode(name, Math.min(detour.inserted, refPos(refNames.length) - refPos(detour.left)), detour)' files="$fold/esm/fold.js $fold/dist/fold.js" ;;
  range) from='haplotypes: haplotypesIn(tally.walks),' to='haplotypes: haplotypesIn(tally.walks), maxLength: sizes.reduce((a, b) => Math.min(a, b), Infinity),' files="$fold/esm/fold.js $fold/dist/fold.js" ;;
  sitelength) from='having.set(length, (having.get(length) ??' to='having.set(length + 1, (having.get(length + 1) ??' files=$(grep -lF "$from" "$core"/dist/chunks/*.js) ;;
  sharecount) from='const text = share(folded ? walkedBy.get(id)?.length ?? 0 : walkers.size);' to='const text = share(folded ? (walkedBy.get(id)?.length ?? 0) - 1 : walkers.size);' files=$(grep -lF "$from" "$core"/dist/chunks/*.js) ;;
  hollowbp) from='lengths[i] = end - start;' to='lengths[i] = end - start + (node.placeholder ? 1 : 0);' files="$reader/esm/walkRows.js" ;;
  *) echo "no fault $fault" >&2; exit 2 ;;
esac
for f in $files; do
  test "$(grep -cF "$from" "$f")" = 1
  FROM=$from TO=$to perl -0pi -e 's/\Q$ENV{FROM}\E/$ENV{TO}/' "$f"
  test "$(grep -cF "$to" "$f")" = 1
done
echo "planted $fault in $files"

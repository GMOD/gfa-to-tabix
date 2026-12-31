#!/bin/bash
# hubs-stack.sh <dir> <jb2hubs ref> [<@gmod/gfa-tabix version> [<fault>]]: jb2hubs' website/src at <ref>, from the
# clone JB2HUBS_REPO (default ~/src/jb2hubs), installed in <dir> with the packages the page reads at the versions
# its lockfile at <ref> has, or the reader at <version>, for JB2HUBS=<dir>. Ref - takes the src and pnpm-lock.yaml
# already in <dir>. <fault> plants one of hubs-plant.sh's faults. READER_TGZ and CORE_TGZ put packed tarballs in place
# of the reader and bandage-core, the reader in every package that depends on it too. React, react-dom, @gmod/trix
# and the esbuild its build uses are there for hubsPage.mjs, which renders the page's components. @jbrowse/graph-fold
# is there since the page folds a graph from the haplotypes' paths itself (pangenomeWalkCut.ts)
set -eu
dir=$1
ref=$2
repo=${JB2HUBS_REPO:-$HOME/src/jb2hubs}
export PATH=$HOME/.local/node/bin:$PATH
mkdir -p "$dir"
lock() { if [ "$ref" = - ]; then cat "$dir/pnpm-lock.yaml"; else git -C "$repo" show "$ref:pnpm-lock.yaml"; fi; }
if [ "$ref" != - ]; then
  git -C "$repo" fetch -q origin
  git -C "$repo" archive "$ref" website/src website/pangenome-lanes/src | tar -x -C "$dir" --strip-components=1
  git -C "$repo" archive "$ref" hubtools/src | tar -x -C "$dir"
fi
locked() {
  lock | awk -v pkg="'$1':" -v plain="$1:" '
    /^  website:/ { inside = 1; next }
    inside && /^  [^ ]/ { inside = 0 }
    inside && ($1 == pkg || $1 == plain) { found = 1; next }
    inside && found && $1 == "version:" { sub(/\(.*/, "", $2); print $2; exit }'
}
reader=${READER_TGZ:+file:$READER_TGZ}
reader=${reader:-${3:-$(locked @gmod/gfa-tabix)}}
core=${CORE_TGZ:+file:$CORE_TGZ}
core=${core:-$(locked @jbrowse/bandage-core)}
fold=$(locked @jbrowse/graph-fold)
filehandle=$(locked generic-filehandle2)
tabix=$(locked @gmod/tabix)
trix=$(locked @gmod/trix)
react=$(locked react)
reactdom=$(locked react-dom)
esbuild=$(lock | grep -oE "^  '?esbuild@[0-9.]+'?:" | head -1 | grep -oE '[0-9.]+[0-9]')
cat > "$dir/package.json" <<EOF
{
  "private": true,
  "type": "module",
  "dependencies": {
    "@gmod/gfa-tabix": "$reader",
    "@gmod/tabix": "$tabix",
    "@gmod/trix": "$trix",
    "@jbrowse/bandage-core": "$core",
    "@jbrowse/graph-fold": "$fold",
    "esbuild": "$esbuild",
    "generic-filehandle2": "$filehandle",
    "react": "$react",
    "react-dom": "$reactdom"
  },
  "pnpm": { "overrides": { "@gmod/gfa-tabix": "$reader" } }
}
EOF
(cd "$dir" && nice -n 10 npx -y pnpm@10 install --package-import-method copy --store-dir "${STORE:?}" >/dev/null)
# The page imports jb2hubs' workspace package hubtools by name (config/jbrowse.ts, hubtools/hubPath), and gate.sh
# imports the page's datasets with plain node, so the copied hubtools/src is installed as that package
if [ -d "$dir/hubtools/src" ]; then
  [ -f "$dir/hubtools/package.json" ] ||
    printf '{"name":"hubtools","type":"module","exports":{".":"./src/index.ts","./*":"./src/*.ts"}}\n' > "$dir/hubtools/package.json"
  ln -sfn "$(cd "$dir" && pwd)/hubtools" "$dir/node_modules/hubtools"
fi
[ -z "${4:-}" ] || bash "$(dirname "$0")/hubs-plant.sh" "$dir" "$4"

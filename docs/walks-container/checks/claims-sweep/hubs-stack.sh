#!/bin/bash
# hubs-stack.sh <dir> <jb2hubs ref> [<@gmod/gfa-tabix version> [<fault>]]: jb2hubs' website/src at <ref>, from the
# clone JB2HUBS_REPO (default ~/src/jb2hubs), installed in <dir> with the packages the page reads at the versions
# its lockfile at <ref> has, or the reader at <version>, for JB2HUBS=<dir>. Ref - takes the src and pnpm-lock.yaml
# already in <dir>. <fault> plants one of hubs-plant.sh's faults
set -eu
dir=$1
ref=$2
repo=${JB2HUBS_REPO:-$HOME/src/jb2hubs}
export PATH=$HOME/.local/node/bin:$PATH
mkdir -p "$dir"
lock() { if [ "$ref" = - ]; then cat "$dir/pnpm-lock.yaml"; else git -C "$repo" show "$ref:pnpm-lock.yaml"; fi; }
if [ "$ref" != - ]; then
  git -C "$repo" fetch -q origin
  git -C "$repo" archive "$ref" website/src | tar -x -C "$dir" --strip-components=1
fi
locked() {
  lock | awk -v pkg="'$1':" -v plain="$1:" '
    /^  website:/ { inside = 1; next }
    inside && /^  [^ ]/ { inside = 0 }
    inside && ($1 == pkg || $1 == plain) { found = 1; next }
    inside && found && $1 == "version:" { sub(/\(.*/, "", $2); print $2; exit }'
}
reader=${3:-$(locked @gmod/gfa-tabix)}
core=$(locked @jbrowse/bandage-core)
filehandle=$(locked generic-filehandle2)
tabix=$(locked @gmod/tabix)
cat > "$dir/package.json" <<EOF
{
  "private": true,
  "type": "module",
  "dependencies": {
    "@gmod/gfa-tabix": "$reader",
    "@gmod/tabix": "$tabix",
    "@jbrowse/bandage-core": "$core",
    "generic-filehandle2": "$filehandle"
  }
}
EOF
(cd "$dir" && nice -n 10 npx -y pnpm@10 install --package-import-method copy --store-dir "${STORE:?}" >/dev/null)
[ -z "${4:-}" ] || bash "$(dirname "$0")/hubs-plant.sh" "$dir" "$4"

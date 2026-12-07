#!/bin/bash
# hubs-stack.sh <dir> <jb2hubs ref> [<@gmod/gfa-tabix version> [nocaption]]: jb2hubs' website/src at <ref>, from the
# clone JB2HUBS_REPO (default ~/src/jb2hubs), installed in <dir> with the packages the page reads at the versions
# its lockfile at <ref> has, or the reader at <version>, for JB2HUBS=<dir>.
# nocaption plants a graph that folds and says nothing of it: foldCaption returns nothing
set -eu
dir=$1
ref=$2
repo=${JB2HUBS_REPO:-$HOME/src/jb2hubs}
export PATH=$HOME/.local/node/bin:$PATH
mkdir -p "$dir"
git -C "$repo" fetch -q origin
git -C "$repo" archive "$ref" website/src | tar -x -C "$dir" --strip-components=1
locked() {
  git -C "$repo" show "$ref:pnpm-lock.yaml" | awk -v pkg="'$1':" -v plain="$1:" '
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
if [ "${4:-}" = nocaption ]; then
  from='belowBp > 0 ? `Differences under'
  to='false ? `Differences under'
  f=$dir/src/pangenome/pangenomeProse.ts
  test "$(grep -cF "$from" "$f")" = 1
  FROM=$from TO=$to perl -0pi -e 's/\Q$ENV{FROM}\E/$ENV{TO}/' "$f"
  echo "planted nocaption in $f"
fi

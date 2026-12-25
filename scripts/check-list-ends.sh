#!/bin/sh
# check-list-ends.sh <list.tsv> <walks.gz path or url>
#
# Installs the walk file reader a graph track runs, as published on npm, into
# $CHECK_LIST_ENDS_MODULES (default a folder under $TMPDIR), and runs
# check-list-ends.mjs there. Exits 1 when an end of a listed change rests on a stray
# match of a few bases, as one end in fly and four in human did. A list it has to fail:
#   git show c904717:scripts/coarse-tier-lists/fly-dm6-mc3.tsv
set -eu
here=$(cd "$(dirname "$0")" && pwd)
modules=${CHECK_LIST_ENDS_MODULES:-${TMPDIR:-/tmp}/gfa-to-tabix-check-list-ends}
packages="@gmod/gfa-tabix@14.5.0"
mkdir -p "$modules"
if [ "$(cat "$modules/.installed" 2>/dev/null)" != "$packages" ]; then
  printf '{ "private": true, "type": "module" }\n' > "$modules/package.json"
  # shellcheck disable=SC2086
  (cd "$modules" && npm install --no-audit --no-fund --save-exact $packages >&2)
  echo "$packages" > "$modules/.installed"
fi
cp "$here/check-list-ends.mjs" "$modules/check-list-ends.mjs"
exec node "$modules/check-list-ends.mjs" "$@"

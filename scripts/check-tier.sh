#!/bin/sh
# check-tier.sh <tier.graph.bed.gz> <source.gfa[.gz]> [--reference NAME] [--sizes a,b,c] [--whole a,b] [--out windows.jsonl]
#
# Installs the reader and core a graph track runs, as published on npm, into
# $CHECK_TIER_MODULES (default a folder under $TMPDIR), and runs
# check-tier.mjs there over the tier. Exits 1 when a window draws an allele
# that meets the reference only outside it, a piece holding no reference
# node inside the cut, or abutting reference nodes without their link.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
modules=${CHECK_TIER_MODULES:-${TMPDIR:-/tmp}/gfa-to-tabix-check-tier}
packages="@gmod/gfa-tabix@14.4.0 @gmod/tabix@3.13.2 @jbrowse/bandage-core@33.2.0"
mkdir -p "$modules"
if [ "$(cat "$modules/.installed" 2>/dev/null)" != "$packages" ]; then
  printf '{ "private": true, "type": "module" }\n' > "$modules/package.json"
  # shellcheck disable=SC2086
  (cd "$modules" && npm install --no-audit --no-fund --save-exact $packages >&2)
  echo "$packages" > "$modules/.installed"
fi
cp "$here/check-tier.mjs" "$modules/check-tier.mjs"
exec node --max-old-space-size=16000 "$modules/check-tier.mjs" "$@"

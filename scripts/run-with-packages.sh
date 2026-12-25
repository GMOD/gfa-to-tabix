#!/bin/sh
# run-with-packages.sh "<package@version ...>" <script.mjs> [argument ...]
#
# Runs a check with the npm packages it reads files with, as published. They are
# installed once for each set of versions, below $CHECK_PACKAGES (default
# ~/.cache/gfa-to-tabix-checks), so checks that start together share an install and
# none reads one half done.
set -eu
packages=$1; script=$2; shift 2
root=${CHECK_PACKAGES:-${XDG_CACHE_HOME:-$HOME/.cache}/gfa-to-tabix-checks}
installed=$root/$(echo "$packages" | tr ' /@' '+__')
if [ ! -d "$installed" ]; then
  mkdir -p "$root"
  new=$(mktemp -d "$root/new.XXXXXX")
  printf '{ "private": true, "type": "module" }\n' > "$new/package.json"
  # shellcheck disable=SC2086
  (cd "$new" && npm install --no-audit --no-fund --save-exact $packages >&2)
  # another run may have finished first, and then its install is used
  [ -d "$installed" ] || mv "$new" "$installed"
  rm -rf "$new"
fi
# node looks for packages from where the script is
copy=$installed/$$.$(basename "$script")
trap 'rm -f "$copy"' EXIT
cp "$script" "$copy"
node "$copy" "$@"

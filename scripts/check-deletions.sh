#!/bin/sh
# check-deletions.sh [option ...]
#
# Runs check-deletions.mjs, whose head says what it holds and how, with the reader and core that
# the graph plugin jbrowse.org serves was built with: the versions its package.json asks for, on
# npm. CORE and READER name others, a version or a tarball's path, to try before a release: a known
# fault that they mend is named, and doesn't fail the check. Needs node 20, npm and curl.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
plugin=jbrowse-plugin-graphgenomeviewer
[ -z "${CORE:-}${READER:-}" ] || set -- --try "$@"
tried=${CORE:-} served=
if [ -z "${CORE:-}" ] || [ -z "${READER:-}" ]; then
  served=$(curl -sSf "https://jbrowse.org/plugins/$plugin/latest/dist/$plugin.esm.js" | grep -oE '"[0-9]+\.[0-9]+\.[0-9]+"' | head -1 | tr -d '"')
  asks=$(curl -sSf "https://registry.npmjs.org/$plugin/$served")
  asked() { printf '%s' "$asks" | grep -oE "\"$1\": *\"[^\"]+\"" | head -1 | sed 's/.*"[~^]*\([0-9][^"]*\)"$/\1/'; }
  CORE=${CORE:-$(asked @jbrowse/bandage-core)} READER=${READER:-$(asked @gmod/gfa-tabix)}
  echo "plugin $served as served, bandage-core $CORE, gfa-tabix $READER"
fi
# The plugin reads the reference's own gaps and hands them to the core from the release after
# 14.6.0. A live page is judged as its plugin draws it, so one that doesn't gets no help here
if [ -n "$tried" ] || [ "$served" != 14.6.0 ]; then set -- --passes-gaps "$@"; fi
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=6000}"
exec "$here/run-with-packages.sh" "@gmod/gfa-tabix@$READER @gmod/tabix@3.13.2 @jbrowse/bandage-core@$CORE" "$here/check-deletions.mjs" "$@"

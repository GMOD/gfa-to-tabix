#!/bin/sh
# check-tier.sh <tier.graph.bed.gz> <source.gfa[.gz]> [--reference NAME] [--sizes a,b,c] [--whole a,b] [--out windows.jsonl]
#
# Runs check-tier.mjs over the tier with the reader and core a graph track runs, as
# published on npm (run-with-packages.sh). Exits 1 when a window draws an allele
# that meets the reference only outside it, a piece holding no reference
# node inside the cut, or abutting reference nodes without their link.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
export NODE_OPTIONS=--max-old-space-size=16000
exec "$here/run-with-packages.sh" "@gmod/gfa-tabix@14.4.2 @gmod/tabix@3.13.2 @jbrowse/bandage-core@40.0.1" \
  "$here/check-tier.mjs" "$@"

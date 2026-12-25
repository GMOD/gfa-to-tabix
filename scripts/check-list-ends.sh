#!/bin/sh
# check-list-ends.sh <list.tsv> <walks.gz path or url>
#
# Runs check-list-ends.mjs with the walk file reader a graph track runs, as published
# on npm (run-with-packages.sh). Exits 1 when an end of a listed change rests on a stray
# match of a few bases, as one end in fly and four in human did. A list it has to fail:
#   git show c904717:scripts/coarse-tier-lists/fly-dm6-mc3.tsv
set -eu
here=$(cd "$(dirname "$0")" && pwd)
exec "$here/run-with-packages.sh" "@gmod/gfa-tabix@14.5.0" "$here/check-list-ends.mjs" "$@"

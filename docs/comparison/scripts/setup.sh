#!/usr/bin/env bash
# From a checkout, with GRAPH_WALKS=<@gmod/gfa-tabix checkout>: copies this commit's source and these scripts, and the reader at its latest release tag, to ada:~/work/gfaidx-compare, then starts prepare.sh, build.sh, windows.sh and times.sh there in turn under nohup, logging to run.log. times.sh waits for a quiet machine, so check on it with `ssh ada 'tail -3 ~/work/gfaidx-compare/run.log; ls ~/work/gfaidx-compare/*.done'`
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
commit=$(git rev-parse --short HEAD)
tag=$(git -C "$GRAPH_WALKS" describe --tags --abbrev=0)
reader="$(git -C "$GRAPH_WALKS" show "$tag:package.json" | sed -n 's/^  "version": "\(.*\)",/\1/p') $(git -C "$GRAPH_WALKS" rev-parse --short "$tag^{commit}")"
git archive --format=tar --prefix=src/ HEAD -- Cargo.toml Cargo.lock src scripts/walks-truth.py \
  docs/walks-container/dialect/p-names.tsv docs/comparison/scripts |
  ssh ada "set -e; mkdir -p ~/work/gfaidx-compare; cd ~/work/gfaidx-compare; rm -rf src; tar x
    echo $commit > gfa-to-tabix.commit; cp src/docs/comparison/scripts/* ."
git -C "$GRAPH_WALKS" archive --format=tar --prefix=graph-walks/ "$tag" -- package.json pnpm-lock.yaml pnpm-workspace.yaml src tsconfig.json |
  ssh ada "set -e; cd ~/work/gfaidx-compare; rm -rf graph-walks; tar x; echo $reader > graph-walks.commit
    nohup bash -c './prepare.sh && ./build.sh && ./windows.sh && ./times.sh' > run.log 2>&1 < /dev/null &"

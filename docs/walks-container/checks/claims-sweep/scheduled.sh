#!/bin/bash
# scheduled.sh: the full claims sweep on what users run, for the claims-sweep-full timer on ada (claims-sweep.timer
# beside this script). From gfa-to-tabix's origin/main in a clone of its own, it installs the latest @gmod/gfa-tabix
# and @jbrowse/bandage-core on npm and jb2hubs' origin/main at its lockfile's versions, runs full.sh over the 480
# windows with every route, and writes ~/work/claims-gate/scheduled/<stamp>/ with status PASS or FAIL beside the
# summary. Exits 1, failing the unit, on a red row no line of expected-red.tsv covers.
set -u
clone=$HOME/work/claims-gate/gfa-to-tabix
[ -d "$clone" ] || git clone -q https://github.com/GMOD/gfa-to-tabix "$clone"
git -C "$clone" fetch -q origin && git -C "$clone" checkout -q --detach origin/main
here=$clone/docs/walks-container/checks/claims-sweep
export PATH=$HOME/.local/node/bin:$PATH
export STORE=$HOME/work/walks8-gates/pnpm-store
export WALKS=$HOME/work/walks8-gates/agents/claims-sweep/data/hprc-v2.1-mc-grch38.gapmarks.GRCh38.walks.gz
out=$HOME/work/claims-gate/scheduled/$(date +%Y%m%d-%H%M)
mkdir -p "$out/stack"
reader=$(npm view @gmod/gfa-tabix version)
core=$(npm view @jbrowse/bandage-core version)
cat > "$out/stack/package.json" <<EOF
{ "private": true, "type": "module", "dependencies": { "@gmod/gfa-tabix": "$reader", "@jbrowse/bandage-core": "$core" } }
EOF
(cd "$out/stack" && npx -y pnpm@10 install --package-import-method copy --store-dir "$STORE" > install.log 2>&1)
fold=$(ls "$out/stack/node_modules/.pnpm" | sed -n 's/^@jbrowse+graph-fold@\([0-9.]*\)$/\1/p' | head -1)
(cd "$out/stack" && npx -y pnpm@10 add "@jbrowse/graph-fold@$fold" --package-import-method copy --store-dir "$STORE" >> install.log 2>&1)
bash "$here/hubs-stack.sh" "$out/hubs" origin/main > "$out/hubs.log" 2>&1
printf 'gfa-tabix\t%s\nbandage-core\t%s\ngraph-fold\t%s\njb2hubs\t%s\ngfa-to-tabix\t%s\n' "$reader" "$core" "$fold" "$(git -C "${JB2HUBS_REPO:-$HOME/src/jb2hubs}" rev-parse --short origin/main)" "$(git -C "$clone" rev-parse --short HEAD)" > "$out/stack.tsv"
JB2HUBS=$out/hubs CAP=8G bash "$here/full.sh" "$out/stack" "$out/run" > "$out/full.log" 2>&1
status=$?
[ $status = 0 ] && echo PASS > "$out/status" || echo FAIL > "$out/status"
cat "$out/status" "$out/full.log"
exit $status

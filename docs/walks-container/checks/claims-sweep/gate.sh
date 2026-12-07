#!/bin/bash
# gate.sh [--core <tgz>] [--reader <tgz>] [--hubs <jb2hubs website dir>]: the claims sweep's fast gate. Installs the
# published stack (stack/package.json) with any packed tarball in place of its package, runs the sweep over the
# windows of gate-windows.jsonl, and then a planted string that must fail it, so a gate that cannot go red fails too.
# Plain: the plugin's two fold routes and panbandage's. --hubs: jb2hubs' rows and graph, read from that checkout.
# WALKS is the walk file (default ada's copy where it exists, else the hosted file). Exits 0 only when the sweep
# passes and every plant fails; with --hubs, the reference rule's two plants (hubs-plant.sh) must fail too. With
# --hubs it is red on jb2hubs 793e0c68, before the four faults results-20261207.tsv names were fixed.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
pinned() { node -p "JSON.stringify(require('$here/stack/package.json').dependencies['$1'])"; }
export PATH=$HOME/.local/node/bin:$PATH
core=$(pinned @jbrowse/bandage-core)
reader=$(pinned @gmod/gfa-tabix)
fold=$(pinned @jbrowse/graph-fold)
hubs=
while [ $# -gt 0 ]; do
  case $1 in
    --core) core="\"file:$(realpath "$2")\""; shift 2 ;;
    --reader) reader="\"file:$(realpath "$2")\""; shift 2 ;;
    --hubs) hubs=$(realpath "$2"); shift 2 ;;
    *) echo "usage: $0 [--core <tgz>] [--reader <tgz>] [--hubs <website dir>]" >&2; exit 2 ;;
  esac
done
local_walks=$HOME/work/walks8-gates/agents/claims-sweep/data/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz
[ -f "$local_walks" ] && export WALKS=${WALKS:-$local_walks}
work=$(mktemp -d "${TMPDIR:-/tmp}/claims-gate.XXXXXX")
cat > "$work/package.json" <<EOF
{
  "private": true,
  "type": "module",
  "dependencies": {
    "@gmod/gfa-tabix": $reader,
    "@jbrowse/bandage-core": $core,
    "@jbrowse/graph-fold": $fold
  },
  "pnpm": { "overrides": { "@gmod/gfa-tabix": $reader } }
}
EOF
(cd "$work" && npx -y pnpm@10 install --package-import-method copy ${STORE:+--store-dir "$STORE"} > install.log 2>&1) || { cat "$work/install.log"; exit 1; }
routes=runs,cut,website
[ -n "$hubs" ] && routes=forms,graph
started=$(date +%s)
status=0
JB2HUBS=$hubs ROUTES=$routes WINDOWS=$here/gate-windows.jsonl node --max-old-space-size=6000 "$here/claims-sweep.mjs" "$work" 1 1000 "$work/gate.jsonl" > "$work/gate.log" 2>&1 || status=$?
tail -1 "$work/gate.log"
if [ "$status" != 0 ]; then
  node "$here/summarize.mjs" "$work/gate.jsonl" | node -e 'const r = JSON.parse(require("fs").readFileSync(0, "utf8")); for (const s of r.surprises) console.log("red:", s.key, s.edge + s.inside, JSON.stringify(r.failures.find(f => f.key === s.key)?.examples?.[0] ?? {}).slice(0, 400))'
fi
head -1 "$here/gate-windows.jsonl" > "$work/plant-window.jsonl"
plant=new-string
[ -n "$hubs" ] && plant=past-edge
planted=0
JB2HUBS=$hubs ROUTES=${routes%%,*} ZOOM=off PLANT=$plant WINDOWS=$work/plant-window.jsonl node "$here/claims-sweep.mjs" "$work" 1 1 "$work/plant.jsonl" > "$work/plant.log" 2>&1 || planted=$?
# the reference rule's plants (hubs-plant.sh), each on a window it must turn red
rule=1
if [ -n "$hubs" ]; then
  for p in nocrossing:GRCh38#0#chr7:73076774-73126774 crossingnet:GRCh38#0#chr2:242008877-242108877; do
    fault=${p%%:*}
    mkdir -p "$work/plant-$fault"
    cp -a "$hubs/src" "$work/plant-$fault/src"
    ln -s "$hubs/node_modules" "$work/plant-$fault/node_modules"
    bash "$here/hubs-plant.sh" "$work/plant-$fault" "$fault" > /dev/null
    w=${p#*:}
    printf '{"kind":"window","i":0,"windowKind":"uniform","id":"%s","wide":"%s","belowBp":50,"lit":[],"record":null}\n' "$w" "${w##*:}" > "$work/plant-$fault.jsonl"
    got=0
    JB2HUBS=$work/plant-$fault ROUTES=forms ZOOM=off WINDOWS=$work/plant-$fault.jsonl node "$here/claims-sweep.mjs" "$work" 1 1 "$work/plant-$fault.out.jsonl" > "$work/plant-$fault.log" 2>&1 || got=$?
    echo "planted $fault exit $got (must be 1)"
    [ "$got" = 1 ] || rule=0
  done
fi
echo "claims gate: sweep exit $status over $(grep -c . "$here/gate-windows.jsonl") windows on $routes in $(( $(date +%s) - started )) s; planted $plant exit $planted (must be 1); files in $work"
[ "$status" = 0 ] && [ "$planted" = 1 ] && [ "$rule" = 1 ]

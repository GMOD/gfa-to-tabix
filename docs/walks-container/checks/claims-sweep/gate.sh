#!/bin/bash
# gate.sh [--core <tgz>] [--reader <tgz>] [--hubs <jb2hubs website dir>]: the claims sweep's fast gate. Installs the
# published stack (stack/package.json) with any packed tarball in place of its package, runs the sweep over the
# windows of gate-windows.jsonl, and then plants faults that must fail it, so a gate that cannot go red fails too.
# Plain: the plugin's two fold routes and panbandage's. --hubs: jb2hubs' rows and graph, read from that checkout
# (src/pangenome beside its node_modules), and every string its page shows or speaks as a template of templates.tsv
# (hubsPage.mjs), each number of it held to the walk file (hubsTruth.mjs). WALKS is the walk file (default ada's
# copy where it exists, else the hosted file). Exits 0 only when the sweep passes and every plant goes red on the
# check it targets (a plant red only elsewhere fails the gate). With --hubs it is red on jb2hubs 793e0c68 and f4d3698
# and passes on truth-fixes-now 446a0be. The plants rowsplit and rarecompared put back the two false claims found on
# f4d3698 (rows split below their written sizes at chr1:146.95 Mb, a 2.88 kb deletion counted under 1 kb at chr5:117.45
# Mb). The sweep prints each truth check's looseness.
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
grep '^number-bearing templates\|^looseness ' "$work/gate.log" || true
tail -1 "$work/gate.log"
reds() { node "$here/summarize.mjs" "$1" | node -e 'const r = JSON.parse(require("fs").readFileSync(0, "utf8")); for (const s of r.surprises) console.log(s.key, s.edge + s.inside, JSON.stringify(r.failures.find(f => f.key === s.key)?.examples?.[0] ?? {}).slice(0, 300)); if (r.unlisted?.length) console.log("unlisted", r.unlisted.length); for (const u of r.unjudged ?? []) console.log("unjudged", u.check, u.template)'; }
[ "$status" = 0 ] || reds "$work/gate.jsonl" | sed 's/^/red: /'
window() { printf '{"kind":"window","i":0,"windowKind":"uniform","id":"%s","wide":"%s","belowBp":50,"lit":[],"record":null}\n' "$1" "${1##*:}"; }
# <name> <fault or env:NAME=VALUE> <route> <zoom on|off> <window id> <red key>...: the plant must exit 1 with a
# red on one of the keys it targets
planted=1
plant() {
  local name=$1 fault=$2 route=$3 zoom=$4 w=$5
  shift 5
  local dir=$hubs env=()
  if [[ $fault == env:* ]]; then
    env=("${fault#env:}")
  elif [ "$fault" != none ]; then
    dir=$work/plant-$name
    mkdir -p "$dir"
    cp -a "$hubs/src" "$dir/src"
    ln -s "$hubs/node_modules" "$dir/node_modules"
    bash "$here/hubs-plant.sh" "$dir" "$fault" > /dev/null
  fi
  window "$w" > "$work/plant-$name.windows.jsonl"
  local got=0
  env "${env[@]}" JB2HUBS="$dir" ROUTES="$route" ZOOM="$zoom" WINDOWS="$work/plant-$name.windows.jsonl" node --max-old-space-size=6000 "$here/claims-sweep.mjs" "$work" 1 1 "$work/plant-$name.jsonl" > "$work/plant-$name.log" 2>&1 || got=$?
  local keys hit=
  keys=$(reds "$work/plant-$name.jsonl" | cut -d' ' -f1)
  for k in "$@"; do grep -qxF "$k" <<< "$keys" && hit=$k; done
  echo "plant $name: exit $got, red on ${hit:-none of $*}$( [ -n "$keys" ] && echo " (reds: $(tr '\n' ' ' <<< "$keys"))")"
  [ "$got" = 1 ] && [ -n "$hit" ] || planted=0
}
plain() {
  local got=0
  head -1 "$here/gate-windows.jsonl" > "$work/plant-window.jsonl"
  ZOOM=off PLANT=new-string ROUTES=runs WINDOWS=$work/plant-window.jsonl node "$here/claims-sweep.mjs" "$work" 1 1 "$work/plant.jsonl" > "$work/plant.log" 2>&1 || got=$?
  local unlisted
  unlisted=$(grep -c '"kind":"unlisted"' "$work/plant.jsonl" || true)
  echo "plant new-string: exit $got, $unlisted templates unlisted"
  [ "$got" = 1 ] && [ "$unlisted" -gt 0 ] || planted=0
}
chr4=GRCh38#0#chr4:100317555-100337555
chr7=GRCh38#0#chr7:73076774-73126774
if [ -n "$hubs" ]; then
  plant past-edge env:PLANT=past-edge forms off "$chr4" 'forms|self|row:past-edge'
  plant nocaption nocaption graph off "$chr4" 'graph|fold|drawing:fold-scope'
  plant nocrossing nocrossing forms off "$chr7" 'forms|self|row:reference-rule'
  plant crossingnet crossingnet forms off GRCh38#0#chr2:242008877-242108877 'forms|self|row:reference-rule'
  plant ref98row ref98row forms off "$chr7" 'forms|self|row:reference-rule'
  plant ref98head ref98head forms off "$chr7" 'forms|self|row:headline-share'
  plant zoomcount zoomcount forms on GRCh38#0#chr5:170804221-170844221 'forms|half|row:carriers' 'forms|half~|row:carriers'
  plant insdel insdel forms off GRCh38#0#chr5:170804221-170844221 'forms|self|row:size'
  plant widen widen forms off GRCh38#0#chr5:170804221-170844221 'forms|self|row:size-ends'
  plant throw throw forms on "$chr4" 'forms|double|read:lost'
  plant insideaspast insideaspast forms off "$chr7" 'forms|self|row:left-out'
  plant partlyaspast partlyaspast forms off GRCh38#0#chr22:50778468-50818468 'forms|self|row:left-out'
  plant partlyname partlyname forms off GRCh38#0#chr2:242008877-242108877 'forms|self|row:left-out-name'
  plant tooltip tooltip forms off "$chr4" unlisted
  # the page's text held to the walk file (hubsTruth.mjs), each plant on a window where its check holds on jb2hubs
  # main
  chr1half=GRCh38#0#chr1:146962494-146987494
  chr7half=GRCh38#0#chr7:73089274-73114274
  chr5vcf=GRCh38#0#chr5:117449723-117499723
  page() { plant "$1" "$2" forms off "$3" "forms|page|page:$4"; }
  page rowcount rowcount "$chr4" row-count
  page rowof rowof "$chr1half" row-of
  page rowshare rowshare "$chr1half" row-share
  page rowmember rowmember "$chr4" row-member
  page rowsizes rowsizes "$chr4" row-sizes
  page rowmore rowmore "$chr1half" row-more
  page rowversions rowversions "$chr4" row-versions
  page othercount othercount "$chr4" other
  page othershare othershare "$chr1half" other-share
  page leftoutcount leftoutcount "$chr7" left-out
  page leftoutshare leftoutshare "$chr7" left-out-share
  page saidpast saidpast "$chr7" left-out-past
  page saidinside saidinside "$chr7" left-out-inside
  page nocallcount nocallcount "$chr1half" no-call
  page nocalltotal nocalltotal "$chr1half" no-call-title
  page notwholecount notwholecount "$chr1half" not-read-whole
  page notwholetitle notwholetitle "$chr1half" not-read-whole-title
  page headshare headshare "$chr1half" headline-share
  page headleftout headleftout "$chr7" headline-left-out
  page readplaced readplaced "$chr7half" reading-placed
  page readall readall "$chr7half" reading-compared
  page readall-under readall "$chr7half" reading-under
  page readapart saidpast "$chr7half" reading-apart
  page readnocall readnocall "$chr7half" reading-no-call
  page readnotwhole readnotwhole "$chr7half" reading-not-whole
  page readnamed readnamed "$chr5vcf" reading-named
  page readkind readkind "$chr5vcf" reading-named
  page readsize readsize "$chr5vcf" reading-named
  page rarereason rarereason "$chr5vcf" reading-apart
  page floor floor "$chr1half" floor
  page ruler ruler "$chr4" ruler
  page saidpartly saidpartly "$chr7" left-out-partly
  page widenedfrom widenedfrom GRCh38#0#chr5:170804221-170844221 region-widened
  chr1=GRCh38#0#chr1:146949994-146999994
  page rowsplit unmerged "$chr1" row-count
  page rowname halved "$chr1" row-name
  plant abridgedcount abridgedcount forms off "$chr1" 'forms|page|page:abridged'
  plant genelength genelength forms off "$chr1" 'forms|page|page:gene-coverage'
  page rarecompared rarecompared "$chr5vcf" reading-under
else
  plain
fi
echo "claims gate: sweep exit $status over $(grep -c . "$here/gate-windows.jsonl") windows on $routes in $(( $(date +%s) - started )) s; every plant red on its own check: $([ "$planted" = 1 ] && echo yes || echo no); files in $work"
[ "$status" = 0 ] && [ "$planted" = 1 ]

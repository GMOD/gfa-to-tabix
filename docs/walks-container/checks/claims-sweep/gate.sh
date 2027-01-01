#!/bin/bash
# gate.sh [--core <tgz>] [--reader <tgz>] [--fold <tgz>] [--hubs <jb2hubs website dir>] [--only <regex>]: the claims sweep's fast gate. Installs the
# published stack (stack/package.json) with any packed tarball in place of its package, runs the sweep over the
# windows of gate-windows.jsonl, and then plants faults that must fail it, so a gate that cannot go red fails too.
# Plain: the plugin's two fold routes and panbandage's, the sizes that panbandage's figures write with a word
# (sizes.mjs), and what their hovers say of a skip and of added sequence at the windows of every species (labels.mjs), read from WALKS_DIR (default WALKS' own folder) or where they are hosted. --hubs: jb2hubs' rows and graph, read from that checkout
# (src/pangenome beside its node_modules), and every string its page shows or speaks as a template of templates.tsv
# (hubsPage.mjs), each number of it held to the walk file (hubsTruth.mjs). WALKS is the walk file (default ada's
# copy where it exists, else the hosted file); with --hubs each other walk dataset's page (HUBS_DATASET=<id>, one
# per gate-windows-<id>.jsonl) is swept too, over those windows and the walk file its page reads, and a windows file
# whose dataset the page has no walk file for fails the gate. jb2hubs' claimsGate.sh refuses a deploy whose page reads walks
# for a dataset with no windows here. Exits 0 only when the sweep passes and every plant goes red on the
# check it targets (a plant red only elsewhere fails the gate). With --hubs it is red on jb2hubs main 0235109, on
# row-place at CYP2D6 (4 haplotypes inserting 14 kb at 42,134,095 drawn in the row of 38 inserting it 8 kb left),
# and passes on its truth-1210 c3f3894, whose rows are each exactly the haplotypes whose
# own changes read as the row's name; the plants moved, figure, allele and noplace break that, and the gate holds it at
# chr7:73.08 Mb, chr2:242.0 Mb and chr22:50.78 Mb at half width, three windows whose rows once counted short (the last
# two now too complex for the page to summarize). The sweep prints each truth check's looseness.
# --only, with --hubs: a part of it while a page is worked on, never before a deploy. The human windows whose line in
# gate-windows.jsonl it matches, with the plants on those windows and the plants whose names it matches, and no other
# species' page: 'as typed|^wrong' is every window of a typed gene, and every plant on those or of a name that begins so
# JOBS=<n>, with --hubs: the same windows and plants, n at once, the human windows in n parts. Each takes 2 to 4 GB. On a busy
# laptop of 16 cores a run took 17 minutes with 3, and 56 without
set -eu
at_once=${JOBS:-1}
here=$(cd "$(dirname "$0")" && pwd)
pinned() { node -p "JSON.stringify(require('$here/stack/package.json').dependencies['$1'])"; }
export PATH=$HOME/.local/node/bin:$PATH
core=$(pinned @jbrowse/bandage-core)
reader=$(pinned @gmod/gfa-tabix)
fold=$(pinned @jbrowse/graph-fold)
hubs=
folded=
only=
while [ $# -gt 0 ]; do
  case $1 in
    --core) core="\"file:$(realpath "$2")\""; shift 2 ;;
    --reader) reader="\"file:$(realpath "$2")\""; shift 2 ;;
    --fold) fold="\"file:$(realpath "$2")\""; folded=", \"@jbrowse/graph-fold\": $fold"; shift 2 ;;
    --hubs) hubs=$(realpath "$2"); shift 2 ;;
    --only) only=$2; shift 2 ;;
    *) echo "usage: $0 [--core <tgz>] [--reader <tgz>] [--fold <tgz>] [--hubs <website dir>] [--only <regex>]" >&2; exit 2 ;;
  esac
done
for copy in hprc-v2.1-mc-grch38.gapmarks.GRCh38 hprc-v2.1-mc-grch38-f8.GRCh38; do
  copy=$HOME/work/walks8-gates/agents/claims-sweep/data/$copy.walks.gz
  [ ! -f "$copy" ] || export WALKS=${WALKS:-$copy}
done
# each other walk dataset: one per gate-windows-<id>.jsonl here, so a dataset given windows is swept with no list to
# edit. Its walk file is the one the page reads (walksUrl in the jb2hubs checkout), the copy on ada, in WALKS_DIR or
# beside WALKS where there is one; a windows file whose dataset the page has no walk file for fails the gate, since a page it cannot read passes
datasets=()
for f in "$here"/gate-windows-*.jsonl; do
  f=${f##*/gate-windows-}
  datasets+=("${f%.jsonl}")
done
[ -z "$only" ] || datasets=()
declare -A walks_of=()
if [ -n "$hubs" ]; then
  for id in "${datasets[@]}"; do
    url=$(cd "$hubs" && node -e "import('./src/pangenome/pangenomeDataset.ts').then(m => console.log(m.PANGENOME_DATASETS.find(d => d.id === process.argv[1])?.walksUrl ?? ''))" "$id")
    if [ -z "$url" ]; then
      echo "claims gate: gate-windows-$id.jsonl has windows, but $hubs has no $id dataset with a walk file to sweep them on" >&2
      exit 1
    fi
    file=${url##*/}
    build=${file%%.*}
    walks_of[$id]=$url
    for copy in "/mnt/sdb/cdiesh/mc/$build"/walks*/"$file" "${WALKS_DIR:-$(dirname "${WALKS:-none}")}/$file"; do
      [ ! -f "$copy" ] || walks_of[$id]=$copy
    done
  done
fi
declare -A swept=()
work=$(mktemp -d "${TMPDIR:-/tmp}/claims-gate.XXXXXX")
# the hosted list of moved copies of each dataset that has one (movedCopiesUrl), fetched once for every read below. One
# that can't be fetched fails the gate, since its page then reads no window. LISTS: a folder with lists to go by instead
declare -A list_of=()
if [ -n "$hubs" ]; then
  hosted=$(cd "$hubs" && node -e "import('./src/pangenome/pangenomeDataset.ts').then(m => { for (const d of m.PANGENOME_DATASETS) if (d.movedCopiesUrl) console.log(d.id, d.movedCopiesUrl) })")
  while read -r id url; do [ -z "$id" ] || list_of[$id]=$url; done <<< "$hosted"
  if [ -z "${LISTS:-}" ]; then
    export LISTS=$work/lists
    mkdir "$LISTS"
    for url in "${list_of[@]}"; do curl -fsS --retry 3 -o "$LISTS/${url##*/}" "$url" || true; done
  fi
fi
cat > "$work/package.json" <<EOF
{
  "private": true,
  "type": "module",
  "dependencies": {
    "@gmod/gfa-tabix": $reader,
    "@jbrowse/bandage-core": $core,
    "@jbrowse/graph-fold": $fold
  },
  "pnpm": { "overrides": { "@gmod/gfa-tabix": $reader$folded } }
}
EOF
(cd "$work" && npx -y pnpm@10 install --package-import-method copy ${STORE:+--store-dir "$STORE"} > install.log 2>&1) || { cat "$work/install.log"; exit 1; }
routes=runs,cut,website
[ -n "$hubs" ] && routes=forms,graph
started=$(date +%s)
status=0
windows=$here/gate-windows.jsonl
if [ -n "$only" ]; then
  windows=$work/only.windows.jsonl
  grep -E -- "$only" "$here/gate-windows.jsonl" > "$windows" || { echo "claims gate: no window matches $only" >&2; exit 2; }
fi
# <windows> <name>: a sweep over these windows, into <name>.jsonl and <name>.log
sweep() { JB2HUBS=$hubs ROUTES=$routes WINDOWS=$1 node --max-old-space-size=6000 "$here/claims-sweep.mjs" "$work" 1 1000 "$work/$2.jsonl" > "$work/$2.log" 2>&1; }
if [ "$at_once" = 1 ]; then
  sweep "$windows" gate || status=$?
else
  parts=()
  for ((part = 0; part < at_once; part++)); do
    awk -v of="$at_once" -v part="$part" 'NR % of == part' "$windows" > "$work/windows.$part.jsonl"
    [ -s "$work/windows.$part.jsonl" ] || continue
    sweep "$work/windows.$part.jsonl" "part.$part" &
    parts+=($!)
  done
  for part in "${parts[@]}"; do wait "$part" || status=$?; done
  cat "$work"/part.*.jsonl > "$work/gate.jsonl"
  cat "$work"/part.*.log > "$work/gate.log"
fi
# with --hubs, hand-built haplotypes that must hold (cases.mjs): pages the checker once called false and false
# pages the page once printed
if [ -n "$hubs" ]; then
  node "$here/cases.mjs" "$hubs" > "$work/cases.log" 2>&1 || status=1
  sed 's/^/cases: /' "$work/cases.log"
  # each other walk dataset's page over its own walk file: its examples, and windows the page reads its own way
  # (gate-windows-<id>.jsonl names why): fly's Cyp6g1 read wider, where the graph leaves a gene unnamed, Arabidopsis's
  # RPP5, too complex to summarize, and the loci rice and dog keep off their lists, whose alleles fold into the
  # reference
  declare -A sweeps=()
  if [ "$at_once" != 1 ]; then
    for id in "${datasets[@]}"; do
      HUBS_DATASET=$id WALKS=${walks_of[$id]} sweep "$here/gate-windows-$id.jsonl" "gate-$id" &
      sweeps[$id]=$!
    done
  fi
  for id in "${datasets[@]}"; do
    swept[$id]=0
    if [ "$at_once" = 1 ]; then
      HUBS_DATASET=$id WALKS=${walks_of[$id]} sweep "$here/gate-windows-$id.jsonl" "gate-$id" || swept[$id]=$?
    else
      wait "${sweeps[$id]}" || swept[$id]=$?
    fi
    echo "$id: $(tail -1 "$work/gate-$id.log")"
    [ "${swept[$id]}" = 0 ] || status=${swept[$id]}
  done
fi
# Each of these judges claims only where a window holds the thing it is about, so
# a run that judged none of one has looked at nothing, not found nothing. The
# count is printed whether or not it is zero: a number nobody reads beside the
# word ok is how a gate stays green while blind, and `allele-told` is the one
# that would hide the very fault it was written for — a page that tells no cited
# allele, which is how GSTM1's citation went missing unseen on 30 December 2026
# They are the page's, read only with --hubs: without it there is no page to judge
if [ -n "$hubs" ]; then
judged=$(node -e '
  const fs = require("fs")
  const want = ["allele-told", "allele-text", "first-row", "graph-line", "graph-line-words"]
  const n = Object.fromEntries(want.map(k => [k, 0]))
  for (const f of process.argv.slice(1)) {
    let text; try { text = fs.readFileSync(f, "utf8") } catch { continue }
    for (const l of text.split("\n")) {
      if (!l) continue
      let o; try { o = JSON.parse(l) } catch { continue }
      if (o.kind !== "family") continue
      const m = /page:([a-z-]+)/.exec(o.family ?? "")
      if (m && m[1] in n) n[m[1]] += Object.values(o.verdicts ?? {}).reduce((a, b) => a + b, 0)
    }
  }
  console.log(want.map(k => `${k} ${n[k]}`).join(", "))
  process.exit(want.some(k => n[k] === 0) ? 1 : 0)
' "$work"/gate.jsonl "$work"/part.*.jsonl "$work"/gate-*.jsonl) || { status=1; judged="$judged -- a check judged nothing"; }
else
  judged="none of the page's, which is read with --hubs"
fi
echo "claims judged: $judged"
grep '^number-bearing templates\|^looseness ' "$work/gate.log" || true
grep '^PASS\|^FAIL' "$work/gate.log" || tail -1 "$work/gate.log"
reds() { node "$here/summarize.mjs" "$1" | node -e 'const r = JSON.parse(require("fs").readFileSync(0, "utf8")); for (const s of r.surprises) console.log(s.key, s.edge + s.inside, JSON.stringify(r.failures.find(f => f.key === s.key)?.examples?.[0] ?? {}).slice(0, 300)); if (r.unlisted?.length) console.log("unlisted", r.unlisted.length); for (const u of r.unjudged ?? []) console.log("unjudged", u.check, u.template)'; }
[ "$status" = 0 ] || reds "$work/gate.jsonl" | sed 's/^/red: /'
for id in "${datasets[@]}"; do
  [ ! -f "$work/gate-$id.jsonl" ] || [ "${swept[$id]:-0}" = 0 ] || reds "$work/gate-$id.jsonl" | sed "s/^/red on $id: /"
done
window() { printf '{"kind":"window","i":0,"windowKind":"uniform","id":"%s","wide":"%s","belowBp":50,"lit":[],"record":null,"asked":"%s"}\n' "$1" "${1##*:}" "${ASKED:-}"; }
# <name> <fault or env:NAME=VALUE> <route> <zoom on|off> <window id> <red key>...: the plant must exit 1 with a
# red on one of the keys it targets
planted=1
copy_tree() {
  cp -a "$hubs/src" "$1/src"
  [ ! -d "$hubs/pangenome-lanes/src" ] || { mkdir -p "$1/pangenome-lanes" && cp -a "$hubs/pangenome-lanes/src" "$1/pangenome-lanes/src"; }
  [ ! -d "$hubs/hubtools/src" ] || { mkdir -p "$1/hubtools" && cp -a "$hubs/hubtools/src" "$1/hubtools/src"; }
  ln -s "$hubs/node_modules" "$1/node_modules"
}
# <function> <argument>...: a plant, beside at_once - 1 others. One that stays green, or that fails to be planted, leaves
# the file `green`
beside() {
  while [ "$(jobs -rp | wc -l)" -ge "$at_once" ]; do wait -n || true; done
  { (planted=1; "$@"; [ "$planted" = 1 ]) || touch "$work/green"; } &
}
# whether --only leaves a plant, by its name and its window
chosen() { [ -z "$only" ] || [[ $1 =~ $only ]] || grep -qF "\"id\":\"$2\"" "$windows"; }
plant() {
  chosen "$1" "$5" || return 0
  if [ "$at_once" = 1 ]; then plant_one "$@"; else beside plant_one "$@"; fi
}
plant_one() {
  local name=$1 fault=$2 route=$3 zoom=$4 w=$5
  shift 5
  local dir=$hubs env=()
  if [[ $fault == env:* ]]; then
    env=("${fault#env:}")
  elif [ "$fault" != none ]; then
    dir=$work/plant-$name
    mkdir -p "$dir"
    copy_tree "$dir"
    bash "$here/hubs-plant.sh" "$dir" "$fault" > /dev/null
  fi
  window "$w" > "$work/plant-$name.windows.jsonl"
  local got keys hit tries=0 rerun=
  # a plant whose drawing lost its fetch of the walk file (a loaded machine) leaves its window unjudged: run it once more
  while :; do
    got=0 hit=
    env "${env[@]}" JB2HUBS="$dir" ROUTES="$route" ZOOM="$zoom" WINDOWS="$work/plant-$name.windows.jsonl" node --max-old-space-size=6000 "$here/claims-sweep.mjs" "$work" 1 1 "$work/plant-$name.jsonl" > "$work/plant-$name.log" 2>&1 || got=$?
    keys=$(reds "$work/plant-$name.jsonl" | cut -d' ' -f1)
    for k in "$@"; do grep -qxF "$k" <<< "$keys" && hit=$k; done
    tries=$((tries + 1))
    if [ -z "$hit" ] && [ "$tries" = 1 ] && grep -q '"unknown":"no answer fetching ' "$work/plant-$name.jsonl"; then
      rerun=", rerun after a lost fetch"
      mv "$work/plant-$name.jsonl" "$work/plant-$name.lost.jsonl"
      continue
    fi
    break
  done
  echo "plant $name: exit $got, red on ${hit:-none of $*}${rerun}$( [ -n "$keys" ] && echo " (reds: $(tr '\n' ' ' <<< "$keys"))")"
  [ "$got" = 1 ] && [ -n "$hit" ] || planted=0
}
# <name> <fault> <check>: a plant the hand-built cases (cases.mjs) must go red on, on that check
caseplant() {
  chosen "$1" 'none, but a case' || return 0
  if [ "$at_once" = 1 ]; then caseplant_one "$@"; else beside caseplant_one "$@"; fi
}
caseplant_one() {
  local name=$1 fault=$2 key=$3 dir=$work/plant-$1 got=0 hit=
  mkdir -p "$dir"
  copy_tree "$dir"
  bash "$here/hubs-plant.sh" "$dir" "$fault" > /dev/null
  node "$here/cases.mjs" "$dir" > "$work/plant-$name.log" 2>&1 || got=$?
  grep -q "^  red $key " "$work/plant-$name.log" && hit=$key
  echo "plant $name: exit $got, red on ${hit:-none of $key} in cases.mjs"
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
  hollowbp
  figuresizes
  haplotypecounts
  inversions
  labels
}
# what a figure says of a size (sizes.mjs) at CYP2D6, whose haplotypes skip 2.8 kb and add 13.7 to 27.4 kb: each size said to
# be of another kind, a bare one that it is added, and each with a word a tenth larger
figuresizes() {
  local fault got checked wrong
  grep -F '"id":"GRCh38#0#chr22:42120000-42140000"' "$here/gate-windows.jsonl" > "$work/plant-size.windows.jsonl"
  for fault in size-word size-number; do
    got=0
    ZOOM=off PLANT=$fault ROUTES=website WINDOWS=$work/plant-size.windows.jsonl node --max-old-space-size=6000 "$here/claims-sweep.mjs" "$work" 1 1 "$work/plant-$fault.jsonl" > "$work/plant-$fault.log" 2>&1 || got=$?
    read -r checked wrong < <(node -e 'const t = require("fs").readFileSync(process.argv[1], "utf8").split("\n").filter(l => l.includes("\"kind\":\"tally\"")).map(l => JSON.parse(l).figureSizes).at(-1) ?? {}; console.log(t.checked ?? 0, t.wrong ?? 0)' "$work/plant-$fault.jsonl")
    echo "plant $fault: exit $got, $wrong of $checked sizes on the figure that no walk bears out"
    [ "$got" = 1 ] && [ "$wrong" -gt 0 ] || planted=0
  done
}
# how many haplotypes a label says have what it is on (countsWrong, and skipChecker of sizes.mjs), each said one fewer
haplotypecounts() {
  local got=0 checked wrong
  ZOOM=off PLANT=count ROUTES=website WINDOWS=$work/plant-size.windows.jsonl node --max-old-space-size=6000 "$here/claims-sweep.mjs" "$work" 1 1 "$work/plant-count.jsonl" > "$work/plant-count.log" 2>&1 || got=$?
  read -r checked wrong < <(node -e 'const t = require("fs").readFileSync(process.argv[1], "utf8").split("\n").filter(l => l.includes("\"kind\":\"tally\"")).map(l => JSON.parse(l).counts).at(-1) ?? {}; console.log(t.checked ?? 0, t.wrong ?? 0)' "$work/plant-count.jsonl")
  echo "plant count: exit $got, $wrong of $checked counts of haplotypes not their walks'"
  [ "$got" = 1 ] && [ "$wrong" -gt 0 ] || planted=0
}
# what the hovers say of a skip and of added sequence (labels.mjs), and cores that must go red in copies of the stack, each
# on its own check: one that says "deletion", one whose sizes are a tenth too long, one that counts a haplotype too many, one
# that names the place 100 bp off, one that has one more span it, and one that counts who stands on any line of the list
labels() {
  local p chr1=GRCh38#0#chr1:146949994-146999994
  # the other species' walk files stand beside human's, or are read where they are hosted
  [ ! -f "${WALKS:-}" ] || export WALKS_DIR=${WALKS_DIR:-$(dirname "$WALKS")}
  for p in 0 1 2 3; do node --max-old-space-size=3000 "$here/labels.mjs" "$work" "$p/4" > "$work/labels.$p.log" 2>&1 & done
  wait
  for p in 0 1 2 3; do grep -v '^ok ' "$work/labels.$p.log" | sed 's/^/labels: /'; done
  [ "$(grep -l '^PASS: ' "$work"/labels.[0-3].log | wc -l)" = 4 ] || status=1
  labelplant words bandage-core '.replace(/^deletion /, "skips ")' '' "$chr4"
  labelplant size graph-fold 'const own = Math.max(insertedBp, deletedBp);' 'const own = Math.round(1.1 * Math.max(insertedBp, deletedBp));' "$chr4"
  labelplant who graph-fold "? plural(haplotypes, 'haplotype')" "? plural(haplotypes + 1, 'haplotype')" "$chr4"
  labelplant place bandage-core 'regionLabel(skip)' 'regionLabel({ ...skip, start: skip.start - 100 })' "$chr4"
  labelplant spanning bandage-core 'counted < besideReference ? counted :' 'counted < besideReference ? counted + 1 :' "$chr7"
  labelplant list bandage-core 'movedCopies.filter(holds).flatMap' 'movedCopies.flatMap' "$chr1"
}
# <check> <package> <text> <text in its place> <window id>
labelplant() {
  local key=$1 package=$2 from=$3 to=$4 at=$5 got=0 dir=$work/plant-label$1 files red
  mkdir -p "$dir"
  cp -a "$work/node_modules" "$dir/node_modules"
  files=$(grep -rlF --include='*.js' -- "$from" "$dir"/node_modules/.pnpm/@jbrowse+"$package"@*/node_modules/@jbrowse/"$package"/ || true)
  if [ -z "$files" ]; then
    echo "plant label$key: this $package has no such line"
    planted=0
    return
  fi
  while read -r file; do FROM=$from TO=$to perl -0pi -e 's/\Q$ENV{FROM}\E/$ENV{TO}/' "$file"; done <<< "$files"
  node --max-old-space-size=3000 "$here/labels.mjs" "$dir" 0/1 "$at" > "$work/plant-label$key.log" 2>&1 || got=$?
  red=$(grep -c "^  red [a-z ]*\b$key\b" "$work/plant-label$key.log" || true)
  echo "plant label$key: exit $got, $red labels red on $key at $at"
  [ "$got" = 1 ] && [ "$red" -gt 0 ] || planted=0
}
# the lengths and counts inversions' labels print (inversions.mjs), and three cores that must go red, in copies of the
# stack: one that prints how many take the links, one that prints a fifth too long, and one that prints how many read the stretch backwards, which only the way contigs run
# far off tells from who has it inverted
inversions() {
  local p from='const carrying = at.shared || !counts ? 0 : readers ? agreed :'
  for p in 0 1 2 3; do node "$here/inversions.mjs" "$work" "$here/inversion-windows.tsv" "$p/4" > "$work/inversions.$p.log" 2>&1 & done
  wait
  cat "$work"/inversions.[0-3].log | sed 's/^/inversions: /'
  [ "$(grep -l '^PASS: ' "$work"/inversions.[0-3].log | wc -l)" = 4 ] || status=1
  inversionplant takers "$from" "${from/readers \? agreed/false ? agreed}" 'GRCh38#0#chr5:70600000-70700000'
  inversionplant lengths 'stretches.size === 1 ? stretch :' 'stretches.size === 1 ? 1.2 * stretch :' 'GRCh38#0#chrX:154260000-154520000'
  inversionplant readers "$from" "${from/readers \? agreed/readers ? read ?? 0}" 'canFam4#0#chr7:27068788-27206785'
}
inversionplant() {
  local name=$1 from=$2 to=$3 at=$4 got=0 dir=$work/plant-inversion$1 chunk
  mkdir -p "$dir"
  cp -a "$work/node_modules" "$dir/node_modules"
  chunk=$(grep -lF "$from" "$dir"/node_modules/.pnpm/@jbrowse+bandage-core@*/node_modules/@jbrowse/bandage-core/dist/chunks/*.js || true)
  if [ -z "$chunk" ]; then
    echo "plant inversion$name: this bandage-core has no such count"
    planted=0
    return
  fi
  FROM=$from TO=$to perl -0pi -e 's/\Q$ENV{FROM}\E/$ENV{TO}/' "$chunk"
  grep -qF "$to" "$chunk"
  grep -F "$at" "$here/inversion-windows.tsv" > "$work/plant-inversion$name.tsv"
  node "$here/inversions.mjs" "$dir" "$work/plant-inversion$name.tsv" > "$work/plant-inversion$name.log" 2>&1 || got=$?
  echo "plant inversion$name: exit $got, $(grep -c '^WRONG' "$work/plant-inversion$name.log" || true) wrong count at $at"
  [ "$got" = 1 ] && grep -q '^WRONG' "$work/plant-inversion$name.log" || planted=0
}
# AMY1, where the walks left hollow step the same nodes at many places: each walk's last hollow node 1 bp longer
# than its walk's steps there, in a copy of the stack, so every hollow node before it is placed as unplanted
hollowbp() {
  local got=0 dir=$work/plant-hollowbp from='lengths[i] = end - start;'
  local to='lengths[i] = end - start + (node.placeholder && !held.some((m, k) => k > i && m.placeholder && m.refName === refName) ? 1 : 0);'
  mkdir -p "$dir"
  cp -a "$work/node_modules" "$dir/node_modules"
  local rows
  rows=$(ls "$dir"/node_modules/.pnpm/@gmod+gfa-tabix@*/node_modules/@gmod/gfa-tabix/esm/walkRows.js)
  test "$(grep -cF "$from" "$rows")" = 1
  FROM=$from TO=$to perl -0pi -e 's/\Q$ENV{FROM}\E/$ENV{TO}/' "$rows"
  test "$(grep -cF "$to" "$rows")" = 1
  grep -F '"id":"GRCh38#0#chr1:103610000-103760000"' "$here/gate-windows.jsonl" > "$work/plant-hollowbp.windows.jsonl"
  ZOOM=off ROUTES=cut WINDOWS=$work/plant-hollowbp.windows.jsonl node --max-old-space-size=6000 "$here/claims-sweep.mjs" "$dir" 1 1 "$work/plant-hollowbp.jsonl" > "$work/plant-hollowbp.log" 2>&1 || got=$?
  local checked wrong
  read -r checked wrong < <(node -e 'const t = require("fs").readFileSync(process.argv[1], "utf8").split("\n").filter(l => l.includes("\"kind\":\"tally\"")).map(l => JSON.parse(l).hollowBp).at(-1) ?? {}; console.log(t.checked ?? 0, t.wrong ?? 0)' "$work/plant-hollowbp.jsonl")
  echo "plant hollowbp: exit $got, $wrong of $checked hollow lengths not their walk's steps"
  [ "$got" = 1 ] && [ "$wrong" -gt 0 ] || planted=0
}
chr4=GRCh38#0#chr4:100317555-100337555
chr7=GRCh38#0#chr7:73076774-73126774
if [ -n "$hubs" ]; then
  # every window a plant runs on is swept unplanted above, from gate-windows.jsonl
  chr22=GRCh38#0#chr22:50778468-50818468
  chr22half=GRCh38#0#chr22:50788468-50808468
  chr1half=GRCh38#0#chr1:146962494-146987494
  chr5vcf=GRCh38#0#chr5:117449723-117499723
  chr1=GRCh38#0#chr1:146949994-146999994
  chr2=GRCh38#0#chr2:242008877-242108877
  chr8=GRCh38#0#chr8:205330-255330
  chr5wide=GRCh38#0#chr5:170804221-170844221
  cfh=GRCh38#0#chr1:196740000-196850000
  cyp2d6=GRCh38#0#chr22:42120000-42140000
  fcgr=GRCh38#0#chr1:161495000-161640000
  # GSTM1 read from a window whose end cuts its deletion
  gstm1end=GRCh38#0#chr1:109550000-109695000
  # chr2:242.0 Mb shifted right: HG01943#2's 92 kb deletion and seven haplotypes' 180 kb change run past the window's
  # start, past the bound
  chr2right=GRCh38#0#chr2:242058877-242158877
  # UGT2B17 shifted left: the 229 with its deletion not read whole here
  ugt2b17left=GRCh38#0#chr4:68462500-68612500
  # where pieces under 50 bp left unjoined would put a haplotype gfa-tabix marks in the reference row
  pieces=GRCh38#0#chr5:145584982-145604982
  # chr2:242.03 Mb: 8 haplotypes replace 1 kb by 58 bp in pieces each under 1 kb
  chr2pieces=GRCh38#0#chr2:242033877-242133877
  # rows withheld: half chr16:14.93 Mb's haplotypes are aligned in no row, and a sixth of chr8:0.2 Mb's, in forms under
  # minCarriers or left out of the reference row, beside a graph of 16 nodes; KIR has rows and a graph of over 25 nodes
  # beside them. A third of its haplotypes are in no row; by the hosted list of moved copies
  # fewer than a tenth are, and its rows stand with no graph
  chr16=GRCh38#0#chr16:14932805-14952805
  kir=GRCh38#0#chr19:54750000-54840000
  # KIR at half width, read from 54,754,088: 14 haplotypes unknown at one base there are drawn unknown from the edge, 417
  # bp before it, with those whose stretch starts further left
  kirhalf=GRCh38#0#chr19:54772500-54817500
  amy1=GRCh38#0#chr1:103610000-103760000
  # a graph of 149 nodes, which the page refuses. AMY1's, of 141, it draws from bandage-core 45, which joins lengths near each other
  tangled=GRCh38#0#chr2:242008877-242193529
  # GSTT1: eight rows, three of them a 2.2 kb inversion
  gstt1=GRCh38#0#chr22:23900000-24050000
  # rows refused with graphs withheld: SMN's draws 45 of 443 aligned, and the other is one path that holds every haplotype
  smn=GRCh38#0#chr5:70910000-70970000
  straight=GRCh38#0#chr22:32125532-32145532
  # 13 haplotypes aligned, each with a stretch of its own that the graph lacks, so in no row
  scattered=GRCh38#0#chr8:85740000-85780000
  # DEFB: rows, and no launch into JBrowse, so no graph
  defb=GRCh38#0#chr8:7850000-7930000
  # NPHP1: 335 haplotypes unknown from 15 kb in to the window's end
  nphp1=GRCh38#0#chr2:110080000-110210000
  # NPHP1 as its name opens it: no row, one straight line, and 122 of 462
  # haplotypes aligned, so the page says what is unknown and not that there is nothing
  nphp1named=GRCh38#0#chr2:110113348-110215013
  # FLNA: its allele card, and its 38 kb inversion's row
  flna=GRCh38#0#chrX:154340000-154440000
  # 10 kb of 370 haplotypes' contigs that the graph lacks, and GRCh38's own 50,000 N
  leftout=GRCh38#0#chr2:88800000-88818000
  refn=GRCh38#0#chr2:97430000-97500000
  # HBG1 and HBG2, one of which the graph has 342 haplotypes skip and hold beside
  hbg=GRCh38#0#chr11:5242862-5260114
  # 1.9 kb, an SVA, that 215 haplotypes lack, each with another of its family 1.7 kb on: a loss
  sva=GRCh38#0#chr6:33050000-33070000
  # where every haplotype has the 22 kb that the graph has it skip 24 kb before this window: 68 have no other change
  copyalone=GRCh38#0#chr11:1937667-1941867
  # 8 kb that 122 haplotypes skip and have further on, in the row of a change of theirs: no one has a change there
  copybeside=GRCh38#0#chrX:52112734-52124783
  # 309 haplotypes that skip 16 kb and have them near by. 126 of them have one more base that differs in the list's stretch
  copybases=GRCh38#0#chr19:39864408-39916788
  # 445 haplotypes unknown at two places
  twoplaces=GRCh38#0#chr14:23970445-24018044
  # what runs past this window's start is a stretch without a call alone
  copypast=GRCh38#0#chrX:104010000-104050000
  # genes as a reader types them, 10 kb on either side: no row, and a graph that is one line (APOE) or branches (ESR1,
  # GBA1), or at GSTM1 the lanes
  apoe=GRCh38#0#chr19:44895796-44919393
  gstm1=GRCh38#0#chr1:109676788-109703745
  esr1=GRCh38#0#chr6:151646671-152139619
  gba1=GRCh38#0#chr1:155214717-155254627
  plant nocaption nocaption graph off "$chr4" 'graph|fold|drawing:fold-scope'
  plant throw throw forms on "$chr4" 'forms|double|read:lost'
  # the page's text held to the walk file (hubsTruth.mjs), each plant on a window where its check holds
  page() { plant "$1" "$2" forms off "$3" "forms|page|page:$4"; }
  page ref98row ref98row "$chr2right" row-members
  page rowmember rowmember "$chr4" row-member
  page rowsizes rowsizes "$chr4" row-sizes
  page rowmore rowmore "$cyp2d6" row-name
  page floor floor "$chr4" floor
  page ruler ruler "$chr4" ruler
  page widenedfrom widenedfrom "$chr5wide" region-widened
  # abridgedcount and abridgedgroups wait for a window: every gate window whose graph abridges a walk folds to over
  # 25 nodes, where the page shows no graph
  # a gene labelled as whole where the drawing holds part of it: only a core that words a part held on the label
  # ("(partly in view)", up to 32.0.0) can say so; from 32.1.0 a label is the name alone, and the amount is the hover's
  if grep -rqF 'partly in view' "$hubs/node_modules/@jbrowse/bandage-core/dist/labelLayout.js" 2>/dev/null; then
    plant genelength genelength forms off "$cfh" 'forms|page|page:gene-coverage'
  fi
  # the genes named on loops, where the page names them: one that all five haplotypes read have. Each plant stands
  # where its fault shows by that rule: all five have LINC01150, which codes for nothing, at chr11:1.89 Mb
  if [ -f "$hubs/src/pangenome/pangenomeHaplotypeGenes.ts" ]; then
    plant looppseudo looppseudo forms off 'GRCh38#0#chr11:1880000-1955000' unlisted
    plant loopdoubt loopdoubt forms off 'GRCh38#0#chr7:73076774-73126774' unlisted
  fi
  page graphfloor graphfloor "$chr4" floor
  page graphfold graphfold "$chr4" graph-fold
  page rowsonly rowsonly "$chr7" graph-rows-only
  # each row exactly the haplotypes whose own changes read as its name
  page moved moved "$fcgr" row-members
  page figure figure "$chr4" row-name
  page allele allele "$cyp2d6" row-allele
  page noplace noplace "$fcgr" row-unique
  page rowdrawn rowdrawn "$chr4" row-drawn
  page rowsdrawn rowsdrawn "$chr5wide" rows-drawn
  page region region "$chr4" region
  # the live region's and the graph's alt text's window, which an Arabidopsis page prints bare ("Chr3:2,216,251-2,238,750.",
  # "Graph of Chr3:2216251-2238750."), where HPRC's heading and alt text carry a title and lit rows
  HUBS_DATASET=arabidopsis WALKS=${walks_of[arabidopsis]:-} page liveregion liveregion "TAIR10#0#Chr3:2205000-2250000" region
  HUBS_DATASET=arabidopsis WALKS=${walks_of[arabidopsis]:-} page altregion altregion "TAIR10#0#Chr3:2205000-2250000" region
  plant regionwide regionwide forms on "$esr1" 'forms|page|page:region-wide'
  page placewords placewords "$fcgr" row-name
  page edgewords edgewords "$gstm1end" row-name
  page hoverwide hoverwide "$chr4" row-sizes
  page allelehover allelehover "$cyp2d6" row-sizes
  page alleletext alleletext "$cfh" allele-text
  page smallpieces smallpieces "$pieces" row-reference-marks
  # a change past an edge read whole by the page's second read, within its bound and sized as that read joins it
  caseplant edgenarrow edgenarrow row-name
  plant edgebound edgebound forms off "$chr2right" 'forms|page|page:row-members' 'forms|page|page:rows-drawn' 'forms|page|page:not-read-whole'
  # the second read's run is read whole only where its walk runs 50 bp past both its ends
  caseplant nowalked nowalked row-members
  # a run over contig the read did not load states no change: its haplotypes are not read whole
  caseplant unloadedwhole unloadedwhole row-members
  # the first row exactly the haplotypes with no change of the floor or more, drawn where there is one and only there
  # (emptyfirst, below)
  page firstgone firstgone "$leftout" first-row
  page netonly netonly "$chr2pieces" first-row
  caseplant samelength samelength first-row
  caseplant halffloor halffloor row-change
  # a joined run is one change of its summed sides, drawn as the outline where its two written sizes are equal, and
  # alike changes at one place are apart where 50 bp or more lies between them, each drawn where its members make it
  page evenlook evenlook "$chr2right" row-look
  page swapmember swapmember "$chr2pieces" row-members
  page keyalways keyalways "$chr4" row-key-outline
  caseplant zeroname zeroname row-name
  page oneplace oneplace "$cyp2d6" row-place
  caseplant runningend runningend row-place
  caseplant jitter50 jitter50 row-members
  # a change wholly past the window, in the 1 kb the graph is cut past it, sets its haplotypes apart from the reference
  # row where the graph draws it, 1 kb or more, and only there
  caseplant marginfloor marginfloor row-members
  caseplant nomargin nomargin row-members
  # a row is grey over every stretch that its haplotypes have no call over, of the floor or more wherever it lies and of any
  # size where others change, and over nothing they have a call at. Its name says where the stretch starts and, to the bp,
  # ends, and those that start or end further apart than the floor are rows of their own
  page greyread greyread "$chr4" row-uncalled
  # of a place that others change, only what keeps a haplotype from a call there, and a change of its own that lies across
  # that is under the grey whole, since no row lists it
  caseplant placebare placecalled row-uncalled
  caseplant twicepast twicepast row-uncalled
  caseplant twicebare twicebare row-uncalled
  caseplant seamcalled seamcalled row-uncalled
  caseplant changebare changebare row-told
  if [ -n "${list_of[hprc]:-}" ]; then
    page greygone unknownalike "$copybeside" row-uncalled
    # AMY1, whose haplotypes walk parts of others' places twice: with a call taken there too few are in a row
    page placecalled placecalled "$amy1" complex
    page wholeplace wholeplace "$kir" row-uncalled
    page listedbase listedbase "$copybases" row-uncalled
    # nor a name to the bp where one figure more than the ruler's tells it from the others
    page tobase tobase "$amy1" row-finer
    # nor do changes run past a window where only such a stretch does
    page pastnocall pastnocall "$copypast" region-widened
  fi
  page nocallend nocallend "$leftout" row-name
  # each of the places that a row says it is unknown at, and none of them finer than tells the row from the others
  page wrongplace wrongplace "$twoplaces" row-name
  page finealways finealways "$twoplaces" row-finer
  page nocallspots nocallspots "$leftout" row-members
  # contig the graph lacks, or N in the reference, states no change
  page leftoutchange leftoutchange "$leftout" row-members
  # a copy the graph moved is no loss: by the dataset's hosted list, which names the haplotypes, or by the stretches of
  # moved-copies.tsv where it has none (movedpastedge, below)
  page movedcopy movedcopy "$hbg" row-members
  if [ -n "${list_of[hprc]:-}" ]; then
    page listnameout listnameout "$hbg" row-members
    page listnamein listnamein "$sva" row-members
    page unknownalike unknownalike "$copyalone" first-row
    page emptyfirst emptyfirst "$copyalone" first-row
    caseplant unknownrow unknownalike first-row
    # the page may not go by a list it can't read, nor may the gate pass without one, nor the page forget to name it
    mkdir "$work/nolists"
    LISTS=$work/nolists page listunread listunread "$hbg" list-unread
    LISTS=$work/nolists plant nolist none forms off "$hbg" 'forms|window|read:lost'
    plant listunasked listunasked forms off "$hbg" 'forms|page|read:lost'
  fi
  page referencegap referencegap "$refn" row-members
  # nor is a window with no row one where they are alike
  page gappedalike gappedalike "$scattered" complex
  # a page that lists no rows and withholds none has its graph where that branches, and says that there is nothing to plot,
  # with no graph and the caption it would have, where it is one straight line; and no bars of how many haplotypes differ.
  # GSTM1's has its lanes, and says why it has no graph and nothing of rows withheld
  page graphalone graphalone "$apoe" graph-alone
  page linebranched linebranched "$gba1" graph-line
  page lineunsaid lineunsaid "$apoe" graph-line
  page linedrawn linedrawn "$apoe" graph-line-alone
  page linefold linefold "$apoe" graph-fold
  # either check holds it: where some compared haplotypes are unknown in the
  # window, the words it plants are the wrong ones of the two, not words with
  # no place at all
  plant linewithheld linewithheld forms off "$chr16" "forms|page|page:graph-line" "forms|page|page:graph-line-words"
  # and says what is unknown, not that there is nothing, where some compared haplotypes are not aligned in the window
  page lineunknown lineunknown "$nphp1named" graph-line
  page stripback stripback "$apoe" removed
  page wrongtwice wrongtwice "$gstm1" complex
  page wrongunsaid wrongunsaid "$gstm1" complex
  # every row drawn where there are at most COMPLETE_PANEL_SIZE
  caseplant capcliff capcliff rows-drawn
  # a place a haplotype passes twice has no call
  caseplant twicecalled twicecalled row-members
  # rows and graph withheld apart (complexOf). Rows refused where a tenth are in no row shown: the message missing at
  # UGT2B17 shifted left and at chr8:0.2 Mb, where only haplotypes its forms hold but its rows do not trip it, shown
  # at chr4, and rows beside it at chr16. Beside rows the graph is drawn unless refused, over 25 nodes or not (KIR):
  # rows withheld for its nodes, or the graph withheld. A refused graph taken for one that failed (AMY1). Without
  # rows, no graph the page asks for and must not draw, of 42 nodes (chr1:146.95 Mb), no row lit and no caption of
  # lit threads (chr8:0.2 Mb), no graph of one path (chr22:32.13 Mb) or of under nine tenths of those aligned (SMN), and
  # no Multiway synteny link, pointer or allele card. The two gate
  # windows that draw a graph on a page without rows (chr8:0.2 Mb, chr22:50.79 Mb at half width) have every haplotype
  # read whole, so a graph drawing one not read whole (complexcut) is unplanted
  page complexunplaced complexunplaced "$ugt2b17left" complex
  page complexforms complexforms "$chr8" complex
  page complexrare complexrare "$chr8" complex
  page complexeverywhere complexeverywhere "$chr4" complex
  page complexwithrows complexwithrows "$chr16" complex-rows
  page rowsnodes rowsnodes "$kir" rows-shown
  page rowsgraphnodes rowsgraphnodes "$kir" graph-refused
  page complexgraph complexgraph "$chr1" complex-graph
  plant complexrefused complexrefused forms off "$tangled" 'forms|page|page:complex-graph' 'forms|page|page:graph-refused'
  page complexnodes complexnodes "$chr1" complex-graph
  page complexlit complexlit "$chr8" complex-lit
  page complexthreads complexthreads "$chr8" complex-alone
  page syntenylink syntenylink "$chr16" complex-link
  # AMY1 opened by name, where the page has lanes of its own there: a sentence of their caption changed
  ! grep -q 'Blue does not prove an inversion' "$hubs/src/pangenome/pangenomeLoci.ts" ||
    ASKED=AMY1 page ownwords ownwords "$amy1" complex-alone
  # and by region, where its rows stand: lanes read off the walks, which the page closes there
  ! grep -q 'walkLanesWrong' "$hubs/src/pangenome/pangenomeLinks.ts" ||
    page laneswrong laneswrong "$amy1" lanes-wrong
  # a lane of a row's haplotype has the whole window: none for a row that is unknown up to an edge, and one for each other
  page edgelane edgelane "$nphp1" lanes-edge
  page edgelanefold edgelane "$defb" lanes-edge
  page lanegone lanegone "$chr4" lanes-rows
  # its heading counts the haplotypes of its row
  ! grep -qF '${alike} haplotypes' "$hubs/src/pangenome/pangenomeLinks.ts" ||
    page lanecount lanecount "$chr4" row-lane
  # nor is a row left out that is drawn unknown up to an edge and whose haplotypes have a call there
  ! grep -qF 'reachesEdge(m.own' "$hubs/src/pangenome/pangenomeAnswer.ts" ||
    page edgeshared edgeshared "$kirhalf" lanes-rows
  page pointer pointer "$chr16" removed
  page cardgone cardgone "$gstm1" allele-told
  page onepath onepath "$straight" complex-graph
  page leavesout leavesout "$smn" complex-graph
  # an inversion's row held as any other
  page inversionsize inversionsize "$flna" row-name
  page inversionmember inversionmember "$gstt1" row-members
  # and its line lifted in the graph, there and nowhere else
  page stepgone stepgone "$flna" graph-step
  page stepfalse stepfalse "$cfh" graph-step
  page foldsites foldsites "$chr4" removed
  # a claim the page no longer makes, back, fails the removed check
  page sharecolumn sharecolumn "$chr4" removed
  page rowcount rowcount "$chr4" removed
  page headline headline "$chr4" removed
  page allelecard allelecard "$cfh" removed
  page countrow countrow "$chr4" removed
  page groupoff groupoff "$chr4" lane-group
  page groupname groupname "$chr4" row-group
  page groupcite groupcite "$cyp2d6" row-group
  page spokenoff spokenoff "$gstt1" row-group
  # nor may a deletion or an insertion be read off the walks: the words of a row and of the key are "skips" and "adds"
  page oldname oldname "$chr4" removed
  page oldkey oldkey "$chr4" removed
  # nor is anything called: what is not known of a haplotype is "unknown"
  page oldnocall oldnocall "$refn" removed
  page keyswap keyswap "$chr4" row-key
  page keycolour keycolour "$gstt1" row-key
  # rows with no graph beside them say so, and nothing says that nothing draws; no hint to click a row where none lights
  page nolaunchnote nolaunchnote "$defb" graph-refused
  page nothingdraws nothingdraws "$defb" rows-shown
  page hintalways hintalways "$refn" graph-unlit
  # beside a drawing that failed unrefused: rows shown as any rows, no buttons, no hint, and the error names no cause
  page unjudged unjudged "$chr4" graph-unlit
  page rowswait rowswait "$chr4" rows-shown
  page cutwording cutwording "$chr4" removed
  # <id> <plant args>: a plant on that dataset's page and walk file, where the page has the dataset. zooms=on: read at the
  # zooms too
  on() {
    local id=$1 was=${WALKS-}
    [ -z "$only" ] || return 0
    shift
    export HUBS_DATASET=$id WALKS=${walks_of[$id]}
    plant "$1" "$2" forms "${zooms:-off}" "$3" "forms|page|page:$4"
    unset HUBS_DATASET
    if [ -n "$was" ]; then export WALKS=$was; else unset WALKS; fi
  }
  # the fly page, each plant on a window of gate-windows-fly.jsonl: its allele cards and their citations held to
  # their entries, the genes its graph names to the page's genes, and a cited allele's row to each member's own
  # change where the row draws it
  flygarnet=dm6#0#chrX:13720000-13745000
  flycyp6g1wide=dm6#0#chr2R:12172500-12202500
  flybesidegap=dm6#0#chr2L:2220000-2236000
  # one that ends short of the 8.6 kb that it has haplotypes skip
  flypastcopy=dm6#0#chr3R:2643183-2673798
  # a row named by its animals, where the page names them: how many more it says, those of its own haplotypes, and the same
  # name on a gene row's hover
  if [ -f "$hubs/src/pangenome/pangenomeMemberNames.ts" ]; then
    dogkitlg=canFam4#0#chr15:30114000-30139500
    on dog animalcount animalcount "$dogkitlg" row-group
    on dog animalother animalother "$dogkitlg" lane-group
    on dog animalhover animalhover "$dogkitlg" row-lane
  fi
  on fly flyalleletext alleletext "$flygarnet" allele-text
  on fly citationyear citationyear "$flygarnet" allele-text
  on fly allelemoved allelemoved "$flygarnet" row-place
  # how many genes the key says are named, at whichever of the window's zooms leaves one unnamed, and the names in a label of
  # several, which bandage-core writes in full from 43 and counted before ("CG13175 +2")
  zooms=on on fly namedcount namedcount "$flycyp6g1wide" gene-named
  ! grep -rqF fallbackLast "$hubs/node_modules/@jbrowse/bandage-core/dist/" ||
    on fly labelgene labelgene "$flycyp6g1wide" gene-named
  on fly besidegap besidegap "$flybesidegap" row-members
  [ -n "${list_of[fly]:-}" ] || on fly movedpastedge movedpastedge "$flypastcopy" row-name
  # the Arabidopsis page, on gate-windows-arabidopsis.jsonl's RPM1 and RPS5: its allele cards and citations held to
  # their entries. No row there names its allele (the walks make rpm1-null and the RPS5 deletion replacements, and a
  # walk page names only a pure loss), so allelemoved has no row to move
  arabidopsisrpm1=TAIR10#0#Chr3:2205000-2250000
  arabidopsisrps5=TAIR10#0#Chr1:4132000-4157000
  on arabidopsis arabidopsisalleletext alleletext "$arabidopsisrpm1" allele-text
  on arabidopsis arabidopsiscitationyear citationyear "$arabidopsisrps5" allele-text
  # the rice and dog pages, on their windows' allele cards: each card and its citations held to their entries
  ricegl7=Nipponbare#0#chr7:24880000-24905000
  ricepstol1=Nipponbare#0#chr12:15863000-15892500
  on rice ricealleletext alleletext "$ricegl7" allele-text
  on rice ricecitationyear citationyear "$ricepstol1" allele-text
  # not at AMY2B, whose rows are withheld and its cards with them: 3 of 25 dogs are in none, 2 of them for a gap
  dogsmad2=canFam4#0#chr7:43775000-43802000
  dogfgf4=canFam4#0#chr18:20722000-20725500
  on dog dogalleletext alleletext "$dogsmad2" allele-text
  on dog dogcitationyear citationyear "$dogfgf4" allele-text
  # a dog's gap in its assembly: written as a change, and its dog left among those with none
  doggap=canFam4#0#chr31:15625000-15655000
  doggapfirst=canFam4#0#chr7:9218000-9248000
  # 10.2 kb that Wolf_GW#1 adds beside a gap in its assembly, where others skip 210 bp over both
  dogbesidegap=canFam4#0#chr12:58040058-58060057
  if grep -q 'run\.gap' "$hubs/src/pangenome/pangenomeWalkForms.ts"; then
    on dog gapchange gapchange "$doggap" row-name
    on dog gapreference gapreference "$doggapfirst" row-members
  fi
  on dog dogwholeplace wholeplace "$dogbesidegap" row-told
  wait
  [ ! -e "$work/green" ] || planted=0
else
  plain
fi
others=
if [ -n "$hubs" ]; then
  for id in "${datasets[@]}"; do
    others+=" and $(grep -c . "$here/gate-windows-$id.jsonl") of $id's"
  done
fi
echo "claims gate${only:+, only $only}: sweep exit $status over $(grep -c . "$windows") windows$others on $routes in $(( $(date +%s) - started )) s; every plant red on its own check: $([ "$planted" = 1 ] && echo yes || echo no); files in $work"
[ "$status" = 0 ] && [ "$planted" = 1 ]

#!/bin/bash
# gate.sh [--core <tgz>] [--reader <tgz>] [--fold <tgz>] [--hubs <jb2hubs website dir>]: the claims sweep's fast gate. Installs the
# published stack (stack/package.json) with any packed tarball in place of its package, runs the sweep over the
# windows of gate-windows.jsonl, and then plants faults that must fail it, so a gate that cannot go red fails too.
# Plain: the plugin's two fold routes and panbandage's. --hubs: jb2hubs' rows and graph, read from that checkout
# (src/pangenome beside its node_modules), and every string its page shows or speaks as a template of templates.tsv
# (hubsPage.mjs), each number of it held to the walk file (hubsTruth.mjs). WALKS is the walk file (default ada's
# copy where it exists, else the hosted file); with --hubs the fly page (HUBS_DATASET=fly) is swept too, over
# gate-windows-fly.jsonl and the fly walk file, and the Arabidopsis page (HUBS_DATASET=arabidopsis) over
# gate-windows-arabidopsis.jsonl and its walk file, each skipped, saying so, where the page has no such dataset with a
# walk file. Exits 0 only when the sweep passes and every plant goes red on the
# check it targets (a plant red only elsewhere fails the gate). With --hubs it is red on jb2hubs main 0235109, on
# row-place at CYP2D6 (4 haplotypes inserting 14 kb at 42,134,095 drawn in the row of 38 inserting it 8 kb left),
# and passes on its truth-1210 c3f3894, whose rows are each exactly the haplotypes whose
# own changes read as the row's name; the plants moved, figure, allele and noplace break that, and the gate holds it at
# chr7:73.08 Mb, chr2:242.0 Mb and chr22:50.78 Mb at half width, three windows whose rows once counted short (the last
# two now too complex for the page to summarize). The sweep prints each truth check's looseness.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
pinned() { node -p "JSON.stringify(require('$here/stack/package.json').dependencies['$1'])"; }
export PATH=$HOME/.local/node/bin:$PATH
core=$(pinned @jbrowse/bandage-core)
reader=$(pinned @gmod/gfa-tabix)
fold=$(pinned @jbrowse/graph-fold)
hubs=
folded=
while [ $# -gt 0 ]; do
  case $1 in
    --core) core="\"file:$(realpath "$2")\""; shift 2 ;;
    --reader) reader="\"file:$(realpath "$2")\""; shift 2 ;;
    --fold) fold="\"file:$(realpath "$2")\""; folded=", \"@jbrowse/graph-fold\": $fold"; shift 2 ;;
    --hubs) hubs=$(realpath "$2"); shift 2 ;;
    *) echo "usage: $0 [--core <tgz>] [--reader <tgz>] [--fold <tgz>] [--hubs <website dir>]" >&2; exit 2 ;;
  esac
done
local_walks=$HOME/work/walks8-gates/agents/claims-sweep/data/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz
[ -f "$local_walks" ] && export WALKS=${WALKS:-$local_walks}
# the fly page's walk file, ada's copy where it exists
fly_walks=/mnt/sdb/cdiesh/mc/fly-dm6-mc3/walks/fly-dm6-mc3.dm6.walks.gz
[ -f "$fly_walks" ] || fly_walks=https://jbrowse.org/demos/fly_pangenome/fly-dm6-mc3.dm6.walks.gz
# the Arabidopsis page's walk file, ada's copy where it exists
arabidopsis_walks=/mnt/sdb/cdiesh/mc/arabidopsis-tair10-mc/walks/arabidopsis-tair10-mc.TAIR10.walks.gz
[ -f "$arabidopsis_walks" ] || arabidopsis_walks=https://jbrowse.org/demos/arabidopsis_pangenome/arabidopsis-tair10-mc.TAIR10.walks.gz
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
  "pnpm": { "overrides": { "@gmod/gfa-tabix": $reader$folded } }
}
EOF
(cd "$work" && npx -y pnpm@10 install --package-import-method copy ${STORE:+--store-dir "$STORE"} > install.log 2>&1) || { cat "$work/install.log"; exit 1; }
routes=runs,cut,website
[ -n "$hubs" ] && routes=forms,graph
started=$(date +%s)
status=0
JB2HUBS=$hubs ROUTES=$routes WINDOWS=$here/gate-windows.jsonl node --max-old-space-size=6000 "$here/claims-sweep.mjs" "$work" 1 1000 "$work/gate.jsonl" > "$work/gate.log" 2>&1 || status=$?
# with --hubs, hand-built haplotypes that must hold (cases.mjs): pages the checker once called false and false
# pages the page once printed
if [ -n "$hubs" ]; then
  node "$here/cases.mjs" "$hubs" > "$work/cases.log" 2>&1 || status=1
  sed 's/^/cases: /' "$work/cases.log"
  # the fly page (HUBS_DATASET=fly) over its own walk file: its examples, and Cyp6g1 read wider, where the graph
  # leaves a gene unnamed
  fly_status=0
  HUBS_DATASET=fly WALKS=$fly_walks JB2HUBS=$hubs ROUTES=$routes WINDOWS=$here/gate-windows-fly.jsonl node --max-old-space-size=6000 "$here/claims-sweep.mjs" "$work" 1 1000 "$work/gate-fly.jsonl" > "$work/gate-fly.log" 2>&1 || fly_status=$?
  if grep -q 'HUBS_DATASET fly is no dataset with a walk file' "$work/gate-fly.log"; then
    fly_status=skipped
    rm -f "$work/gate-fly.jsonl"
    echo "fly: skipped, the page has no fly dataset with a walk file"
  else
    echo "fly: $(tail -1 "$work/gate-fly.log")"
    [ "$fly_status" = 0 ] || status=$fly_status
  fi
  # the Arabidopsis page (HUBS_DATASET=arabidopsis) over its own walk file: its examples, and RPP5, which it finds
  # too complex to summarize
  arabidopsis_status=0
  HUBS_DATASET=arabidopsis WALKS=$arabidopsis_walks JB2HUBS=$hubs ROUTES=$routes WINDOWS=$here/gate-windows-arabidopsis.jsonl node --max-old-space-size=6000 "$here/claims-sweep.mjs" "$work" 1 1000 "$work/gate-arabidopsis.jsonl" > "$work/gate-arabidopsis.log" 2>&1 || arabidopsis_status=$?
  if grep -q 'HUBS_DATASET arabidopsis is no dataset with a walk file' "$work/gate-arabidopsis.log"; then
    arabidopsis_status=skipped
    rm -f "$work/gate-arabidopsis.jsonl"
    echo "arabidopsis: skipped, the page has no arabidopsis dataset with a walk file"
  else
    echo "arabidopsis: $(tail -1 "$work/gate-arabidopsis.log")"
    [ "$arabidopsis_status" = 0 ] || status=$arabidopsis_status
  fi
fi
grep '^number-bearing templates\|^looseness ' "$work/gate.log" || true
tail -1 "$work/gate.log"
reds() { node "$here/summarize.mjs" "$1" | node -e 'const r = JSON.parse(require("fs").readFileSync(0, "utf8")); for (const s of r.surprises) console.log(s.key, s.edge + s.inside, JSON.stringify(r.failures.find(f => f.key === s.key)?.examples?.[0] ?? {}).slice(0, 300)); if (r.unlisted?.length) console.log("unlisted", r.unlisted.length); for (const u of r.unjudged ?? []) console.log("unjudged", u.check, u.template)'; }
[ "$status" = 0 ] || reds "$work/gate.jsonl" | sed 's/^/red: /'
[ ! -f "$work/gate-fly.jsonl" ] || [ "${fly_status:-0}" = 0 ] || [ "${fly_status:-0}" = skipped ] || reds "$work/gate-fly.jsonl" | sed 's/^/red on fly: /'
[ ! -f "$work/gate-arabidopsis.jsonl" ] || [ "${arabidopsis_status:-0}" = 0 ] || [ "${arabidopsis_status:-0}" = skipped ] || reds "$work/gate-arabidopsis.jsonl" | sed 's/^/red on arabidopsis: /'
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
plant() {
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
  gstm1=GRCh38#0#chr1:109680000-109715000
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
  # rows withheld: half chr16:14.93 Mb's haplotypes are aligned in no row, a third of AMY1's (its graph refused), and
  # a sixth of chr8:0.2 Mb's, in forms under minCarriers or left out of the reference row, beside a graph of 16 nodes;
  # KIR has rows and a graph of over 25 nodes beside them
  chr16=GRCh38#0#chr16:14932805-14952805
  kir=GRCh38#0#chr19:54750000-54840000
  amy1=GRCh38#0#chr1:103610000-103760000
  # GSTT1: eight rows, three of them a 2.2 kb inversion
  gstt1=GRCh38#0#chr22:23900000-24050000
  # rows refused with graphs withheld: SMN's draws 45 of 443 aligned, NPHP1's is one path drawing a quarter
  smn=GRCh38#0#chr5:70910000-70970000
  nphp1=GRCh38#0#chr2:110080000-110210000
  # FLNA: its allele card, and its 38 kb inversion's row
  flna=GRCh38#0#chrX:154340000-154440000
  plant nocaption nocaption graph off "$chr4" 'graph|fold|drawing:fold-scope'
  plant throw throw forms on "$chr4" 'forms|double|read:lost'
  # the page's text held to the walk file (hubsTruth.mjs), each plant on a window where its check holds
  page() { plant "$1" "$2" forms off "$3" "forms|page|page:$4"; }
  page ref98row ref98row "$chr2right" row-members
  page rowmember rowmember "$chr4" row-member
  page rowsizes rowsizes "$chr4" row-sizes
  page rowmore rowmore "$fcgr" row-name
  page floor floor "$chr4" floor
  page ruler ruler "$chr4" ruler
  page widenedfrom widenedfrom "$chr5wide" region-widened
  # abridgedcount and abridgedgroups wait for a window: every gate window whose graph abridges a walk folds to over
  # 25 nodes, where the page shows no graph
  plant genelength genelength forms off "$cfh" 'forms|page|page:gene-coverage'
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
  plant regionwide regionwide forms on "$chr2" 'forms|page|page:region-wide'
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
  # the first row exactly the haplotypes with no change of the floor or more
  page netonly netonly "$chr2pieces" first-row
  caseplant samelength samelength first-row
  caseplant halffloor halffloor row-change
  # a joined run is one change of its summed sides, drawn as the outline where its two written sizes are equal, and
  # alike changes at one place are apart where 50 bp or more lies between them, each drawn where its members make it
  page evenlook evenlook "$chr2right" row-look
  page swapmember swapmember "$gstm1" row-members
  page keyalways keyalways "$chr4" row-key-outline
  caseplant zeroname zeroname row-name
  page oneplace oneplace "$cyp2d6" row-place
  caseplant runningend runningend row-place
  caseplant jitter50 jitter50 row-members
  # every row drawn where there are at most COMPLETE_PANEL_SIZE
  caseplant capcliff capcliff rows-drawn
  # a place a haplotype passes twice has no call
  caseplant twicecalled twicecalled row-members
  # rows and graph withheld apart (complexOf). Rows refused where a tenth are in no row shown: the message missing at
  # UGT2B17 shifted left and at chr8:0.2 Mb, where only haplotypes its forms hold but its rows do not trip it, shown
  # at chr4, and rows beside it at chr16. Beside rows the graph is drawn unless refused, over 25 nodes or not (KIR):
  # rows withheld for its nodes, or the graph withheld. With rows refused, no graph the page asks for and must not
  # draw, refused (AMY1) or of 42 nodes (chr1:146.95 Mb), no row lit and no caption of lit threads (chr8:0.2 Mb), no
  # graph of one path (NPHP1, which also draws a quarter of its haplotypes, so one path alone is unplanted) or of
  # under nine tenths of those aligned (SMN), and no Multiway synteny link, pointer or allele card. The two gate
  # windows that draw a graph beside the message (chr8:0.2 Mb, chr22:50.79 Mb at half width) have every haplotype
  # read whole, so a graph drawing one not read whole (complexcut) is unplanted, and no gate window with rows is
  # refused by the graph, so the rows-with-no-graph case is unplanted
  page complexunplaced complexunplaced "$ugt2b17left" complex
  page complexforms complexforms "$chr8" complex
  page complexrare complexrare "$chr8" complex
  page complexeverywhere complexeverywhere "$chr4" complex
  page complexwithrows complexwithrows "$chr16" complex-rows
  page rowsnodes rowsnodes "$kir" rows-shown
  page rowsgraphnodes rowsgraphnodes "$kir" graph-refused
  page complexgraph complexgraph "$amy1" complex-graph
  page complexrefused complexrefused "$amy1" complex-graph
  page complexnodes complexnodes "$chr1" complex-graph
  page complexlit complexlit "$chr8" complex-lit
  page complexthreads complexthreads "$chr8" complex-alone
  page syntenylink syntenylink "$amy1" complex-link
  # AMY1 opened by name, where the page has lanes of its own there: a sentence of their caption changed
  ! grep -q 'Blue does not prove an inversion' "$hubs/src/pangenome/pangenomeLoci.ts" ||
    ASKED=AMY1 page ownwords ownwords "$amy1" complex-alone
  page pointer pointer "$amy1" removed
  page onepath onepath "$nphp1" complex-graph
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
  # beside a drawing that failed unrefused: rows shown as any rows, no buttons, no hint, and the error names no cause
  page unjudged unjudged "$chr4" graph-unlit
  page rowswait rowswait "$chr4" rows-shown
  page cutwording cutwording "$chr4" removed
  page cardsalone cardsalone "$ugt2b17left" complex-rows
  # the fly page, each plant on a window of gate-windows-fly.jsonl: its allele cards and their citations held to
  # their entries, the genes its graph names to the page's genes, and a cited allele's row to each member's own
  # change where the row draws it
  flygarnet=dm6#0#chrX:13720000-13745000
  flycyp6g1wide=dm6#0#chr2R:12172500-12202500
  fly() {
    local was=${WALKS-}
    export HUBS_DATASET=fly WALKS=$fly_walks
    plant "$1" "$2" forms off "$3" "forms|page|page:$4"
    unset HUBS_DATASET
    if [ -n "$was" ]; then export WALKS=$was; else unset WALKS; fi
  }
  if [ "$fly_status" != skipped ]; then
    fly flyalleletext alleletext "$flygarnet" allele-text
    fly citationyear citationyear "$flygarnet" allele-text
    fly genedouble genedouble "$flycyp6g1wide" gene-named
    fly allelemoved allelemoved "$flygarnet" row-place
  fi
  # the Arabidopsis page, on gate-windows-arabidopsis.jsonl's RPM1 and RPS5: its allele cards and citations held to
  # their entries. No row there names its allele (the walks make rpm1-null and the RPS5 deletion replacements, and a
  # walk page names only a pure loss), so allelemoved has no row to move
  arabidopsisrpm1=TAIR10#0#Chr3:2205000-2250000
  arabidopsisrps5=TAIR10#0#Chr1:4132000-4157000
  arabidopsis() {
    local was=${WALKS-}
    export HUBS_DATASET=arabidopsis WALKS=$arabidopsis_walks
    plant "$1" "$2" forms off "$3" "forms|page|page:$4"
    unset HUBS_DATASET
    if [ -n "$was" ]; then export WALKS=$was; else unset WALKS; fi
  }
  if [ "$arabidopsis_status" != skipped ]; then
    arabidopsis arabidopsisalleletext alleletext "$arabidopsisrpm1" allele-text
    arabidopsis arabidopsiscitationyear citationyear "$arabidopsisrps5" allele-text
  fi
else
  plain
fi
echo "claims gate: sweep exit $status over $(grep -c . "$here/gate-windows.jsonl") windows$([ -n "$hubs" ] && { [ "${fly_status:-0}" = skipped ] && echo ", fly's skipped" || echo " and $(grep -c . "$here/gate-windows-fly.jsonl") of fly's"; })$([ -n "$hubs" ] && { [ "${arabidopsis_status:-0}" = skipped ] && echo ", Arabidopsis's skipped" || echo " and $(grep -c . "$here/gate-windows-arabidopsis.jsonl") of Arabidopsis's"; }) on $routes in $(( $(date +%s) - started )) s; every plant red on its own check: $([ "$planted" = 1 ] && echo yes || echo no); files in $work"
[ "$status" = 0 ] && [ "$planted" = 1 ]

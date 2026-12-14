#!/bin/bash
# gate.sh [--core <tgz>] [--reader <tgz>] [--hubs <jb2hubs website dir>]: the claims sweep's fast gate. Installs the
# published stack (stack/package.json) with any packed tarball in place of its package, runs the sweep over the
# windows of gate-windows.jsonl, and then plants faults that must fail it, so a gate that cannot go red fails too.
# Plain: the plugin's two fold routes and panbandage's. --hubs: jb2hubs' rows and graph, read from that checkout
# (src/pangenome beside its node_modules), and every string its page shows or speaks as a template of templates.tsv
# (hubsPage.mjs), each number of it held to the walk file (hubsTruth.mjs). WALKS is the walk file (default ada's
# copy where it exists, else the hosted file). Exits 0 only when the sweep passes and every plant goes red on the
# check it targets (a plant red only elsewhere fails the gate). With --hubs it is red on jb2hubs main 0235109, on
# row-place at CYP2D6 (4 haplotypes inserting 14 kb at 42,134,095 drawn in the row of 38 inserting it 8 kb left) and
# on allele-carriers at GSTM1, and passes on its truth-1210 c3f3894, whose rows are each exactly the haplotypes whose
# own changes read as the row's name; the plants moved, figure, allele and noplace break that, and the gate holds it at
# chr7:73.08 Mb, chr2:242.0 Mb and chr22:50.78 Mb at half width, three windows whose rows once counted short. The
# sweep prints each truth check's looseness.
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
# with --hubs, hand-built haplotypes that must hold (cases.mjs): pages the checker once called false and false
# pages the page once printed
if [ -n "$hubs" ]; then
  node "$here/cases.mjs" "$hubs" > "$work/cases.log" 2>&1 || status=1
  sed 's/^/cases: /' "$work/cases.log"
fi
grep '^number-bearing templates\|^looseness ' "$work/gate.log" || true
tail -1 "$work/gate.log"
reds() { node "$here/summarize.mjs" "$1" | node -e 'const r = JSON.parse(require("fs").readFileSync(0, "utf8")); for (const s of r.surprises) console.log(s.key, s.edge + s.inside, JSON.stringify(r.failures.find(f => f.key === s.key)?.examples?.[0] ?? {}).slice(0, 300)); if (r.unlisted?.length) console.log("unlisted", r.unlisted.length); for (const u of r.unjudged ?? []) console.log("unjudged", u.check, u.template)'; }
[ "$status" = 0 ] || reds "$work/gate.jsonl" | sed 's/^/red: /'
window() { printf '{"kind":"window","i":0,"windowKind":"uniform","id":"%s","wide":"%s","belowBp":50,"lit":[],"record":null}\n' "$1" "${1##*:}"; }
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
  local got=0
  env "${env[@]}" JB2HUBS="$dir" ROUTES="$route" ZOOM="$zoom" WINDOWS="$work/plant-$name.windows.jsonl" node --max-old-space-size=6000 "$here/claims-sweep.mjs" "$work" 1 1 "$work/plant-$name.jsonl" > "$work/plant-$name.log" 2>&1 || got=$?
  local keys hit=
  keys=$(reds "$work/plant-$name.jsonl" | cut -d' ' -f1)
  for k in "$@"; do grep -qxF "$k" <<< "$keys" && hit=$k; done
  echo "plant $name: exit $got, red on ${hit:-none of $*}$( [ -n "$keys" ] && echo " (reds: $(tr '\n' ' ' <<< "$keys"))")"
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
  plant nocaption nocaption graph off "$chr4" 'graph|fold|drawing:fold-scope'
  plant throw throw forms on "$chr4" 'forms|double|read:lost'
  plant tooltip tooltip forms off "$chr4" unlisted
  # the page's text held to the walk file (hubsTruth.mjs), each plant on a window where its check holds
  page() { plant "$1" "$2" forms off "$3" "forms|page|page:$4"; }
  page ref98row ref98row "$chr8" row-members
  page ref98head ref98head "$chr8" headline-share
  page partlyaspast partlyaspast "$chr8" left-out
  page partlyname partlyname "$chr8" left-out
  page rowcount rowcount "$chr4" row-count
  page rowof rowof "$chr1half" row-of
  page rowshare rowshare "$chr1half" row-share
  page rowmember rowmember "$chr4" row-member
  page rowsizes rowsizes "$chr4" row-sizes
  page rowmore rowmore "$chr1" row-name
  page othercount othercount "$chr4" other
  page othershare othershare "$chr1half" other-share
  page leftoutcount leftoutcount "$chr8" left-out
  page leftoutshare leftoutshare "$chr8" left-out-share
  page saidinside saidinside "$chr5vcf" reading-under
  page nocallcount nocallcount "$chr1half" no-call
  page nocallshare nocallshare "$chr1half" no-call-share
  page nocalltotal nocalltotal "$chr1half" no-call-title
  page alltotal alltotal "$chr1half" all-haplotypes
  page notwholecount notwholecount "$chr1half" not-read-whole
  page notwholetitle notwholetitle "$chr1half" not-read-whole-title
  page headshare headshare "$chr1half" headline-share
  page headleftout headleftout "$chr8" headline-left-out
  page readplaced readplaced "$chr22" reading-placed
  page readall readall "$chr22" reading-compared
  page readall-under readall "$chr5vcf" reading-under
  page readapart saidpast "$chr5vcf" reading-apart
  page readnocall readnocall "$chr22" reading-no-call
  # chr2:242.06 Mb's half-width read, which the gate sweeps above, draws no map and says 8 are not read whole (the
  # read 25 kb left of it now draws a row of 8 that replace 1 kb by 58 bp)
  page readnotwhole readnotwhole GRCh38#0#chr2:242058877-242108877 reading-apart
  page readnamed readnamed "$chr5vcf" reading-named
  page readkind readkind "$chr5vcf" reading-named
  page readsize readsize "$chr5vcf" reading-named
  page rarereason rarereason "$chr5vcf" reading-apart
  page floor floor "$chr1half" floor
  page ruler ruler "$chr4" ruler
  page saidpartly saidpartly "$chr8" left-out-partly
  page widenedfrom widenedfrom "$chr5wide" region-widened
  plant abridgedcount abridgedcount forms off "$chr1" 'forms|page|page:abridged'
  plant genelength genelength forms off "$chr1" 'forms|page|page:gene-coverage'
  page abridgedgroups abridgedgroups "$chr1" abridged-groups
  page graphfloor graphfloor "$chr4" floor
  page graphfold graphfold "$chr4" graph-fold
  page rowsonly rowsonly "$chr1half" graph-rows-only
  page rarecompared rarecompared "$chr5vcf" reading-under
  # each row exactly the haplotypes whose own changes read as its name
  page moved moved "$chr1" row-members
  page figure figure "$chr4" row-name
  page allele allele "$cyp2d6" row-allele
  page noplace noplace "$fcgr" row-unique
  page rowdrawn rowdrawn "$chr4" row-drawn
  page rowsdrawn rowsdrawn "$chr1" rows-drawn
  page region region "$chr4" region
  plant regionwide regionwide forms on "$chr2" 'forms|page|page:region-wide'
  page placewords placewords "$fcgr" row-name
  page edgewords edgewords "$chr2" row-name
  page hoverwide hoverwide "$chr4" row-sizes
  page allelehover allelehover "$cyp2d6" row-sizes
  page allelecount allelecount "$cfh" allele-carriers
  page alleletext alleletext "$cfh" allele-text
  page allelejoint allelejoint "$gstm1" allele-carriers
  page smallpieces smallpieces "$pieces" row-reference-marks
  # chr7:73.08 Mb holds 5 not read whole, and 377 in its 28 kb deletion's row: without them, every share and "of M"
  # is of 5 fewer
  plant olddenominator olddenominator forms off "$chr7" 'forms|page|page:row-share' 'forms|page|page:row-of'
  # a change past an edge read whole by the page's second read, within its bound and sized as that read joins it
  caseplant edgenarrow edgenarrow row-name
  plant edgebound edgebound forms off "$chr2right" 'forms|page|page:row-members' 'forms|page|page:rows-drawn' 'forms|page|page:not-read-whole'
  # the allele card counts only this read's haplotypes, and none where some are not read whole
  page inpanel inpanel "$ugt2b17left" allele-text
  page unreadcard unreadcard "$gstm1" allele-unread
  caseplant cardpast cardpast allele-unread
  caseplant copyanywhere copyanywhere allele-carriers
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
  page evenlook evenlook "$chr1" row-look
  page swapmember swapmember "$gstm1" row-members
  page keyalways keyalways "$chr4" row-key-outline
  caseplant zeroname zeroname row-name
  page oneplace oneplace "$cyp2d6" row-place
  caseplant runningend runningend row-place
  caseplant jitter50 jitter50 row-members
  # every row drawn where there are at most COMPLETE_PANEL_SIZE
  caseplant capcliff capcliff rows-drawn
  # the allele card counts each owner by its departures: GSTM1's 82 under the deletion with its copy
  page cardparts cardparts "$gstm1" allele-carriers
  # GSTM1's card names a set by the allele's own words for it, never "alone" where runs join more
  page cardalone cardalone "$gstm1" allele-carriers
  # the reading sentence sets apart every haplotype with a change of the floor or more inside the window for it
  caseplant apartnet apartnet reading-apart
  # a place a haplotype passes twice has no call; one with no change is left out for a stretch most placed haplotypes
  # walk, read whole or not; one whose change lies where it has no call may be set apart for that place, no other
  caseplant twicecalled twicecalled row-members
  caseplant leftoutrows leftoutrows row-members
  caseplant insidepartly insidepartly reading-apart
else
  plain
fi
echo "claims gate: sweep exit $status over $(grep -c . "$here/gate-windows.jsonl") windows on $routes in $(( $(date +%s) - started )) s; every plant red on its own check: $([ "$planted" = 1 ] && echo yes || echo no); files in $work"
[ "$status" = 0 ] && [ "$planted" = 1 ]

#!/bin/bash
# build-hosted-graphs.sh <gfa-to-tabix binary> <out dir> [name[:part,part] ...]
#
# Builds what JBrowse's graph tracks read of each graph in hosted-graphs.tsv, with one
# binary, so that every hosted pangenome shows the same things the same way. The parts, all
# by default, in this order:
#   walks    <name>.<reference>.walks.gz, the haplotypes, drawn up close. A walk ends at a gap in
#            its assembly. A minigraph graph's walks are made by `from-gaf`, into <name>.walks.gfa.gz
#   bubbles  <name>.bubbles.bed.gz, the variability track
#   tier     <name>.fold10000.graph.bed.gz, drawn zoomed out: `fold --below 10000 --layout anchored
#            --drop-n-skips --straight-turns`, with --add for a name coarse-tier-lists/ has a list of. A minigraph
#            graph's is folded from the rGFA, without what `from-gaf` added to it for the walks: in
#            four of five species other assemblies of the same strains show that less often than
#            what the rGFA holds (agent-docs/todo/from-gaf-adds-changes-that-are-not-there.md)
# One binary builds them all: jb2hubs' `pnpm check-hosted-files` fails while pages read files of
# two versions. Several runs may share <out dir>, for graphs that build side by side.
#
# Each source is held to its sha256 first. A list goes through check-list-sources.py before
# its tier is built, a walk file through verify7.py, and a tier
# through check-tier-source.py, against its graph and list, check-tier-walks.py, against the
# walk file in <out dir>, check-tier-losses.py, which holds it to the tier its page shows now, check-list-ends.sh, which holds a list's ends to that walk file, and
# check-tier.sh, on the windows a track cuts. What a page of jbrowse.org reads goes through
# check-deletions.sh, which holds it to the variants we know. Each step has its log beside its
# output, and <name>.SHA256SUMS lists what came out. Exits 1 if a source differs, a build fails, or a check
# but check-tier.sh does. A window check-tier.sh fails is reported, not fatal: fly chr3R:20-22 Mb
# and chr2L:6-10 Mb (2 windows), tomato chr5:15-20 Mb and chr9:42-46 Mb (2 windows) cut a piece
# with no reference (agent-docs/todo/allele-spanning-cut-drawn-detached.md).
#
# Needs gfatools, bgzip and tabix for a graph with no `snarls`. BGZF bytes depend on the
# compressor, so a file bgzip writes can differ from the hosted one and hold the same rows.
set -uo pipefail
[ $# -ge 2 ] || { sed -n '2,3p' "$0" | cut -c3-; exit 2; }
bin=$(realpath "$1"); out=$(realpath -m "$2"); shift 2
here=$(cd "$(dirname "$0")" && pwd)
root=${GRAPHS_ROOT:-/mnt/sdb/cdiesh}
table=$here/hosted-graphs.tsv
mkdir -p "$out"
{ "$bin" --version; sha256sum < "$bin" | cut -d' ' -f1; } > "$out/builder.txt"

value() { awk -F'\t' -v name="$1" -v what="$2" -v col="$3" '$1 == name && $2 == what { print $col }' "$table"; }

# the path of a source of $name, once it is known to hold the recorded bytes
source_of() {
  local path recorded got
  path=$(value "$name" "$1" 3); recorded=$(value "$name" "$1" 4)
  [ -n "$path" ] || return 0
  got=$(sha256sum "$root/$path" | cut -d' ' -f1)
  [ "$got" = "$recorded" ] || { echo "$name: $root/$path has sha256 ${got:-none}, recorded $recorded" >&2; return 1; }
  echo "$root/$path"
}

# run <log> <command ...>: with its time and memory in the log
run() {
  local log=$out/$name.$1.log; shift
  /usr/bin/time -v "$@" > "$log" 2>&1 || { echo "$name: failed, $log" >&2; return 1; }
}

build_walks() {
  local lines gaps list made marks=() gafs=()
  made=$(source_of walk-file) || return 1
  if [ -n "$made" ]; then
    ln -sf "$made" "$walks" && ln -sf "$made.idx" "$walks.idx"
    echo "$name: its walk file is $made, not built here"
    return
  fi
  lines=$(source_of walk-graph) && gaps=$(source_of gaps) || return 1
  case $gaps in
    *.gfa.gz) run gaps "$bin" gaps "$gaps" -o "$out/$name.gaps.bed" || return 1; gaps=$out/$name.gaps.bed ;;
  esac
  [ -z "$gaps" ] || marks=(--gaps "$gaps")
  list=$here/hosted-graph-alignments/$name.sha256
  if [ -f "$list" ]; then
    (cd "$root" && sha256sum --check --quiet "$list") >&2 || return 1
    mapfile -t gafs < <(cut -c67- "$list" | sed "s|^|$root/|")
    lines=$out/$name.walks.gfa.gz
    run from-gaf "$bin" from-gaf "$graph" "${gafs[@]}" "${marks[@]}" -o "$lines" || return 1
  fi
  run walks "$bin" "${lines:-$graph}" --walks --refs "$reference" "${marks[@]}" -o "$out/$name" &&
    run verify7 python3 "$here/../docs/departures/scripts/verify7.py" "$walks"
}

build_bubbles() {
  local snarls bed=$out/$name.bubbles.bed.gz
  snarls=$(source_of snarls) || return 1
  if [ -n "$snarls" ]; then
    run bubbles "$bin" bubbles --snarls "$snarls" -o "$out/$name"
  else
    gfatools version > "$out/$name.bubbles.log"
    gzip -dc "$graph" | gfatools bubble - 2>> "$out/$name.bubbles.log" | LC_ALL=C sort -k1,1 -k2,2n | bgzip > "$bed" &&
      tabix -f -p bed "$bed"
  fi
}

build_tier() {
  local tier=$out/$name.fold10000 edits=(--drop-n-skips --straight-turns) opts=() index=() gaps=() list n
  [ -s "$walks" ] || { echo "$name: the tier is held to its walk file, and $walks is not there" >&2; return 1; }
  list=$here/coarse-tier-lists/$name.tsv
  if [ -f "$list" ]; then
    edits+=(--add "$list")
    run check-list-sources "$here/check-list-sources.py" "$list" || return 1
  fi
  # a plain GFA's coordinates come from its own index, the contig-layout one it is
  # published with, read a group of sequences at a time
  n=$(value "$name" index 3)
  [ -z "$n" ] || { opts=(--reference "$reference"); index=(--index "$root/$n"); }
  n=$(value "$name" n-runs 3)
  [ -z "$n" ] || gaps=(--gaps "$here/assembly-gaps/$n.tsv")
  run fold "$bin" fold "$graph" --below 10000 "${opts[@]}" --layout anchored "${edits[@]}" -o "$tier" &&
    run check-tier-source "$here/check-tier-source.py" "$tier.graph.bed.gz" "$graph" --below 10000 "${edits[@]}" "${index[@]}" &&
    run events "$bin" events "$walks" -o "$out/$name" &&
    run check-tier-walks "$here/check-tier-walks.py" "$tier.graph.bed.gz" "$out/$name.events.gz" --below 10000 \
      "${gaps[@]}" --most-missing "$(value "$name" lacks 3)" --out "$out/$name.missing.tsv" || return 1
  check_losses || return 1
  [ ! -f "$list" ] || run check-list-ends "$here/check-list-ends.sh" "$list" "$walks" || return 1
  "$here/check-tier.sh" "$tier.graph.bed.gz" "$graph" "${opts[@]}" --out "$out/$name.check-tier.jsonl" \
    > "$out/$name.check-tier.log" 2>&1
  echo "$name: check-tier exit $?, $out/$name.check-tier.log"
}

# holds the tier to the one its page shows now: no deletion that a haplotype carries may go
check_losses() {
  local page live listed=()
  page=$(value "$name" page 3)
  [ -n "$page" ] || { echo "$name: no page shows a tier of it, so nothing to hold this one to"; return; }
  # the page's address, as check-deletions.mjs has it
  page=$(sed -n "s/^  $page: '\([^']*\)',$/\1/p" "$here/check-deletions.mjs")
  live=$(curl -fsS "https://jbrowse.org/pangenome/$page/config.json" | grep -oE 'https://[^" ]*fold10000' | head -1)
  [ -n "$live" ] && curl -fsS -o "$out/$name.live.graph.bed.gz" "$live.graph.bed.gz" || return 1
  [ ! -f "$list" ] || listed=(--add "$list")
  run check-tier-losses "$here/check-tier-losses.py" "$out/$name.live.graph.bed.gz" "$tier.graph.bed.gz" "$out/$name.events.gz" \
    --below 10000 "${gaps[@]}" "${listed[@]}" --walks "$walks" --out "$out/$name.losses.tsv"
}

check_known_variants() {
  local page files=()
  page=$(value "$name" page 3)
  [ ! -f "$walks" ] || files+=(--walks "$walks")
  [ ! -f "$out/$name.fold10000.graph.bed.gz" ] || files+=(--tier "$out/$name.fold10000")
  [ ! -f "$out/$name.bubbles.bed.gz" ] || files+=(--bubbles "$out/$name.bubbles.bed.gz")
  [ -z "$page" ] || run known-variants "$here/check-deletions.sh" --known --name "$page" "${files[@]}"
}

[ $# -gt 0 ] || mapfile -t all < <(awk -F'\t' '$2 == "reference" { print $1 }' "$table")
status=0
for asked in "${@:-${all[@]}}"; do
  name=${asked%%:*} parts=walks,bubbles,tier
  [[ $asked != *:* ]] || parts=${asked#*:}
  reference=$(value "$name" reference 3)
  [ -n "$reference" ] || { echo "$name: not in $table" >&2; status=1; continue; }
  graph=$(source_of graph) || { status=1; continue; }
  walks=$out/$name.$reference.walks.gz
  for part in ${parts//,/ }; do
    if "build_$part"; then echo "$name: $part built"; else echo "$name: $part FAILED"; status=1; break; fi
  done
  check_known_variants || { echo "$name: a known variant is drawn wrong"; status=1; }
  (cd "$out" && sha256sum "$name".*.gz "$name".*.tbi "$name".*.idx "$name".*.bed 2> /dev/null > "$name.SHA256SUMS")
done
exit $status

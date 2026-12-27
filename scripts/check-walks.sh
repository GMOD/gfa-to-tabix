#!/usr/bin/env bash
# Shows the file checks fail on the broken files of broken.sh; runs
# check-dialect.sh on the GFAs of docs/walks-container/dialect; builds every
# walk fixture under four option sets, and some under options of their
# own, and runs on each file the release checks (verify7.py), the claims
# checks (claims7.py --own, whole and by claims7-seqs.sh a sequence at a
# time, which must check the same claims), the audit (audit7.py, given the fixture), the
# blocks rows expanded against their tiles' ref rows (expand7.py), the
# reader written from the spec alone (spec8.py), walks-truth.py's rebuild
# of every line against the GFA and, on a file that states revisited:i:0,
# the events writer and check-events.py's recomputation of its rows; runs
# broken-events.sh, which must see check-events.py fail each planted fault,
# and events-fuzz.sh over seeds 1 to $EVENTS_SEEDS (100 by default), which
# compares random GFAs' events files with rows computed from the GFA alone;
# runs coarse-fuzz.sh over seeds 1 to $COARSE_SEEDS (15 by default), which
# holds random GFAs' coarse files to their walk files;
# runs them too on files that use the
# format's room for additions, a tag on every row and on the #walks line, a
# unit of an unknown kind, an unknown header line and each legal variant of
# repack.py, tag-hole on a file with #hole lines too, and on one without the #walks line's graph:Z: and leftout:i:,
# which walks-truth.py's rebuild alone must fail, on a file whose reference is one haplotype of its #reference
# sample, the sample's other haplotype in walk rows, and
# on a file where a gzip member cut inside a row begins `#unit<TAB>`, all
# of which must pass; then fuzz7.sh's batch of seeds 1 to $SEEDS (6 by
# default). Each check fails by its exit status. Exits 1 on any failure,
# naming it.
# Usage: scripts/check-walks.sh target/release/gfa-to-tabix
set -u
REPO=$(cd "$(dirname "$0")/.." && pwd)
B=$(readlink -f "${1:?the gfa-to-tabix binary}")
S=$REPO/docs/departures/scripts
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
failed=0
bash "$S/broken.sh" || failed=1
bash "$REPO/scripts/events-fuzz.sh" "$B" 1 "${EVENTS_SEEDS:-100}" > "$dir/events-fuzz.log" 2>&1 ||
  { grep -v '^events-fuzz: [0-9]* events files agree' "$dir/events-fuzz.log"; failed=1; }
bash "$REPO/scripts/broken-events.sh" "$B" > "$dir/broken-events.log" 2>&1 ||
  { grep -v ' fails: \| refuses a ' "$dir/broken-events.log"; failed=1; }
bash "$REPO/scripts/coarse-fuzz.sh" "$B" 1 "${COARSE_SEEDS:-15}" > "$dir/coarse-fuzz.log" 2>&1 ||
  { grep -v '^coarse-fuzz: [0-9]* coarse files checked' "$dir/coarse-fuzz.log"; failed=1; }
bash "$REPO/scripts/check-dialect.sh" "$B" || failed=1
# runs the six checks on walk file $2, built from the GFA $3, all but
# walks-truth.py's rebuild where $4 is `norebuild`
checks() {
  local label=$1 f=$2 gfa=$3 out seqs
  out=$(python3 -I "$S/verify7.py" "$f" 2>&1) || { echo "$label: $out"; failed=1; }
  out=$(python3 -I "$S/claims7.py" "$f" --own 2>&1) ||
    { echo "$label:"; echo "$out" | grep -vE '^0'$'\t'; failed=1; }
  seqs=$(bash "$S/claims7-seqs.sh" "$f" --own 2>&1) ||
    { echo "$label, a sequence at a time:"; echo "$seqs" | grep -vE '^0'$'\t'; failed=1; }
  [ "$(grep -E '^[0-9]+'$'\t' <<< "$out" | sort)" = "$(grep -E '^[0-9]+'$'\t' <<< "$seqs" | sort)" ] ||
    { echo "$label: claims7 checks other claims a sequence at a time than on the whole file"; failed=1; }
  out=$(python3 -I "$S/audit7.py" "$f" --gfa "$gfa" --window 64 --point 16 2>&1) ||
    { echo "$label:"; echo "$out" | sed -n '/^audit7: /,$p'; echo "$out" | grep -E 'Traceback|Error'; failed=1; }
  out=$(python3 -I "$S/expand7.py" "$f" 2>&1) || { echo "$label: $out"; failed=1; }
  out=$(python3 -I "$S/spec8.py" "$f" 2>&1) ||
    { echo "$label: spec8:"; echo "$out" | sed -n '/^== disagreed ==/,$p'; echo "$out" | grep -E 'Traceback|Error|^spec8'; failed=1; }
  [ "${4:-}" = norebuild ] ||
    out=$(python3 -I "$REPO/scripts/walks-truth.py" rebuild "$f" "$gfa" 2>&1) || { echo "$label: $out"; failed=1; }
  if gzip -dc "$f" | head -1 | grep -q $'\trevisited:i:0\(\t\|$\)'; then
    if out=$("$B" events "$f" -o "$dir/events" 2>&1); then
      out=$(python3 -I "$REPO/scripts/check-events.py" "$f" "$dir/events.events.gz" --procs 2 2>&1) ||
        { echo "$label: check-events:"; echo "$out"; failed=1; }
    else
      echo "$label: events: $out"; failed=1
    fi
    rm -f "$dir"/events.events.gz*
  fi
}
check() {
  local gfa=$1 refs=$2 label="$1 ${*:3}"
  if ! "$B" "$REPO/tests/data/$gfa" --walks --refs "$refs" "${@:3}" -o "$dir/o" > "$dir/log" 2>&1; then
    echo "$label: BUILD $(tail -1 "$dir/log")"; failed=1; return
  fi
  for r in ${refs//,/ }; do
    checks "$label $r" "$dir/o.$r.walks.gz" "$REPO/tests/data/$gfa"
  done
  rm -f "$dir"/o.*
}
# a file of broken/follow.gfa changed by corrupt.py in a way the format allows, which must pass
addition() {
  local label="addition $1"
  if python3 -I "$S/broken/corrupt.py" "$dir/follow.R.walks.gz" "$dir/addition.walks.gz" "${@:2}" > "$dir/log" 2>&1; then
    checks "$label" "$dir/addition.walks.gz" "$S/broken/follow.gfa"
  else
    echo "$label: $(tail -1 "$dir/log")"; failed=1
  fi
}
for f in "walks-two-refs.gfa GRCh38,Q" "walks-two-refs-p.gfa GRCh38,Q" "walks-repeat.gfa R" "walks-loop.gfa R" \
         "walks-records.gfa R" "walks-contig-ends.gfa R" "walks-skip.gfa R,Q" "walks-sequences.gfa R" \
         "walks-long-jump.gfa R" "walks-occurrences.gfa R"; do
  read -r gfa refs <<< "$f"
  for opts in "--tile 10" "--tile 7 --stay 0" "--tile 10 --abridge-bytes 1" "--tile 1000 --abridge-steps 1"; do
    read -r -a args <<< "$opts"
    check "$gfa" "$refs" "${args[@]}"
  done
done
check walks-abridge-bytes.gfa R --tile 100 --abridge-bytes 600
check walks-sequences.gfa R --tile 10 --sequences
if "$B" "$S/broken/follow.gfa" --walks --refs R --tile 100 --sequences --abridge-bytes 1 -o "$dir/follow" > "$dir/log" 2>&1; then
  addition tags --tag zz:i:1
  addition unit-kind $'#unit\tR#0#c\t0\t36\ttable\t.\n' $'#unit\tR#0#c\t0\t36\tfuture\tx\nR#0#c\t0\t36\tfuture\tanything\n#unit\tR#0#c\t0\t36\ttable\t.\n'
  addition header-line $'#reference\tR\n' $'#reference\tR\n#future\tx\n'
  stated=$(gzip -dc "$dir/follow.R.walks.gz" | head -1 | grep -o $'\tgraph:Z:[0-9a-f]*\tleftout:i:[0-9]*')
  if python3 -I "$S/broken/corrupt.py" "$dir/follow.R.walks.gz" "$dir/untagged.walks.gz" "$stated" '' > "$dir/log" 2>&1; then
    checks "without graph:Z: and leftout:i:" "$dir/untagged.walks.gz" "$S/broken/follow.gfa" norebuild
    python3 -I "$REPO/scripts/walks-truth.py" rebuild "$dir/untagged.walks.gz" "$S/broken/follow.gfa" > /dev/null 2>&1 &&
      { echo "without graph:Z: and leftout:i:: walks-truth.py rebuild passes it"; failed=1; }
  else
    echo "without graph:Z: and leftout:i:: $(tail -1 "$dir/log")"; failed=1
  fi
  mapfile -t legal < <(python3 -I "$S/repack.py" --legal)
  if python3 -I "$S/repack.py" "$dir/follow.R.walks.gz" "$dir/repack" "${legal[@]}" > "$dir/log" 2>&1; then
    for v in "${legal[@]}"; do
      [ -e "$dir/repack/$v/f.walks.gz" ] && checks "addition $v" "$dir/repack/$v/f.walks.gz" "$S/broken/follow.gfa"
    done
  else
    echo "repack.py: $(tail -1 "$dir/log")"; failed=1
  fi
else
  echo "broken/follow.gfa: BUILD $(tail -1 "$dir/log")"; failed=1
fi
# repack.py's tag-hole on a file with #hole lines, which follow.gfa's lacks
holed=$REPO/tests/data/walks-sequences.gfa
if "$B" "$holed" --walks --refs R --tile 10 -o "$dir/holed" > "$dir/log" 2>&1 &&
   python3 -I "$S/repack.py" "$dir/holed.R.walks.gz" "$dir/repack-holed" tag-hole > "$dir/log" 2>&1 &&
   [ -e "$dir/repack-holed/tag-hole/f.walks.gz" ]; then
  checks "addition tag-hole" "$dir/repack-holed/tag-hole/f.walks.gz" "$holed"
else
  echo "tag-hole on walks-sequences.gfa: $(tail -1 "$dir/log")"; failed=1
fi
# a file whose reference is one haplotype of its #reference sample: broken/hapref.gfa with HG002's haplotype 2
# built under a stand-in sample, so that HG002#1 alone has ref rows, then named HG002#2 again in every row
sed $'s/^W\tHG002\t2\t/W\tHG002z\t2\t/' "$S/broken/hapref.gfa" > "$dir/hapref-standin.gfa"
for opts in "--tile 10" "--tile 10 --abridge-bytes 1"; do
  read -r -a args <<< "$opts"
  if "$B" "$dir/hapref-standin.gfa" --walks --refs HG002 "${args[@]}" -o "$dir/hapref" > "$dir/log" 2>&1 &&
     python3 -I "$S/broken/corrupt.py" "$dir/hapref.HG002.walks.gz" "$dir/hapref-one.walks.gz" --all 'HG002z#2' 'HG002#2' > "$dir/log" 2>&1; then
    checks "one haplotype of the #reference sample $opts" "$dir/hapref-one.walks.gz" "$S/broken/hapref.gfa"
  else
    echo "one haplotype of the #reference sample $opts: $(tail -1 "$dir/log")"; failed=1
  fi
done
# a reference contig named `unit` and rows enough that a gzip member, cut every 0xff00 bytes, begins `#unit<TAB>`
{
  printf 'H\tVN:Z:1.1\nS\t1\tACGT\nS\t2\tACGT\nL\t1\t+\t2\t+\t0M\nW\tR\t0\tunit\t0\t8\t>1>2\n'
  printf 'W\tA%s\t1\tc\t0\t8\t>1>2\n' aaaaaaaaaaaaaaaaaaaaaa
  for i in $(seq 0 1699); do printf 'W\tH%05d\t1\tc\t0\t8\t>1>2\n' "$i"; done
} > "$dir/unitname.gfa"
if "$B" "$dir/unitname.gfa" --walks --refs R --tile 100000 -o "$dir/unitname" > "$dir/log" 2>&1; then
  checks "a contig named unit" "$dir/unitname.R.walks.gz" "$dir/unitname.gfa"
  python3 -I "$S/verify7.py" "$dir/unitname.R.walks.gz" 2>&1 | grep -q '"members_cut_before_unit_text": [1-9]' ||
    { echo "a contig named unit: no gzip member of its file begins #unit<TAB> inside a row any more; pad its GFA until one does"; failed=1; }
else
  echo "a contig named unit: BUILD $(tail -1 "$dir/log")"; failed=1
fi
FUZZ_DIR=$dir/fuzz GFA_TO_TABIX=$B bash "$S/fuzz7.sh" 1 "${SEEDS:-6}" || failed=1
exit $failed

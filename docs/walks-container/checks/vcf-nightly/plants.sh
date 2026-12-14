#!/bin/bash
# plants.sh <work dir> [version]: proves vcf-nightly.mjs fails when broken. Plants each fault of plant.sh on
# @gmod/gfa-tabix [version] (default the latest on npm), runs the check against expected.tsv and holds each to go
# red on its own class; novcf reads a VCF that is not there, whose windows must go red on their record counts;
# then runs the unpatched reader, which must be green. Prints one line per plant and exits 1
# where a plant stays green, goes red on no row of its class, or the clean run is red.
set -u
work=$1
version=${2:-}
here=$(cd "$(dirname "$0")" && pwd)
export PATH=$HOME/.local/node/bin:$PATH
[ -n "$version" ] || version=$(npm view @gmod/gfa-tabix version)
mkdir -p "$work"
failed=0
while IFS=$'\t' read -r fault class; do
  dir=$work/$fault
  vcf=$VCF
  [ "$fault" = novcf ] && vcf=$work/no.vcf.gz
  bash "$here/plant.sh" "$dir/stack" "${fault/novcf/clean}" "$version" > "$dir.plant.log" 2>&1 || { echo "$fault: plant did not apply"; failed=1; continue; }
  VCF=$vcf EXPECTED=$here/expected.tsv bash "$here/run.sh" "$dir/stack" "$here/windows.tsv" "$dir" > "$dir.log" 2>&1
  status=$?
  rows=$(sed -n "s/^unexpected calls \(.*\)/\1/p" "$dir/summary.txt")
  if [ "$class" = none ]; then
    [ $status = 0 ] && echo "$fault: green, as it must be" || { echo "$fault: red: $rows"; failed=1; }
  elif [ $status = 1 ] && echo "$rows" | grep -q "[(, ]$class [0-9]"; then
    echo "$fault: red on $class: $rows"
  else
    echo "$fault: NOT red on $class (exit $status): $rows"
    failed=1
  fi
done <<EOF
reader@13.4.0	reader-empty
dropwalks	reader-empty
shift	different
swap	wrong-haplotype
dropsv	missing
netoff	different
jump	different
unloaded	reader-empty
strands	twice-different
novcf	records
clean	none
EOF
exit $failed

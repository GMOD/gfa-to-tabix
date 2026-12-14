#!/usr/bin/env bash
# After prepare.sh, on ada: index HPRC v2.1 Minigraph-Cactus chr22 and HPRC release 2 pggb chrY with gfaidx and with gfa-to-tabix, each step once the 1-minute load is under MAX_LOAD (3): time, peak memory, the cores other processes kept busy during the step and file sizes into results/
# With REBUILD=1, after times.sh: only build.tsv is remade, from the same steps writing into tmp/rebuild, whose sizes go to tmp/rebuild.sizes.tsv to compare with results/sizes.tsv
set -uo pipefail
cd ~/work/gfaidx-compare
IN=$PWD/in
G=$PWD/dl/gfaidx-v2.3.2-linux-x86_64/gfaidx
T=$PWD/src/target/release/gfa-to-tabix
R=$PWD/results
THREADS=8
MAX_LOAD=${MAX_LOAD:-3}
if [ "${REBUILD:-}" = 1 ]; then
  O=tmp/rebuild
  rm -rf tmp
  mkdir -p $O
  mv $R/build.tsv $R/build.first.tsv
else
  O=out
  rm -rf out tmp $R
  mkdir -p out tmp $R
{
  echo "gfaidx $($G --version 2>&1 | head -1 | sed 's/.* //'), the release's Linux x86-64 binary (sha256 $(sha256sum dl/gfaidx.tar.gz | cut -c1-16)), with index_gfa --threads $THREADS"
  echo "$($T --version) at commit $(cat gfa-to-tabix.commit)"
  echo "$(nproc) cores and $(free -g | awk 'NR==2{print $2}') GB of memory"
} > $R/versions.txt
fi

printf 'graph\ttool\tstep\tseconds\tpeak_kb\tstatus\tother_cores\n' > $R/build.tsv
busy() { awk '/^cpu /{print $2+$3+$4+$7+$8+$9}' /proc/stat; }
run() {
  graph=$1 tool=$2 step=$3 cap=$4
  shift 4
  while [ "$(cut -d' ' -f1 /proc/loadavg | cut -d. -f1)" -ge $MAX_LOAD ]; do sleep 60; done
  before=$(busy)
  systemd-run --user --scope -q -p MemoryMax=$cap -p MemorySwapMax=0 \
    nice -n 10 /usr/bin/time -f '%e\t%M\t%U\t%S' -o tmp/time.txt "$@" > "$R/$graph.$tool.$step.log" 2>&1
  status=$?
  after=$(busy)
  tail -1 tmp/time.txt | awk -v g="$graph" -v t="$tool" -v s="$step" -v st="$status" -v b="$before" -v a="$after" -v hz="$(getconf CLK_TCK)" -F '\t' \
    '{printf "%s\t%s\t%s\t%s\t%s\t%s\t%.2f\n", g, t, s, $1, $2, st, ((a - b) / hz - $3 - $4) / $1}' >> $R/build.tsv
}

for g in mc22 pggbY; do
  gz=$O/$g.gfaidx.gfa.gz
  run $g gfaidx index_gfa 24G $G index_gfa $IN/$g.gfa $gz --threads $THREADS --tmp_dir tmp --progress_every 0
  if [ $g = mc22 ]; then
    run $g gfaidx index_coordinates 24G $G index_coordinates $gz $gz.cdx --reference GRCh38 --progress_every 0
  else
    $G get_path $gz --print_path_names | awk -F '\t' '$1 == "P" && $2 ~ /^GRCh38#/' > tmp/$g.reference_paths.tsv
    run $g gfaidx index_coordinates 24G $G index_coordinates $gz $gz.cdx --path_names_file tmp/$g.reference_paths.tsv --progress_every 0
  fi
  cp $gz.params $R/$g.gfaidx.params.json
  run $g gfa-to-tabix walks 24G $T $IN/$g.gfa --walks --refs GRCh38 -o $O/$g
  run $g gfa-to-tabix walks-sequences 32G $T $IN/$g.gfa --walks --refs GRCh38 --sequences -o $O/$g.seq
  run $g gfa-to-tabix index 48G $T $IN/$g.gfa --reference GRCh38 -o $O/$g
done

if [ "${REBUILD:-}" = 1 ]; then
  sizes=tmp/rebuild.sizes.tsv
else
  sizes=$R/sizes.tsv
fi
printf 'file\tbytes\n' > $sizes
stat --printf '%n\t%s\n' $O/* | sed "s|^$O/||" | sort >> $sizes
echo done > ${REBUILD:+re}build.done

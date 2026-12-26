#!/bin/bash
# host2.sh <name>... : the tiers to host from host-684b/src's own code, lists and table, one graph at a time, as scripts/build-hosted-graphs.sh folds them
cd ~/claude-scratch/one-recipe-c; O=host-684b; mkdir -p $O/logs; G=v2/graphs; L=$O/src/scripts/coarse-tier-lists; B=$O/gtt; T=$O/src/scripts/hosted-graphs.tsv
have() { until [ "$(free -g | awk 'NR==2{print $7}')" -ge $1 ]; do sleep 20; done; }
for n in "$@"; do ref=$(awk -F'\t' -v n=$n '$1==n&&$2=="reference"{print $3}' $T); idx=$(awk -F'\t' -v n=$n '$1==n&&$2=="index"{print $3}' $T); o=(--drop-n-skips --straight-turns)
  [ -n "$idx" ] && o=(--reference $ref "${o[@]}"); [ -f $L/$n.tsv ] && o+=(--add $L/$n.tsv)
  [ "$(awk -F'\t' -v n=$n '$1==n&&$2=="graph"{print $4}' $T)" = "$(sha256sum < $G/$n.gfa.gz | cut -d' ' -f1)" ] || { echo "$n: another graph than hosted-graphs.tsv records"; continue; }
  cap=(); case $n in dog*) have 72; cap=(systemd-run --user --scope -q -p MemoryMax=66G -p MemorySwapMax=0);; rice*) have 45;; arab*) have 25;; esac
  l=$O/logs/$n.log; "${cap[@]}" /usr/bin/time -v nice $B fold $G/$n.gfa.gz --below 10000 --layout anchored "${o[@]}" -o $O/$n.fold10000 > $l 2>&1; r=$?
  echo "$(date +%H:%M) $n exit $r $(awk '/Maximum/{printf "%.1f GB ",$6/1e6} /Elapsed/{print $NF}' $l | tr '\n' ' ') $(stat -c %s $O/$n.fold10000.graph.bed.gz) bytes ${o[*]}"; done

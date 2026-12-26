#!/bin/bash
# chk.sh <checker> <folder of tiers> <tag> <name>... : check.sh with a checker of its own, its log and let-go under the tag
cd ~/claude-scratch/one-recipe-c; C=$1; d=$2; tag=$3; shift 3
for n in "$@"; do L=host-684/src/scripts/coarse-tier-lists; add=(); [ -f $L/$n.tsv ] && add=(--add $L/$n.tsv); idx=(); [ -s finidx/$n.graph.bed.gz.tbi ] && idx=(--index finidx/$n.graph.bed.gz)
  /usr/bin/time -v nice python3 $C $d/$n.fold10000.graph.bed.gz v2/graphs/$n.gfa.gz --below 10000 --drop-n-skips --straight-turns --let-go $d/$n.$tag.let-go "${add[@]}" "${idx[@]}" --jobs ${JOBS:-2} > $d/$n.$tag.log 2>&1
  echo "$n $tag exit $(awk '/Exit status/{print $NF}' $d/$n.$tag.log) $(awk '/Elapsed/{printf "%s ",$NF} /Maximum/{printf "%.1f GB",$6/1e6}' $d/$n.$tag.log)"; grep -vE "^\s+[A-Z]|^$" $d/$n.$tag.log | cut -c1-1500; done

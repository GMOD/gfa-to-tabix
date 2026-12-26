#!/bin/bash
# judge.sh <name>... : each tier of host-684b held to its page's tier by the walks, and to its graph by the source check
cd ~/claude-scratch/one-recipe-c; O=host-684b; S=$O/src/scripts; H=~/claude-scratch/claims-4021/walks
declare -A X=([hprc-v2.1-mc-grch38]=human:hg38:joined [mouse-mm39-minigraph]=mouse:mm39:joined [bovine-arsucd12-minigraph]=cattle:cattle:joined [tomato-microtom-minigraph]=tomato:tomato:joined [fly-dm6-mc3]=fly:dm6:gapmarks [arabidopsis-tair10-mc]=arabidopsis:arabidopsis:gapmarks [rice-agis1-mc]=rice:rice:gapmarks [dog-canfam4-mc]=dog:dog:gapmarks)
for n in "$@"; do IFS=: read s g k <<< "${X[$n]}"; ad=(); [ -f $S/coarse-tier-lists/$n.tsv ] && ad=(--add $S/coarse-tier-lists/$n.tsv); gg=(); [ -s v2/sc/assembly-gaps/$g.tsv ] && gg=(--gaps v2/sc/assembly-gaps/$g.tsv); idx=(); [ -s finidx/$n.graph.bed.gz.tbi ] && idx=(--index finidx/$n.graph.bed.gz)
  w=$(ls $H/$n.*walks.gz v2/ev/$s.walks.gz 2>/dev/null | head -1); [ -n "$w" ] && gw=(--walks $w) || gw=()
  /usr/bin/time -v nice python3 $S/check-tier-source.py $O/$n.fold10000.graph.bed.gz v2/graphs/$n.gfa.gz --below 10000 --drop-n-skips --straight-turns --let-go $O/$n.let-go "${ad[@]}" "${idx[@]}" --jobs ${JOBS:-3} > $O/logs/$n.source.log 2>&1; r=$?
  python3 $S/check-tier-losses.py v2/live/$n.$k.fold10000.graph.bed.gz $O/$n.fold10000.graph.bed.gz v2/ev/$s.events.gz --below 10000 "${gg[@]}" "${ad[@]}" "${gw[@]}" --let-go $O/$n.let-go --out $O/$n.losses.tsv > $O/logs/$n.losses.log 2>&1; q=$?
  echo "== $n source exit $r losses exit $q"; grep -vE "^\s+[A-Z]|^$" $O/logs/$n.source.log | cut -c1-900; cut -c1-300 $O/logs/$n.losses.log; (cd v2; for t in live/$n.$k.fold10000.graph.bed.gz ../$O/$n.fold10000.graph.bed.gz; do bash loops.sh $t | cut -c1-200; done); done

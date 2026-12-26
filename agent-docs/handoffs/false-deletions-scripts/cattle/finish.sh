#!/bin/bash
# after v6/judged.tsv is there: the cut, the walk file by the 6.8.3 release, verify7, the events, the sample from the FASTAs
set -u; cd ~/claude-scratch/one-recipe/a/cattle/v6; mkdir -p d new
for f in gaps.fasta.bed joins.tsv; do ln -sf $(readlink -f ../v3/d/$f) d/; done; ln -sfn $(readlink -f ../placed/paf) d/paf; ln -sf ../judged.tsv d/judged.tsv
for i in $(seq 29); do ln -sf $(readlink -f ../placed/ref.chr$i.fa) d/; done
R=../rel683/gfa-to-tabix-x86_64-unknown-linux-musl/gfa-to-tabix; [ "$($R --version)" = "gfa-to-tabix 6.8.3" ] || exit 1
python3 ../final/cut.py ../walks.gfa.gz d || exit 1
bgzip -@4 -c d/walks.gfa > d/walks.gfa.gz && rm d/walks.gfa
$R d/walks.gfa.gz --walks --refs bosTau9 --gaps d/gaps.walks.bed -o new/bovine-arsucd12-minigraph > new/walks.log 2>&1; echo "walks exit $?"; tail -3 new/walks.log
python3 ../g2t/docs/departures/scripts/verify7.py new/bovine-arsucd12-minigraph.bosTau9.walks.gz > new/verify7.out 2>&1; echo "verify7 exit $?"; cut -c1-200 new/verify7.out
$R events new/bovine-arsucd12-minigraph.bosTau9.walks.gz -o new/ev > new/ev.log 2>&1; tail -1 new/ev.log
sha256sum new/*.walks.gz* d/gaps.walks.bed d/walks.gfa.gz
python3 ../final/sample.py ../old/ev.events.gz new/ev.events.gz 20 > s40.tsv
for x in ../???.fa; do ln -sf $x $x.fai .; done
nice ../v3/venv/bin/python ../final/look.py d s40.tsv > s40.out 2>&1; echo done

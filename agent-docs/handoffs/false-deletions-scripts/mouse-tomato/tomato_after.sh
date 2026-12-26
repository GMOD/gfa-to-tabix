cd ~/claude-scratch/one-recipe/b
N=tomato-microtom-chr8-pilot; O=/mnt/sdb/cdiesh/mc/$N
until grep -q '^exit=' $N.run.log; do sleep 60; done
grep -q '^exit=0' $N.run.log || exit 1
bash report.sh $N 68473177 > report.tomato.txt 2>&1
zcat $O/out/$N.gfa.gz | nice python3 -I inv.py MicroTom > inv.tomato.txt 2> inv.tomato.err
zcat $O/out/$N.gfa.gz | nice python3 -I dump.py MicroTom chr8 > tomato.pilot.tsv 2> tomato.pilot.err
zcat /mnt/sdb/cdiesh/tomatoPangenome/walks-parted-2026-12-25/walks.gfa.gz | nice python3 -I dump.py MicroTom chr8 > tomato.mg.tsv 2> tomato.mg.err
nice python3 -I tomato_counts.py > counts.tomato.txt 2>&1
echo done > tomato_after.done

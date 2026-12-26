cd ~/claude-scratch/one-recipe/a/cattle; cp judge2/judgeChanges.py judge2/judgeChangesPlants.py judge/
until grep -q ^exit full.out; do sleep 3; done
mkdir -p v6; a=""
for n in ANG BIS BRA BSW GAU HIG NEL OBV PIE SIM YAK; do a="$a --fasta $n=$n.fa"; done
date; nice python3 judge/judgeChanges.py --gfa walks.gfa.gz --ref bosTau9 $a --work v6/work --out v6/judged.tsv --jobs 11; echo "exit $?"; date

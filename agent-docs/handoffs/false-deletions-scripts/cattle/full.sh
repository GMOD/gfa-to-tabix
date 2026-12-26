cd ~/claude-scratch/one-recipe/a/cattle; mkdir -p v5; a=""
for n in ANG BIS BRA BSW GAU HIG NEL OBV PIE SIM YAK; do a="$a --fasta $n=$n.fa"; done
date; nice python3 judge/judgeChanges.py --gfa walks.gfa.gz --ref bosTau9 $a --work v5/work --out v5/judged.tsv --jobs 10; echo "exit $?"; date

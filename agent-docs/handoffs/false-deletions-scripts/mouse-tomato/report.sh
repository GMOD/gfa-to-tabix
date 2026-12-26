#!/usr/bin/env bash
# usage: report.sh NAME REFCHROM_LENGTH
N=$1; D=/mnt/sdb/cdiesh/mc/$N; B=~/claude-scratch/one-recipe/b
cat $B/$N.run.log
grep -E "Elapsed|Maximum resident|Exit status" $D/time.1; echo whole:; grep -E "Elapsed|Maximum resident|Exit status" $B/$N.whole.time
echo WARNING:; cat $D/out/*.WARNING 2>/dev/null
grep -c WARNING $D/cactus.1.log; grep -E "\[W\]|WARNING" $D/cactus.1.log | cut -c25-200 | sort | uniq -c | sort -rn | head
awk -F'\t' '$1 !~ /^#/ && $4+0>0' $D/out/$N.stats/clipped-by-genome.tsv
echo header: ; python3 -c 'import gzip,sys,itertools; L=list(itertools.islice(gzip.open(sys.argv[1],"rt"),60)); print(L[0].strip()); print("haplotypes",sum(l.startswith("#haplotype") for l in L)); [print(l.strip()) for l in L if l.startswith("#hole")]' $D/walks/*.walks.gz
echo seqfile $(wc -l < $D/seqfile.txt)
echo refpath; python3 -c 'import gzip,sys
end=0
for l in gzip.open(sys.argv[1],"rt"):
    c=l.split("\t")
    if len(c)>3 and c[3]=="ref": end=max(end,int(c[2]))
print(end, "expected", sys.argv[2])' $D/walks/*.walks.gz $2
echo raw gfa ref path; zcat $D/out/$N.gfa.gz | awk '$1=="W" && ($2=="mm39"||$2=="MicroTom"){print $2,$4,$5,$6}'
du -sh $D; du -sh $D/*; ls -l $D/publish

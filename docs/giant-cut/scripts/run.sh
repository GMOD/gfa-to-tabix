#!/bin/bash
set -u
W=$HOME/scratch/giant-cut-measure
B=$W/gc/target/release/gc
D=10000,100000,1000000
/usr/bin/time -v $B pggb_chrY GRCh38# $W/chrY.jsonl $D 10000 < $HOME/work/scratch/graph-repro/data/pggb/chrY.gfa > $W/chrY.log 2>&1
zstd -dc $W/in/chr22.gfa.zst | /usr/bin/time -v $B pggb_chr22 GRCh38# $W/chr22.jsonl $D 10000 > $W/chr22.log 2>&1
echo done > $W/done

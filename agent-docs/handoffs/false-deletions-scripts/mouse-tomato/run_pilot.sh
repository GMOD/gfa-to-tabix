#!/usr/bin/env bash
# usage: run_pilot.sh NAME REF SEQFILE REF_CONTIGS MEM_GB CORES
D=$HOME/claude-scratch/one-recipe/b
export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
export MC_ROOT=/mnt/sdb/cdiesh/mc WAVE=${WAVE:-0} CONSOLIDATED_FIRST=1 BUILD_MEM_GB=${BUILD_MEM_GB:-50}
export CACTUS_SIF=/mnt/sdb/cdiesh/cactus-v4/cactus-v4.0.0.sif
export CACTUS_CONSOLIDATED=/mnt/sdb/cdiesh/cactus-v4-patch/cactus_consolidated-2120
export GFA_TO_TABIX=$D/gfa-to-tabix-6.8.0
/usr/bin/time -v -o $D/$1.whole.time bash $D/build_minigraph_cactus.sh "$@" > $D/$1.run.log 2>&1
echo "exit=$?" >> $D/$1.run.log

#!/bin/bash
# run.sh <stack dir> <seed> <windows> <out.jsonl>: one sweep, niced, under a memory cap
# (CAP, default 6G) and with no swap; the environment passes through to claims-sweep.mjs, HOVER new
# unless set
export PATH=$HOME/.local/node/bin:$PATH
export HOVER=${HOVER:-new}
exec nice -n 10 systemd-run --user --scope -q -p MemoryMax=${CAP:-6G} -p MemorySwapMax=0 \
  node --max-old-space-size=${HEAP:-5000} "$(dirname "$0")/claims-sweep.mjs" "$@"

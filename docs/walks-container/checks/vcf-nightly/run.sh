#!/bin/bash
# run.sh <stack dir> <windows.tsv> <out dir>: one run of vcf-nightly.mjs, niced, under a memory cap (CAP, default
# 8G) and with no swap; WALKS, VCF and EXPECTED pass through
export PATH=$HOME/.local/node/bin:$PATH
mkdir -p "$3"
exec nice -n 10 systemd-run --user --scope -q -p MemoryMax=${CAP:-8G} -p MemorySwapMax=0 \
  node --max-old-space-size=${HEAP:-7000} "$(dirname "$0")/vcf-nightly.mjs" "$(cd "$1" && pwd)" "$2" "$3"

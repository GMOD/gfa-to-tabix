#!/bin/bash
# scheduled.sh: what users run held to HPRC's raw VCF, for the vcf-nightly timer on ada (vcf-nightly.timer beside
# this script). From gfa-to-tabix's origin/main in a clone of its own (kept on its checkout while origin/main lacks
# this folder), it installs the latest @gmod/gfa-tabix on npm, reads the hosted GRCh38 walk file's twin on ada with
# getFormsForRange over windows.tsv and holds every haplotype's call at every top-level record to the raw
# vg-deconstruct VCF's allele traversals and genotypes (vcf-nightly.mjs), and writes
# ~/work/vcf-nightly/scheduled/<stamp>/ with status PASS or FAIL beside the summary. Exits 1, failing the unit, on
# a call that does not agree and that expected.tsv, the rows 14.2.1 gives, does not list. A second pass reads the
# same windows as jb2hubs' pangenome page does (READ=whole) into <stamp>/whole/ and holds it to expected-whole.tsv,
# the rows 14.2.1 gives on that read; either pass red fails the unit. 14.2.1 reads a visit to a far copy as an
# insertion, which leaves HG01261#1 with no call (reader-empty) at 282 records of segdup-28-chr9-41211432, 281 on the
# second pass: agent-docs/reference/walks-against-vcf.md says why.
set -u
clone=$HOME/work/vcf-nightly/gfa-to-tabix
[ -d "$clone" ] || git clone -q https://github.com/GMOD/gfa-to-tabix "$clone"
git -C "$clone" fetch -q origin
git -C "$clone" cat-file -e origin/main:docs/walks-container/checks/vcf-nightly/scheduled.sh 2>/dev/null &&
  git -C "$clone" checkout -q --detach origin/main
here=$clone/docs/walks-container/checks/vcf-nightly
export PATH=$HOME/.local/node/bin:$PATH
export STORE=$HOME/work/walks8-gates/pnpm-store
export WALKS=$HOME/work/walks8-gates/agents/claims-sweep/data/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz
export VCF=/mnt/sdb/cdiesh/vcfcheck/vcf/hprc-v2.1-mc-grch38.raw.vcf.gz
out=$HOME/work/vcf-nightly/scheduled/$(date +%Y%m%d-%H%M)
mkdir -p "$out"
reader=$(npm view @gmod/gfa-tabix version)
bash "$here/plant.sh" "$out/stack" "reader@$reader" > "$out/install.log" 2>&1
printf 'gfa-tabix\t%s\ngfa-to-tabix\t%s\n' "$reader" "$(git -C "$clone" rev-parse --short HEAD)" > "$out/stack.tsv"
EXPECTED=$here/expected.tsv bash "$here/run.sh" "$out/stack" "$here/windows.tsv" "$out" > "$out/run.log" 2>&1
status=$?
READ=whole EXPECTED=$here/expected-whole.tsv bash "$here/run.sh" "$out/stack" "$here/windows.tsv" "$out/whole" > "$out/whole.log" 2>&1
whole=$?
gzip -f "$out/rows.tsv" "$out/whole/rows.tsv"
[ $status = 0 ] && [ $whole = 0 ] && echo PASS > "$out/status" || echo FAIL > "$out/status"
cat "$out/status" "$out/summary.txt" "$out/whole/summary.txt"
exit $((status | whole))
